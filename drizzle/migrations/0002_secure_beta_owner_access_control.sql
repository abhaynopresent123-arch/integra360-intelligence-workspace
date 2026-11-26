-- ===== 1. Immutable, explicitly provisioned owner identity ======================
create table public.platform_owner (
  id boolean primary key default true check (id),
  email text not null check (email = lower(email) and char_length(email) between 3 and 254),
  user_id uuid unique,
  provisioned_at timestamptz not null default now(),
  bound_at timestamptz
);
comment on table public.platform_owner is 'Single owner identity. Provisioned once by a database administrator; no API role can write it.';
revoke all on public.platform_owner from public, anon, authenticated, service_role;
alter table public.platform_owner enable row level security;

create or replace function public.guard_platform_owner()
returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op <> 'UPDATE' then
    raise exception 'The owner identity cannot be removed';
  end if;
  if old.user_id is not null or new.user_id is null
     or new.email is distinct from old.email or new.id is distinct from old.id
     or new.provisioned_at is distinct from old.provisioned_at then
    raise exception 'The owner identity cannot be changed';
  end if;
  new.bound_at := now();
  return new;
end;
$$;
revoke execute on function public.guard_platform_owner() from public, anon, authenticated;
create trigger platform_owner_guard before update or delete on public.platform_owner
  for each row execute function public.guard_platform_owner();
create trigger platform_owner_no_truncate before truncate on public.platform_owner
  for each statement execute function public.guard_platform_owner();

-- ===== 2. Session revocation ====================================================
create table public.session_revocations (
  user_id uuid primary key,
  revoked_at timestamptz not null default now(),
  revoked_by uuid,
  reason text check (reason is null or char_length(reason) <= 300)
);
grant select on public.session_revocations to authenticated;
grant select on public.session_revocations to service_role;
alter table public.session_revocations enable row level security;

create or replace function public.session_is_live()
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and not exists (
    select 1 from public.session_revocations r
    where r.user_id = auth.uid()
      and coalesce((auth.jwt()->>'iat')::bigint, 0) <= floor(extract(epoch from r.revoked_at))::bigint
  )
$$;

create or replace function public.is_platform_owner()
returns boolean language sql stable security definer set search_path = public as $$
  select public.session_is_live() and exists (
    select 1 from public.platform_owner o where o.user_id = auth.uid()
  )
$$;

create policy "People see their own sign-out record, the owner sees all"
  on public.session_revocations for select to authenticated
  using (user_id = auth.uid() or public.is_platform_owner());

-- ===== 3. Organisations and membership ==========================================
alter table public.organizations
  add column kind text not null default 'partner' check (kind in ('owner', 'partner')),
  add column status text not null default 'active' check (status in ('active', 'suspended')),
  add column created_by uuid;
create unique index organizations_single_owner_org on public.organizations ((kind)) where kind = 'owner';
insert into public.organizations (name, slug, kind) values ('Integra360', 'integra360', 'owner');

alter table public.user_roles
  add column status text not null default 'active' check (status in ('active', 'suspended'));

drop policy "Members can view their organisation" on public.organizations;
drop policy "Members can view roles in their organisation" on public.user_roles;
drop policy "Admins can change other members' roles" on public.user_roles;
drop policy "Admins can remove other members" on public.user_roles;
drop policy "Users can view their own and colleagues' profiles" on public.profiles;
drop policy "Admins can view invitations" on public.org_invitations;
drop policy "Admins can create invitations" on public.org_invitations;
drop policy "Admins can cancel invitations" on public.org_invitations;
drop policy "Members can view their organisation's tenders" on public.tenders;
drop policy "Members can add tenders to their organisation" on public.tenders;
drop policy "Members can edit their organisation's tenders" on public.tenders;
drop policy "Admins and partners can delete tenders" on public.tenders;
drop policy "Admins can read enquiries" on public.enquiries;
drop policy "Admins can delete enquiries" on public.enquiries;
drop function public.current_user_has_role(uuid, public.app_role[]);
drop function public.current_user_is_admin();

revoke all on public.org_invitations from authenticated;
comment on table public.org_invitations is 'DEPRECATED: invitations no longer grant access. Membership and permissions are set by the owner in user_roles and access_grants.';

create or replace function public.current_user_is_member(_org_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_platform_owner() or (
    public.session_is_live() and exists (
      select 1 from public.user_roles m
      join public.organizations o on o.id = m.organization_id
      where m.user_id = auth.uid() and m.organization_id = _org_id
        and m.status = 'active' and o.status = 'active'
    )
  )
$$;

create or replace function public.current_user_shares_org(_other uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.session_is_live() and exists (
    select 1 from public.user_roles a
    join public.user_roles b on a.organization_id = b.organization_id
    join public.organizations o on o.id = a.organization_id
    where a.user_id = auth.uid() and b.user_id = _other
      and a.status = 'active' and o.status = 'active'
  )
$$;

grant insert on public.organizations to authenticated;
grant update (name, status) on public.organizations to authenticated;
create policy "Members and the owner can view an organisation"
  on public.organizations for select to authenticated
  using (public.current_user_is_member(id));
create policy "Only the owner can create partner organisations"
  on public.organizations for insert to authenticated
  with check (public.is_platform_owner() and kind = 'partner' and created_by = auth.uid());
create policy "Only the owner can change organisations"
  on public.organizations for update to authenticated
  using (public.is_platform_owner()) with check (public.is_platform_owner());

grant insert on public.user_roles to authenticated;
create policy "Members see their organisation's members"
  on public.user_roles for select to authenticated
  using (user_id = auth.uid() or public.current_user_is_member(organization_id));
create policy "Only the owner can add members"
  on public.user_roles for insert to authenticated
  with check (public.is_platform_owner());
create policy "Only the owner can change members"
  on public.user_roles for update to authenticated
  using (public.is_platform_owner()) with check (public.is_platform_owner());
create policy "Only the owner can remove members"
  on public.user_roles for delete to authenticated
  using (public.is_platform_owner());

create policy "People see their own profile, colleagues and the owner sees all"
  on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_platform_owner() or public.current_user_shares_org(id));

-- ===== 4. Projects ==============================================================
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  status text not null default 'active' check (status in ('active', 'archived')),
  created_by uuid not null,
  created_at timestamptz not null default now(),
  unique (organization_id, name)
);
grant select, insert on public.projects to authenticated;
grant update (name, status) on public.projects to authenticated;
grant all on public.projects to service_role;
alter table public.projects enable row level security;

-- ===== 5. Permission grants (deny by default) ===================================
create table public.access_grants (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null,
  tool text not null,
  action text not null,
  project_id uuid references public.projects(id) on delete cascade,
  granted_by uuid not null,
  created_at timestamptz not null default now(),
  foreign key (user_id, organization_id) references public.user_roles (user_id, organization_id) on delete cascade,
  constraint access_grants_valid_pair check (
    (tool = 'tenders' and action in ('view', 'create', 'edit', 'delete'))
    or (tool in ('engineering_records', 'hr_records', 'legal_records', 'finance_records') and action in ('view', 'create', 'edit', 'delete'))
    or (tool = 'projects' and action in ('create', 'edit'))
    or (tool = 'service_enquiries' and action in ('view', 'edit'))
    or (tool in ('hr_ai', 'legal_ai', 'finance_ai') and action = 'use')
  ),
  constraint access_grants_project_scope check (project_id is null or tool like '%\_records')
);
create unique index access_grants_unique on public.access_grants
  (organization_id, user_id, tool, action, coalesce(project_id, '00000000-0000-0000-0000-000000000000'::uuid));
create index access_grants_user_idx on public.access_grants (user_id, organization_id);
grant select, insert, delete on public.access_grants to authenticated;
grant all on public.access_grants to service_role;
alter table public.access_grants enable row level security;

create or replace function public.has_access(_org_id uuid, _tool text, _action text, _project_id uuid default null)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_platform_owner() or (
    public.current_user_is_member(_org_id) and exists (
      select 1 from public.access_grants g
      where g.user_id = auth.uid() and g.organization_id = _org_id
        and g.tool = _tool and g.action = _action
        and (g.project_id is null or g.project_id = _project_id)
    )
  )
$$;

create or replace function public.validate_access_grant()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.project_id is not null and not exists (
    select 1 from public.projects p where p.id = new.project_id and p.organization_id = new.organization_id
  ) then
    raise exception 'The project belongs to another organisation';
  end if;
  return new;
end;
$$;
create trigger access_grants_validate before insert on public.access_grants
  for each row execute function public.validate_access_grant();

create policy "People see their own permissions, the owner sees all"
  on public.access_grants for select to authenticated
  using (user_id = auth.uid() or public.is_platform_owner());
create policy "Only the owner can grant permissions"
  on public.access_grants for insert to authenticated
  with check (public.is_platform_owner() and granted_by = auth.uid());
create policy "Only the owner can revoke permissions"
  on public.access_grants for delete to authenticated
  using (public.is_platform_owner());

create policy "Members can view their organisation's projects"
  on public.projects for select to authenticated
  using (public.current_user_is_member(organization_id));
create policy "Permitted people can create projects"
  on public.projects for insert to authenticated
  with check (public.has_access(organization_id, 'projects', 'create') and created_by = auth.uid());
create policy "Permitted people can edit projects"
  on public.projects for update to authenticated
  using (public.has_access(organization_id, 'projects', 'edit'))
  with check (public.has_access(organization_id, 'projects', 'edit'));

-- ===== 6. Tenders now follow permission grants ==================================
create policy "Permitted people can view tenders"
  on public.tenders for select to authenticated
  using (public.has_access(organization_id, 'tenders', 'view'));
create policy "Permitted people can add tenders"
  on public.tenders for insert to authenticated
  with check (public.has_access(organization_id, 'tenders', 'create') and created_by = auth.uid());
create policy "Permitted people can edit tenders"
  on public.tenders for update to authenticated
  using (public.has_access(organization_id, 'tenders', 'edit'))
  with check (public.has_access(organization_id, 'tenders', 'edit'));
create policy "Permitted people can delete tenders"
  on public.tenders for delete to authenticated
  using (public.has_access(organization_id, 'tenders', 'delete'));

-- ===== 7. Organisation records (engineering, HR/manpower, legal, finance) ========
create table public.org_records (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  wing text not null check (wing in ('engineering', 'hr', 'legal', 'finance')),
  project_id uuid references public.projects(id) on delete restrict,
  title text not null check (char_length(title) between 1 and 300),
  category text check (category is null or char_length(category) <= 120),
  reference text check (reference is null or char_length(reference) <= 120),
  party text check (party is null or char_length(party) <= 300),
  record_date date,
  amount numeric(18,2) check (amount is null or amount >= 0),
  currency text check (currency is null or currency ~ '^[A-Z]{3}$'),
  status text not null default 'open' check (status in ('open', 'in_progress', 'closed')),
  notes text check (notes is null or char_length(notes) <= 10000),
  created_by uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index org_records_org_wing_idx on public.org_records (organization_id, wing, created_at desc);
grant select, insert, update, delete on public.org_records to authenticated;
grant all on public.org_records to service_role;
alter table public.org_records enable row level security;

create or replace function public.validate_org_record()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    new.organization_id := old.organization_id;
    new.wing := old.wing;
    new.created_by := old.created_by;
    new.created_at := old.created_at;
  end if;
  if new.project_id is not null and not exists (
    select 1 from public.projects p where p.id = new.project_id and p.organization_id = new.organization_id
  ) then
    raise exception 'The project belongs to another organisation';
  end if;
  new.updated_at := now();
  return new;
end;
$$;
create trigger org_records_validate before insert or update on public.org_records
  for each row execute function public.validate_org_record();

create policy "Permitted people can view records"
  on public.org_records for select to authenticated
  using (public.has_access(organization_id, wing || '_records', 'view', project_id));
create policy "Permitted people can add records"
  on public.org_records for insert to authenticated
  with check (public.has_access(organization_id, wing || '_records', 'create', project_id) and created_by = auth.uid());
create policy "Permitted people can edit records"
  on public.org_records for update to authenticated
  using (public.has_access(organization_id, wing || '_records', 'edit', project_id))
  with check (public.has_access(organization_id, wing || '_records', 'edit', project_id));
create policy "Permitted people can delete records"
  on public.org_records for delete to authenticated
  using (public.has_access(organization_id, wing || '_records', 'delete', project_id));

-- ===== 8. Website enquiries: owner only =========================================
create policy "Only the owner can read enquiries"
  on public.enquiries for select to authenticated using (public.is_platform_owner());
create policy "Only the owner can delete enquiries"
  on public.enquiries for delete to authenticated using (public.is_platform_owner());

-- ===== 9. Manual / labour service enquiries with owner assignment ================
create table public.service_enquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null,
  email text,
  location text not null,
  service_type text not null,
  workers_needed integer,
  start_date date,
  details text not null,
  status text not null default 'new' check (status in ('new', 'assigned', 'in_progress', 'closed')),
  assigned_org_id uuid references public.organizations(id) on delete set null,
  assigned_by uuid,
  assigned_at timestamptz,
  owner_notes text check (owner_notes is null or char_length(owner_notes) <= 4000),
  created_at timestamptz not null default now()
);
create index service_enquiries_assigned_idx on public.service_enquiries (assigned_org_id, created_at desc);
grant insert on public.service_enquiries to anon, authenticated;
grant select, update, delete on public.service_enquiries to authenticated;
grant all on public.service_enquiries to service_role;
alter table public.service_enquiries enable row level security;

create policy "Anyone can send a service enquiry"
  on public.service_enquiries for insert to anon, authenticated
  with check (
    char_length(name) between 1 and 120
    and phone ~ '^[0-9+() -]{7,20}$'
    and (email is null or (char_length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'))
    and char_length(location) between 2 and 200
    and service_type in ('manual_labour', 'skilled_trades', 'site_staff', 'machine_operators', 'other')
    and (workers_needed is null or workers_needed between 1 and 5000)
    and char_length(details) between 10 and 4000
    and status = 'new' and assigned_org_id is null and assigned_by is null
    and assigned_at is null and owner_notes is null
  );
create policy "The owner sees all service enquiries, organisations see those assigned to them"
  on public.service_enquiries for select to authenticated
  using (public.is_platform_owner() or public.has_access(assigned_org_id, 'service_enquiries', 'view'));
create policy "The owner and permitted assignees can update service enquiries"
  on public.service_enquiries for update to authenticated
  using (public.is_platform_owner() or public.has_access(assigned_org_id, 'service_enquiries', 'edit'))
  with check (public.is_platform_owner() or public.has_access(assigned_org_id, 'service_enquiries', 'edit'));
create policy "Only the owner can delete service enquiries"
  on public.service_enquiries for delete to authenticated using (public.is_platform_owner());

create or replace function public.guard_service_enquiry()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_platform_owner() then
    if new.assigned_org_id is distinct from old.assigned_org_id then
      new.assigned_by := auth.uid();
      new.assigned_at := now();
      if new.assigned_org_id is not null and new.status = 'new' then new.status := 'assigned'; end if;
      if new.assigned_org_id is null and new.status = 'assigned' then new.status := 'new'; end if;
    end if;
  elsif (to_jsonb(new) - 'status') is distinct from (to_jsonb(old) - 'status') or new.status = 'new' then
    raise exception 'Only the status of an assigned enquiry can be changed';
  end if;
  return new;
end;
$$;
create trigger service_enquiries_guard before update on public.service_enquiries
  for each row execute function public.guard_service_enquiry();

-- ===== 10. AI settings, quota and usage (off by default) ========================
create table public.platform_settings (
  id boolean primary key default true check (id),
  ai_enabled boolean not null default false,
  ai_requests_per_minute integer not null default 3 check (ai_requests_per_minute between 1 and 30),
  ai_daily_requests_per_user integer not null default 10 check (ai_daily_requests_per_user between 1 and 500),
  ai_monthly_token_cap bigint not null default 300000 check (ai_monthly_token_cap between 0 and 50000000),
  ai_max_output_tokens integer not null default 1200 check (ai_max_output_tokens between 200 and 4000),
  updated_at timestamptz not null default now()
);
insert into public.platform_settings default values;
grant select on public.platform_settings to authenticated;
grant update (ai_enabled, ai_requests_per_minute, ai_daily_requests_per_user, ai_monthly_token_cap, ai_max_output_tokens, updated_at)
  on public.platform_settings to authenticated;
grant select on public.platform_settings to service_role;
alter table public.platform_settings enable row level security;
create policy "Signed-in people can read settings"
  on public.platform_settings for select to authenticated using (public.session_is_live());
create policy "Only the owner can change settings"
  on public.platform_settings for update to authenticated
  using (public.is_platform_owner()) with check (public.is_platform_owner());

create table public.ai_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  feature text not null check (feature in ('hr_basic', 'legal_readonly', 'finance')),
  status text not null default 'reserved' check (status in ('reserved', 'ok', 'failed')),
  reserved_tokens integer not null,
  input_tokens integer,
  output_tokens integer,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);
create index ai_usage_user_idx on public.ai_usage (user_id, created_at desc);
create index ai_usage_created_idx on public.ai_usage (created_at);
grant select on public.ai_usage to authenticated;
grant select on public.ai_usage to service_role;
alter table public.ai_usage enable row level security;
create policy "People see their own AI usage, the owner sees all"
  on public.ai_usage for select to authenticated
  using (user_id = auth.uid() or public.is_platform_owner());

create or replace function public.ai_reserve(_feature text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  _uid uuid := auth.uid();
  _s public.platform_settings;
  _tool text;
  _entitled boolean;
  _reserve integer;
  _used bigint;
  _id uuid;
begin
  if _uid is null then raise exception 'not_authenticated'; end if;
  if not public.session_is_live() then raise exception 'session_revoked'; end if;
  _tool := case _feature when 'hr_basic' then 'hr_ai' when 'legal_readonly' then 'legal_ai' when 'finance' then 'finance_ai' end;
  if _tool is null then raise exception 'unknown_feature'; end if;
  select * into _s from public.platform_settings where id;
  if not found or not _s.ai_enabled then raise exception 'ai_disabled'; end if;

  _entitled := public.is_platform_owner()
    or exists (
      select 1 from public.access_grants g
      join public.user_roles m on m.user_id = g.user_id and m.organization_id = g.organization_id
      join public.organizations o on o.id = g.organization_id
      where g.user_id = _uid and g.tool = _tool and g.action = 'use'
        and m.status = 'active' and o.status = 'active'
    )
    -- Free assistants for the public need a verified email and a verified phone. Finance is never free.
    or (_feature in ('hr_basic', 'legal_readonly') and exists (
      select 1 from auth.users u
      where u.id = _uid and u.email_confirmed_at is not null and u.phone_confirmed_at is not null
    ));
  if not _entitled then raise exception 'not_entitled'; end if;

  perform pg_advisory_xact_lock(hashtext('integra360_ai_quota'));
  if (select count(*) from public.ai_usage where user_id = _uid and created_at > now() - interval '1 minute') >= _s.ai_requests_per_minute then
    raise exception 'rate_limited';
  end if;
  if (select count(*) from public.ai_usage where user_id = _uid and status <> 'failed' and created_at > now() - interval '24 hours') >= _s.ai_daily_requests_per_user then
    raise exception 'daily_quota_reached';
  end if;
  _reserve := _s.ai_max_output_tokens + 2500;
  select coalesce(sum(case when status = 'reserved' then reserved_tokens else coalesce(input_tokens, 0) + coalesce(output_tokens, 0) end), 0)
    into _used from public.ai_usage where created_at >= date_trunc('month', now());
  if _used + _reserve > _s.ai_monthly_token_cap then raise exception 'monthly_cap_reached'; end if;

  insert into public.ai_usage (user_id, feature, reserved_tokens) values (_uid, _feature, _reserve) returning id into _id;
  return _id;
end;
$$;

create or replace function public.ai_complete(_id uuid, _ok boolean, _input_tokens integer, _output_tokens integer)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.ai_usage
     set status = case when _ok then 'ok' else 'failed' end,
         -- A finished request never counts for less than the model reported, or less than nothing.
         input_tokens = greatest(coalesce(_input_tokens, case when _ok then reserved_tokens else 0 end), 0),
         output_tokens = greatest(coalesce(_output_tokens, 0), 0),
         completed_at = now()
   where id = _id and user_id = auth.uid() and status = 'reserved';
end;
$$;

-- ===== 11. Audit log (append-only, written by triggers) =========================
create table public.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor_id uuid,
  action text not null,
  entity text not null,
  entity_id text,
  organization_id uuid,
  target_user_id uuid,
  detail jsonb not null default '{}'::jsonb
);
create index audit_log_at_idx on public.audit_log (at desc);
grant select on public.audit_log to authenticated;
grant select on public.audit_log to service_role;
alter table public.audit_log enable row level security;
create policy "Only the owner can read the audit log"
  on public.audit_log for select to authenticated using (public.is_platform_owner());

create or replace function public.guard_audit_log()
returns trigger language plpgsql set search_path = public as $$
begin
  raise exception 'The audit log cannot be changed';
end;
$$;
create trigger audit_log_append_only before update or delete on public.audit_log
  for each row execute function public.guard_audit_log();
create trigger audit_log_no_truncate before truncate on public.audit_log
  for each statement execute function public.guard_audit_log();

create or replace function public.audit_row()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  _new jsonb;
  _old jsonb;
  _row jsonb;
  _detail jsonb;
begin
  if tg_op <> 'DELETE' then _new := to_jsonb(new); end if;
  if tg_op <> 'INSERT' then _old := to_jsonb(old); end if;
  _row := coalesce(_new, _old);
  if tg_op = 'UPDATE' then
    select coalesce(jsonb_object_agg(n.key, jsonb_build_object('from', _old -> n.key, 'to', n.value)), '{}'::jsonb)
      into _detail
    from jsonb_each(_new) n
    where n.value is distinct from _old -> n.key and n.key not in ('updated_at', 'bound_at');
    if _detail = '{}'::jsonb then return null; end if;
  else
    _detail := _row - 'created_at' - 'updated_at';
  end if;
  insert into public.audit_log (actor_id, action, entity, entity_id, organization_id, target_user_id, detail)
  values (
    auth.uid(), lower(tg_op), tg_table_name,
    coalesce(_row ->> 'id', _row ->> 'user_id'),
    case when tg_table_name = 'organizations' then (_row ->> 'id')::uuid
         else coalesce(_row ->> 'organization_id', _row ->> 'assigned_org_id')::uuid end,
    case when tg_table_name in ('user_roles', 'access_grants', 'session_revocations', 'platform_owner') then (_row ->> 'user_id')::uuid end,
    _detail
  );
  return null;
end;
$$;

create trigger organizations_audit after insert or update or delete on public.organizations for each row execute function public.audit_row();
create trigger user_roles_audit after insert or update or delete on public.user_roles for each row execute function public.audit_row();
create trigger access_grants_audit after insert or delete on public.access_grants for each row execute function public.audit_row();
create trigger projects_audit after insert or update or delete on public.projects for each row execute function public.audit_row();
create trigger platform_settings_audit after update on public.platform_settings for each row execute function public.audit_row();
create trigger platform_owner_audit after insert or update on public.platform_owner for each row execute function public.audit_row();
create trigger session_revocations_audit after insert or update on public.session_revocations for each row execute function public.audit_row();
create trigger service_enquiries_audit after update or delete on public.service_enquiries for each row execute function public.audit_row();

-- ===== 12. Sign out everywhere ==================================================
create or replace function public.revoke_user_sessions(_user_id uuid, _reason text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not (_user_id = auth.uid() or public.is_platform_owner()) then
    raise exception 'Not allowed';
  end if;
  insert into public.session_revocations (user_id, revoked_at, revoked_by, reason)
  values (_user_id, now(), auth.uid(), left(_reason, 300))
  on conflict (user_id) do update
    set revoked_at = excluded.revoked_at, revoked_by = excluded.revoked_by, reason = excluded.reason;
  -- Ends refresh tokens too, so a signed-out device cannot quietly sign itself back in.
  delete from auth.sessions where user_id = _user_id;
end;
$$;

-- ===== 13. Session bootstrap: no first-user admin, no automatic membership ======
create or replace function public.bootstrap_session()
returns void language plpgsql security definer set search_path = public as $$
declare
  _uid uuid := auth.uid();
  _email text;
  _confirmed timestamptz;
  _name text;
begin
  if _uid is null then
    raise exception 'Not authenticated';
  end if;
  select lower(u.email), u.email_confirmed_at,
         coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', '')
    into _email, _confirmed, _name
  from auth.users u where u.id = _uid;
  if _email is null then
    return;
  end if;
  insert into public.profiles (id, email, display_name)
  values (_uid, _email, left(coalesce(nullif(_name, ''), split_part(_email, '@', 1)), 120))
  on conflict (id) do update set email = excluded.email;
  -- The provisioned owner is linked to their account the first time they sign in with a
  -- confirmed email. After that the link can never change. Nobody else gains anything here.
  if _confirmed is not null then
    update public.platform_owner set user_id = _uid where user_id is null and email = _email;
  end if;
end;
$$;

-- ===== 14. Function privileges ==================================================
revoke execute on function public.session_is_live() from public, anon;
revoke execute on function public.is_platform_owner() from public, anon;
revoke execute on function public.has_access(uuid, text, text, uuid) from public, anon;
revoke execute on function public.ai_reserve(text) from public, anon;
revoke execute on function public.ai_complete(uuid, boolean, integer, integer) from public, anon;
revoke execute on function public.revoke_user_sessions(uuid, text) from public, anon;
revoke execute on function public.validate_access_grant() from public, anon, authenticated;
revoke execute on function public.validate_org_record() from public, anon, authenticated;
revoke execute on function public.guard_service_enquiry() from public, anon, authenticated;
revoke execute on function public.guard_audit_log() from public, anon, authenticated;
revoke execute on function public.audit_row() from public, anon, authenticated;
grant execute on function public.session_is_live() to authenticated;
grant execute on function public.is_platform_owner() to authenticated;
grant execute on function public.has_access(uuid, text, text, uuid) to authenticated;
grant execute on function public.ai_reserve(text) to authenticated;
grant execute on function public.ai_complete(uuid, boolean, integer, integer) to authenticated;
grant execute on function public.revoke_user_sessions(uuid, text) to authenticated;
-- The anonymous enquiry policies call these; they return false for visitors.
grant execute on function public.session_is_live() to anon;
grant execute on function public.is_platform_owner() to anon;
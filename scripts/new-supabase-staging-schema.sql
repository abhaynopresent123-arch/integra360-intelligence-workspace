-- NEW EMPTY Supabase project only. Never run on Lovable or a restored database.
-- Schema-only staging initialization; NOT an export of original records or auth.
begin;
set local lock_timeout='5s';
set local statement_timeout='60s';
do $$begin
 if exists(select 1 from information_schema.tables where table_schema='public' and table_type='BASE TABLE') or exists(select 1 from auth.users) or to_regtype('public.app_role') is not null then
  raise exception 'Expected a completely empty new Supabase project';
 end if;
end$$;
-- Do not inherit broad automatic API table grants from Supabase defaults.
alter default privileges in schema public revoke all on tables from anon, authenticated, service_role, public;
alter default privileges in schema public revoke all on sequences from anon, authenticated, service_role, public;

-- 0000_integra360_workspace_foundation
create type public.app_role as enum ('admin', 'partner', 'staff');
create type public.bid_decision as enum ('undecided', 'bid', 'no_bid');

-- Organisations ------------------------------------------------------------
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  created_at timestamptz not null default now()
);
grant select on public.organizations to authenticated;
grant all on public.organizations to service_role;
alter table public.organizations enable row level security;

-- Roles (separate table, never on profiles) ----------------------------------
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, organization_id)
);
grant select, update, delete on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.current_user_is_member(_org_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.user_roles
    where user_id = auth.uid() and organization_id = _org_id
  )
$$;

create or replace function public.current_user_has_role(_org_id uuid, _roles public.app_role[])
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.user_roles
    where user_id = auth.uid() and organization_id = _org_id and role = any(_roles)
  )
$$;

create or replace function public.current_user_is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.user_roles
    where user_id = auth.uid() and role = 'admin'
  )
$$;

create or replace function public.current_user_shares_org(_other uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.user_roles a
    join public.user_roles b on a.organization_id = b.organization_id
    where a.user_id = auth.uid() and b.user_id = _other
  )
$$;

revoke execute on function public.current_user_is_member(uuid) from public, anon;
revoke execute on function public.current_user_has_role(uuid, public.app_role[]) from public, anon;
revoke execute on function public.current_user_is_admin() from public, anon;
revoke execute on function public.current_user_shares_org(uuid) from public, anon;
grant execute on function public.current_user_is_member(uuid) to authenticated;
grant execute on function public.current_user_has_role(uuid, public.app_role[]) to authenticated;
grant execute on function public.current_user_is_admin() to authenticated;
grant execute on function public.current_user_shares_org(uuid) to authenticated;

create policy "Members can view their organisation"
  on public.organizations for select to authenticated
  using (public.current_user_is_member(id));

create policy "Members can view roles in their organisation"
  on public.user_roles for select to authenticated
  using (user_id = auth.uid() or public.current_user_is_member(organization_id));

create policy "Admins can change other members' roles"
  on public.user_roles for update to authenticated
  using (public.current_user_has_role(organization_id, array['admin']::public.app_role[]) and user_id <> auth.uid())
  with check (public.current_user_has_role(organization_id, array['admin']::public.app_role[]) and user_id <> auth.uid());

create policy "Admins can remove other members"
  on public.user_roles for delete to authenticated
  using (public.current_user_has_role(organization_id, array['admin']::public.app_role[]) and user_id <> auth.uid());

-- Profiles -----------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text not null default '' check (char_length(display_name) <= 120),
  created_at timestamptz not null default now()
);
grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

create policy "Users can view their own and colleagues' profiles"
  on public.profiles for select to authenticated
  using (id = auth.uid() or public.current_user_shares_org(id));

create policy "Users can update their own profile"
  on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- Invitations --------------------------------------------------------------
create table public.org_invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  email text not null check (email = lower(email) and char_length(email) between 3 and 254),
  role public.app_role not null default 'staff',
  invited_by uuid not null,
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  unique (organization_id, email)
);
grant select, insert, delete on public.org_invitations to authenticated;
grant all on public.org_invitations to service_role;
alter table public.org_invitations enable row level security;

create policy "Admins can view invitations"
  on public.org_invitations for select to authenticated
  using (public.current_user_has_role(organization_id, array['admin']::public.app_role[]));

create policy "Admins can create invitations"
  on public.org_invitations for insert to authenticated
  with check (public.current_user_has_role(organization_id, array['admin']::public.app_role[]) and invited_by = auth.uid());

create policy "Admins can cancel invitations"
  on public.org_invitations for delete to authenticated
  using (public.current_user_has_role(organization_id, array['admin']::public.app_role[]));

-- Tenders ------------------------------------------------------------------
create table public.tenders (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 300),
  reference_no text check (reference_no is null or char_length(reference_no) <= 120),
  source_url text check (source_url is null or (source_url ~* '^https?://' and char_length(source_url) <= 2000)),
  country text check (country is null or char_length(country) <= 120),
  buyer text check (buyer is null or char_length(buyer) <= 300),
  currency text check (currency is null or currency ~ '^[A-Z]{3}$'),
  estimated_value numeric(18,2) check (estimated_value is null or estimated_value >= 0),
  deadline_at timestamptz,
  deadline_timezone text not null default 'UTC' check (char_length(deadline_timezone) <= 64),
  eligibility jsonb not null default '[]'::jsonb check (jsonb_typeof(eligibility) = 'array'),
  decision public.bid_decision not null default 'undecided',
  owner_id uuid,
  notes text check (notes is null or char_length(notes) <= 10000),
  created_by uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index tenders_org_deadline_idx on public.tenders (organization_id, deadline_at);
grant select, insert, update, delete on public.tenders to authenticated;
grant all on public.tenders to service_role;
alter table public.tenders enable row level security;

create policy "Members can view their organisation's tenders"
  on public.tenders for select to authenticated
  using (public.current_user_is_member(organization_id));

create policy "Members can add tenders to their organisation"
  on public.tenders for insert to authenticated
  with check (public.current_user_is_member(organization_id) and created_by = auth.uid());

create policy "Members can edit their organisation's tenders"
  on public.tenders for update to authenticated
  using (public.current_user_is_member(organization_id))
  with check (public.current_user_is_member(organization_id));

create policy "Admins and partners can delete tenders"
  on public.tenders for delete to authenticated
  using (public.current_user_has_role(organization_id, array['admin','partner']::public.app_role[]));

create or replace function public.validate_tender()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    new.organization_id := old.organization_id;
    new.created_by := old.created_by;
    new.created_at := old.created_at;
  end if;
  if new.owner_id is not null and not exists (
    select 1 from public.user_roles
    where user_id = new.owner_id and organization_id = new.organization_id
  ) then
    raise exception 'The owner must be a member of this organisation';
  end if;
  new.updated_at := now();
  return new;
end;
$$;
revoke execute on function public.validate_tender() from public, anon, authenticated;

create trigger tenders_validate
  before insert or update on public.tenders
  for each row execute function public.validate_tender();

-- Public enquiries ----------------------------------------------------------
create table public.enquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  organisation text,
  division text,
  message text not null,
  created_at timestamptz not null default now()
);
grant insert on public.enquiries to anon, authenticated;
grant select, delete on public.enquiries to authenticated;
grant all on public.enquiries to service_role;
alter table public.enquiries enable row level security;

create policy "Anyone can send an enquiry"
  on public.enquiries for insert to anon, authenticated
  with check (
    char_length(name) between 1 and 120
    and char_length(email) between 3 and 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
    and (organisation is null or char_length(organisation) <= 200)
    and (division is null or division in ('civil','finance','hr','legal','ai','academy','general'))
    and char_length(message) between 10 and 4000
  );

create policy "Admins can read enquiries"
  on public.enquiries for select to authenticated
  using (public.current_user_is_admin());

create policy "Admins can delete enquiries"
  on public.enquiries for delete to authenticated
  using (public.current_user_is_admin());

-- Partner organisation -------------------------------------------------------
insert into public.organizations (name, slug) values ('DJB CONSTRUCTIONS', 'djb-constructions');

-- Session bootstrap: profile, first-admin claim, invitation acceptance --------
create or replace function public.bootstrap_session()
returns void language plpgsql security definer set search_path = public as $$
declare
  _uid uuid := auth.uid();
  _email text;
  _confirmed timestamptz;
  _name text;
  _org uuid;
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

  if _confirmed is null then
    return;
  end if;

  perform pg_advisory_xact_lock(hashtext('integra360_bootstrap'));
  if not exists (select 1 from public.user_roles) then
    select id into _org from public.organizations where slug = 'djb-constructions';
    if _org is not null then
      insert into public.user_roles (user_id, organization_id, role) values (_uid, _org, 'admin');
    end if;
  end if;

  insert into public.user_roles (user_id, organization_id, role)
  select _uid, i.organization_id, i.role
  from public.org_invitations i
  where i.email = _email and i.accepted_at is null
  on conflict (user_id, organization_id) do nothing;

  update public.org_invitations set accepted_at = now()
  where email = _email and accepted_at is null;
end;
$$;
revoke execute on function public.bootstrap_session() from public, anon;
grant execute on function public.bootstrap_session() to authenticated;

-- 0001_tender_import_tracking
ALTER TABLE public.tenders
  ADD COLUMN import_id uuid,
  ADD COLUMN import_row integer;

ALTER TABLE public.tenders
  ADD CONSTRAINT tenders_import_pair_check CHECK ((import_id IS NULL) = (import_row IS NULL));

CREATE UNIQUE INDEX tenders_import_record_idx
  ON public.tenders (organization_id, import_id, import_row);

-- 0002_secure_beta_owner_access_control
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

-- 0003_ai_server_only_quota
-- Apply before any AI provider is enabled. Owner-only beta, no public AI calls yet.
revoke execute on function public.ai_reserve(text) from public, anon, authenticated;
revoke execute on function public.ai_complete(uuid, boolean, integer, integer) from public, anon, authenticated;

create or replace function public.ai_reserve_server(_user_id uuid, _feature text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  s public.platform_settings;
  reservation integer;
  used bigint;
  result_id uuid;
begin
  if _user_id is null or not exists(select 1 from public.platform_owner where user_id=_user_id) then
    raise exception 'owner_beta_only';
  end if;
  if _feature not in ('hr_basic','legal_readonly','finance') or _feature is null then
    raise exception 'unknown_feature';
  end if;
  perform pg_advisory_xact_lock(hashtext('integra360_ai_quota'));
  select * into s from public.platform_settings where id;
  if not found or not s.ai_enabled then raise exception 'ai_disabled'; end if;
  if (select count(*) from public.ai_usage where user_id=_user_id and created_at>now()-interval '1 minute')>=s.ai_requests_per_minute then raise exception 'rate_limited'; end if;
  if (select count(*) from public.ai_usage where user_id=_user_id and created_at>now()-interval '24 hours')>=s.ai_daily_requests_per_user then raise exception 'daily_quota_reached'; end if;
  reservation:=s.ai_max_output_tokens+2500;
  select coalesce(sum(greatest(reserved_tokens,coalesce(input_tokens,0)+coalesce(output_tokens,0))),0)
    into used from public.ai_usage where created_at>=date_trunc('month',now());
  if used+reservation>s.ai_monthly_token_cap then raise exception 'monthly_cap_reached'; end if;
  insert into public.ai_usage(user_id,feature,reserved_tokens) values (_user_id,_feature,reservation) returning id into result_id;
  return result_id;
end;
$$;
create or replace function public.ai_complete_server(_id uuid,_user_id uuid,_ok boolean,_input_tokens integer,_output_tokens integer)
returns void language plpgsql security definer set search_path=public as $$
begin
  update public.ai_usage set status=case when _ok then 'ok' else 'failed' end,
    input_tokens=greatest(coalesce(_input_tokens,0),0),output_tokens=greatest(coalesce(_output_tokens,0),0),completed_at=now()
  where id=_id and user_id=_user_id and status='reserved';
end;
$$;
revoke all on function public.ai_reserve_server(uuid,text) from public,anon,authenticated;
revoke all on function public.ai_complete_server(uuid,uuid,boolean,integer,integer) from public,anon,authenticated;
grant execute on function public.ai_reserve_server(uuid,text) to service_role;
grant execute on function public.ai_complete_server(uuid,uuid,boolean,integer,integer) to service_role;


-- 0004_commerce_foundation
-- No checkout, signup, payment or entitlement activation in this migration.
create table public.commercial_settings (
 id boolean primary key default true check(id),
 registration_enabled boolean not null default false,
 checkout_enabled boolean not null default false,
 check(not registration_enabled and not checkout_enabled)
);
insert into public.commercial_settings default values;
alter table public.commercial_settings enable row level security;
revoke all on public.commercial_settings from public,anon,authenticated;
grant select on public.commercial_settings to service_role;

create table public.service_catalogue (
 code text primary key,
 label text not null,
 price_minor integer check(price_minor is null or price_minor between 100 and 100000000),
 currency text not null default 'INR' check(currency='INR'),
 updated_at timestamptz not null default now()
);
insert into public.service_catalogue(code,label) values
 ('hr_pdf','HR PDF export'),('hr_docx','HR Word export'),('hr_xlsx','HR Excel export'),('hr_csv','HR CSV export'),
 ('legal_pdf','Legal PDF export'),('legal_docx','Legal Word export'),('legal_xlsx','Legal Excel export'),('legal_csv','Legal CSV export'),
 ('finance_ai','Finance AI access (commercial unit to be defined)');
alter table public.service_catalogue enable row level security;
revoke all on public.service_catalogue from public,anon,authenticated;
grant select,update(price_minor) on public.service_catalogue to authenticated;
grant select on public.service_catalogue to service_role;
create policy "Only owner reads draft prices" on public.service_catalogue for select to authenticated using(public.is_platform_owner());
create policy "Only owner edits draft prices" on public.service_catalogue for update to authenticated using(public.is_platform_owner()) with check(public.is_platform_owner());

create or replace function public.touch_catalogue_price()
returns trigger language plpgsql set search_path=public as $$
begin new.updated_at:=now();return new;end;
$$;
create trigger service_catalogue_touch before update on public.service_catalogue for each row execute function public.touch_catalogue_price();
revoke execute on function public.touch_catalogue_price() from public,anon,authenticated;

-- Read only own verified identity state, not other users' phone numbers or emails.
create or replace function public.individual_verification()
returns jsonb language sql stable security definer set search_path=public as $$
 select coalesce((select jsonb_build_object(
 'email_verified',u.email_confirmed_at is not null,
 'phone_verified',u.phone_confirmed_at is not null and nullif(u.phone,'') is not null
 ) from auth.users u where u.id=auth.uid() and public.session_is_live()),
 '{"email_verified":false,"phone_verified":false}'::jsonb)
$$;
revoke execute on function public.individual_verification() from public,anon;
grant execute on function public.individual_verification() to authenticated;

-- Ledger foundation only; no client can create orders or set payment state.
create table public.commercial_orders (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete restrict,
 service_code text not null references public.service_catalogue(code),
 amount_minor integer not null check(amount_minor>0),
 currency text not null check(currency='INR'),
 status text not null default 'created' check(status in ('created','pending','paid','failed','refunded')),
 provider text,
 provider_order_id text unique,
 provider_payment_id text unique,
 created_at timestamptz not null default now(),
 paid_at timestamptz,
 check(status<>'paid' or (provider is not null and provider_order_id is not null and provider_payment_id is not null and paid_at is not null))
);
alter table public.commercial_orders enable row level security;
revoke all on public.commercial_orders from public,anon,authenticated;
grant select on public.commercial_orders to authenticated;
grant select on public.commercial_orders to service_role;
create policy "Owner and live customer can see own orders" on public.commercial_orders for select to authenticated
using(public.is_platform_owner() or (public.session_is_live() and user_id=auth.uid()));
-- Future verified webhook and order creation migration must explicitly grant write privileges.


-- 0005_document_cost_plus
-- Cost plus 10% (markup on expense, not margin on selling price).
-- Costs include allocated overhead and estimated delivery/payment fees.
alter table public.service_catalogue add column cost_minor integer check(cost_minor is null or cost_minor between 1 and 90909090);
-- Existing price values are not evidence of cost; reset document draft prices.
update public.service_catalogue set price_minor=null where code<>'finance_ai';
alter table public.service_catalogue drop constraint service_catalogue_price_minor_check;
alter table public.service_catalogue add constraint service_catalogue_price_minor_check check(price_minor is null or price_minor between 1 and 100000000);
alter table public.service_catalogue add constraint document_cost_plus check(
 (code='finance_ai' and cost_minor is null and price_minor is null)
 or (code<>'finance_ai' and ((cost_minor is null and price_minor is null) or (cost_minor is not null and price_minor is not null and price_minor=(cost_minor::bigint*110+99)/100)))
);
revoke update(price_minor) on public.service_catalogue from authenticated;
grant update(cost_minor) on public.service_catalogue to authenticated;
create function public.calculate_document_price() returns trigger language plpgsql set search_path=public as $$
begin
 if new.code='finance_ai' then
  if new.cost_minor is not null then raise exception 'Finance billing unit undecided'; end if;
  new.price_minor:=null;
 elsif new.cost_minor is null then new.price_minor:=null;
 else new.price_minor:=((new.cost_minor::bigint*110+99)/100)::integer;
 end if;
 return new;
end;
$$;
create trigger document_cost_plus_price before insert or update on public.service_catalogue for each row execute function public.calculate_document_price();
revoke execute on function public.calculate_document_price() from public,anon,authenticated;


-- 0006_enquiry_launch_limits
-- Conservative intake limits; not a substitute for CAPTCHA or IP-based abuse prevention.
create index enquiries_created_idx on public.enquiries(created_at);
create index service_enquiries_created_idx on public.service_enquiries(created_at);
create or replace function public.limit_public_enquiry()
returns trigger language plpgsql security definer set search_path=public as $$
declare recent_count bigint; contact_count bigint;
begin
 perform pg_advisory_xact_lock(hashtext('integra360_public_enquiry_limit'));
 new.created_at:=now();
 select (select count(*) from public.enquiries where created_at>=now()-interval '1 hour')+
        (select count(*) from public.service_enquiries where created_at>=now()-interval '1 hour') into recent_count;
 if recent_count>=100 then raise exception 'Intake temporarily limited'; end if;
 if tg_table_name='enquiries' then
  select count(*) into contact_count from public.enquiries where created_at>=now()-interval '1 hour' and lower(trim(email))=lower(trim(new.email));
 else
  if length(regexp_replace(new.phone,'[^0-9]','','g'))<7 then raise exception 'Invalid phone'; end if;
  select count(*) into contact_count from public.service_enquiries where created_at>=now()-interval '1 hour' and regexp_replace(phone,'[^0-9]','','g')=regexp_replace(new.phone,'[^0-9]','','g');
 end if;
 if contact_count>=3 then raise exception 'Intake temporarily limited'; end if;
 return new;
end;
$$;
create trigger enquiries_launch_limit before insert on public.enquiries for each row execute function public.limit_public_enquiry();
create trigger service_enquiries_launch_limit before insert on public.service_enquiries for each row execute function public.limit_public_enquiry();
revoke execute on function public.limit_public_enquiry() from public,anon,authenticated;


-- 0007_founder_ai_budget
-- Founder-only monetary reservation control. Default zero; no activation.
alter table public.ai_usage drop constraint ai_usage_feature_check;
alter table public.ai_usage add constraint ai_usage_feature_check check(feature in ('engineering','hr_basic','legal_readonly','finance'));
create table public.ai_budget (
 id boolean primary key default true check(id),
 monthly_paise integer not null default 0 check(monthly_paise between 0 and 1000000),
 model text,
 rate_ceiling_paise_per_million bigint check(rate_ceiling_paise_per_million between 1 and 1000000000),
 check(monthly_paise=0 or (model is not null and length(model) between 1 and 150 and rate_ceiling_paise_per_million is not null))
);
insert into public.ai_budget default values;
alter table public.ai_budget enable row level security;
revoke all on public.ai_budget from public,anon,authenticated;
grant select on public.ai_budget to service_role;
alter table public.ai_usage add column reserved_paise integer check(reserved_paise is null or reserved_paise>0);
alter table public.ai_usage add column rate_paise_per_million bigint;
alter table public.ai_usage add column model text;
-- Old reservation endpoint must not bypass the new budget.
revoke execute on function public.ai_reserve_server(uuid,text) from public,anon,authenticated,service_role;
create function public.ai_reserve_budget(_user_id uuid,_feature text,_model text)
returns uuid language plpgsql security definer set search_path=public as $$
declare s public.platform_settings; b public.ai_budget; reservation integer; charge integer; used bigint; used_cost bigint; result_id uuid; month_start timestamptz;
begin
 if _user_id is null or not exists(select 1 from public.platform_owner where user_id=_user_id) then raise exception 'owner_beta_only'; end if;
 if _feature is null or _feature not in ('engineering','hr_basic','legal_readonly','finance') then raise exception 'unknown_feature'; end if;
 perform pg_advisory_xact_lock(hashtext('integra360_ai_quota'));
 select * into s from public.platform_settings where id;
 if not found or not s.ai_enabled then raise exception 'ai_disabled'; end if;
 select * into b from public.ai_budget where id;
 if not found or b.monthly_paise<=0 or b.model is distinct from _model or b.rate_ceiling_paise_per_million is null then raise exception 'budget_not_configured'; end if;
 if (select count(*) from public.ai_usage where user_id=_user_id and created_at>now()-interval '1 minute')>=s.ai_requests_per_minute then raise exception 'rate_limited'; end if;
 if (select count(*) from public.ai_usage where user_id=_user_id and created_at>now()-interval '24 hours')>=s.ai_daily_requests_per_user then raise exception 'daily_quota_reached'; end if;
 month_start:=date_trunc('month',now() at time zone 'UTC') at time zone 'UTC';
 reservation:=s.ai_max_output_tokens+2500;
 charge:=greatest(1,ceil(reservation::numeric*b.rate_ceiling_paise_per_million/1000000)::integer);
 if exists(select 1 from public.ai_usage where created_at>=month_start and reserved_paise is null) then raise exception 'legacy_usage_requires_review'; end if;
 select coalesce(sum(greatest(reserved_tokens::bigint,coalesce(input_tokens,0)::bigint+coalesce(output_tokens,0)::bigint)),0),coalesce(sum(greatest(reserved_paise::numeric,ceil((coalesce(input_tokens,0)::numeric+coalesce(output_tokens,0)::numeric)*rate_paise_per_million/1000000))),0) into used,used_cost from public.ai_usage where created_at>=month_start;
 if used+reservation>s.ai_monthly_token_cap then raise exception 'monthly_cap_reached'; end if;
 if used_cost+charge>b.monthly_paise then raise exception 'monetary_cap_reached'; end if;
 insert into public.ai_usage(user_id,feature,reserved_tokens,reserved_paise,rate_paise_per_million,model) values(_user_id,_feature,reservation,charge,b.rate_ceiling_paise_per_million,b.model) returning id into result_id;
 return result_id;
end;
$$;
revoke all on function public.ai_reserve_budget(uuid,text,text) from public,anon,authenticated;
grant execute on function public.ai_reserve_budget(uuid,text,text) to service_role;
create function public.ai_budget_status(_model text)
returns jsonb language sql stable security definer set search_path=public as $$
 select jsonb_build_object('configured',b.monthly_paise>0 and b.model is not distinct from _model and b.rate_ceiling_paise_per_million is not null,'monthly_paise',b.monthly_paise,'reserved_paise',coalesce((select sum(greatest(u.reserved_paise::numeric,ceil((coalesce(u.input_tokens,0)::numeric+coalesce(u.output_tokens,0)::numeric)*u.rate_paise_per_million/1000000))) from public.ai_usage u where u.created_at>=date_trunc('month',now() at time zone 'UTC') at time zone 'UTC'),0),'legacy_usage',exists(select 1 from public.ai_usage u where u.created_at>=date_trunc('month',now() at time zone 'UTC') at time zone 'UTC' and u.reserved_paise is null)) from public.ai_budget b where b.id
$$;
revoke all on function public.ai_budget_status(text) from public,anon,authenticated;
grant execute on function public.ai_budget_status(text) to service_role;
-- Stop future requests if the provider reports more tokens than reserved.
create or replace function public.ai_complete_server(_id uuid,_user_id uuid,_ok boolean,_input_tokens integer,_output_tokens integer)
returns void language plpgsql security definer set search_path=public as $$
declare reserved integer;
begin
 perform pg_advisory_xact_lock(hashtext('integra360_ai_quota'));
 update public.ai_usage set status=case when _ok then 'ok' else 'failed' end,input_tokens=greatest(coalesce(_input_tokens,0),0),output_tokens=greatest(coalesce(_output_tokens,0),0),completed_at=now()
 where id=_id and user_id=_user_id and status='reserved' returning reserved_tokens into reserved;
 if found and greatest(coalesce(_input_tokens,0),0)::bigint+greatest(coalesce(_output_tokens,0),0)::bigint>reserved then
  update public.platform_settings set ai_enabled=false where id;
 end if;
end;
$$;


-- Founder-only private company capability profiles. No automatic AI access.
create table public.tender_capability_profiles (
 organization_id uuid primary key references public.organizations(id) on delete cascade,
 profile jsonb not null default '{}'::jsonb check(jsonb_typeof(profile)='object' and octet_length(profile::text)<=24000),
 updated_at timestamptz not null default now()
);
alter table public.tender_capability_profiles enable row level security;
revoke all on public.tender_capability_profiles from public,anon,authenticated;
grant select,insert,update on public.tender_capability_profiles to authenticated;
grant select,insert,update on public.tender_capability_profiles to service_role;
create policy "Founder only capability read" on public.tender_capability_profiles for select to authenticated using(public.is_platform_owner());
create policy "Founder only capability create" on public.tender_capability_profiles for insert to authenticated with check(public.is_platform_owner());
create policy "Founder only capability update" on public.tender_capability_profiles for update to authenticated using(public.is_platform_owner()) with check(public.is_platform_owner());

-- Default locked. No provider call, budget change or activation in this migration.
create table public.ai_release_gate (
 id boolean primary key default true check(id),
 mode text not null default 'locked' check(mode in ('locked','single_test')),
 consumed boolean not null default false,
 consumed_at timestamptz,
 check((consumed and consumed_at is not null) or (not consumed and consumed_at is null))
);
insert into public.ai_release_gate default values;
alter table public.ai_release_gate enable row level security;
revoke all on public.ai_release_gate from public,anon,authenticated,service_role;
grant select on public.ai_release_gate to authenticated,service_role;
create policy "Founder reads AI release gate" on public.ai_release_gate for select to authenticated using(public.is_platform_owner());
create function public.guard_ai_single_attempt() returns trigger language plpgsql security definer set search_path=public as $$
begin
 perform pg_advisory_xact_lock(hashtext('integra360_ai_quota'));
 if new.status<>'reserved' or new.reserved_paise is null or new.reserved_paise>370 or new.feature<>'engineering' or not exists(select 1 from public.platform_owner where user_id=new.user_id) then
  raise exception 'single_test_not_authorized';
 end if;
 if exists(select 1 from public.ai_usage) then raise exception 'single_test_already_attempted'; end if;
 if not exists(select 1 from public.ai_budget where id and monthly_paise between 1 and 370) then raise exception 'single_test_budget_required'; end if;
 update public.ai_release_gate set consumed=true,consumed_at=now() where id and mode='single_test' and not consumed;
 if not found then raise exception 'ai_release_locked';end if;
 return new;
end;$$;
revoke all on function public.guard_ai_single_attempt() from public,anon,authenticated,service_role;
create trigger ai_single_attempt_guard before insert on public.ai_usage for each row execute function public.guard_ai_single_attempt();

-- Private owner-operated task and approval queue. No external action is executed.
create table public.business_tasks (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id),
 department text not null check(department in ('engineering','hr','legal','finance','procurement','customer_service','marketing','academy')),
 title text not null check(length(btrim(title)) between 1 and 200),
 description text not null default '' check(length(description)<=6000),
 source_reference text not null default '' check(length(source_reference)<=500),
 due_date date,
 status text not null default 'draft' check(status in ('draft','submitted','changes_requested','approved','completed','cancelled')),
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 review_note text not null default '' check(length(review_note)<=2000),
 reviewed_by uuid references auth.users(id),
 reviewed_at timestamptz,
 unique(id,organization_id)
);
create index business_tasks_org_idx on public.business_tasks(organization_id,status,due_date);
create table public.business_task_events (
 id bigint generated always as identity primary key,
 task_id uuid not null,
 organization_id uuid not null,
 actor_id uuid not null references auth.users(id),
 from_status text,
 to_status text not null,
 created_at timestamptz not null default now(),
 foreign key(task_id,organization_id) references public.business_tasks(id,organization_id)
);
create index business_task_events_task_idx on public.business_task_events(task_id,created_at);
alter table public.business_tasks enable row level security;
alter table public.business_task_events enable row level security;
revoke all on public.business_tasks,public.business_task_events from public,anon,authenticated,service_role;
grant select,insert on public.business_tasks to authenticated;
grant update(title,department,description,source_reference,due_date,status,review_note) on public.business_tasks to authenticated;
grant select on public.business_task_events to authenticated;
create policy "Founder reads private tasks" on public.business_tasks for select to authenticated using(public.is_platform_owner());
create policy "Founder creates private tasks" on public.business_tasks for insert to authenticated with check(public.is_platform_owner() and created_by=auth.uid());
create policy "Founder updates private tasks" on public.business_tasks for update to authenticated using(public.is_platform_owner()) with check(public.is_platform_owner());
create policy "Founder reads task events" on public.business_task_events for select to authenticated using(public.is_platform_owner());

create function public.guard_business_task() returns trigger language plpgsql set search_path=public as $$
begin
 if not public.is_platform_owner() then raise exception 'founder_required';end if;
 if tg_op='INSERT' then
  if new.status<>'draft' or new.created_by is distinct from auth.uid() or new.review_note<>'' or new.reviewed_at is not null or new.reviewed_by is not null then raise exception 'draft_required';end if;
  new.created_at:=now();new.updated_at:=now();return new;
 end if;
 if new.id is distinct from old.id or new.organization_id is distinct from old.organization_id or new.created_by is distinct from old.created_by or new.created_at is distinct from old.created_at then raise exception 'immutable_task_identity';end if;
 if old.status in ('completed','cancelled') then raise exception 'terminal_task';end if;
 if new.status=old.status then
  if old.status not in ('draft','changes_requested') or new.review_note is distinct from old.review_note then raise exception 'task_content_locked';end if;
 else
  if (new.title,new.department,new.description,new.source_reference,new.due_date) is distinct from (old.title,old.department,old.description,old.source_reference,old.due_date) then raise exception 'review_exact_saved_draft';end if;
  if not ((old.status='draft' and new.status in ('submitted','cancelled')) or (old.status='submitted' and new.status in ('approved','changes_requested','cancelled')) or (old.status='changes_requested' and new.status in ('draft','cancelled')) or (old.status='approved' and new.status in ('completed','cancelled'))) then raise exception 'invalid_task_transition';end if;
  if new.status in ('approved','changes_requested','cancelled','completed') then
   if length(btrim(new.review_note))=0 or new.review_note is not distinct from old.review_note then raise exception 'fresh_review_note_required';end if;
   new.reviewed_by:=auth.uid();new.reviewed_at:=now();
  else
   new.review_note:='';new.reviewed_by:=null;new.reviewed_at:=null;
  end if;
 end if;
 new.updated_at:=now();
 return new;
end;$$;
revoke all on function public.guard_business_task() from public,anon,authenticated,service_role;
create trigger business_task_guard before insert or update on public.business_tasks for each row execute function public.guard_business_task();
create function public.record_business_task_event() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if tg_op='INSERT' then
  insert into public.business_task_events(task_id,organization_id,actor_id,from_status,to_status) values(new.id,new.organization_id,auth.uid(),null,new.status);
 elsif new.status is distinct from old.status then
  insert into public.business_task_events(task_id,organization_id,actor_id,from_status,to_status) values(new.id,new.organization_id,auth.uid(),old.status,new.status);
 end if;
 return new;
end;$$;
revoke all on function public.record_business_task_event() from public,anon,authenticated,service_role;
create trigger business_task_event after insert or update on public.business_tasks for each row execute function public.record_business_task_event();

-- Explicit company-wide task access; no partner approval or live AI access.
alter table public.access_grants drop constraint access_grants_valid_pair;
alter table public.access_grants add constraint access_grants_valid_pair check (
 (tool='tenders' and action in ('view','create','edit','delete'))
 or (tool in ('engineering_records','hr_records','legal_records','finance_records') and action in ('view','create','edit','delete'))
 or (tool='projects' and action in ('create','edit'))
 or (tool='service_enquiries' and action in ('view','edit'))
 or (tool in ('engineering_ai','hr_ai','legal_ai','finance_ai') and action='use')
 or (tool='business_tasks' and action='view')
);
alter table public.business_tasks add column assigned_user_id uuid;
-- Keep historical assignee IDs when membership is removed; active membership and the grant are rechecked by RLS on every read.
grant update(assigned_user_id) on public.business_tasks to authenticated;
create index business_tasks_assigned_idx on public.business_tasks(assigned_user_id,organization_id);
create policy "Assigned partner reads approved work only" on public.business_tasks for select to authenticated using(
 assigned_user_id=auth.uid() and status in ('approved','completed') and public.has_access(organization_id,'business_tasks','view')
);
create function public.guard_task_assignment() returns trigger language plpgsql set search_path=public as $$
begin
 if tg_op='UPDATE' then
  if new.assigned_user_id is not distinct from old.assigned_user_id then return new;end if;
  -- Assignment is part of the reviewed draft. Revocation is always possible through the access grant.
  if old.status not in ('draft','changes_requested') or new.status<>old.status then raise exception 'assignment_requires_editable_draft';end if;
 end if;
 if new.assigned_user_id is not null and not exists(
  select 1 from public.user_roles m join public.organizations o on o.id=m.organization_id
  join public.access_grants g on g.user_id=m.user_id and g.organization_id=m.organization_id
  where m.user_id=new.assigned_user_id and m.organization_id=new.organization_id and m.status='active' and o.status='active'
  and g.tool='business_tasks' and g.action='view' and g.project_id is null
 ) then raise exception 'assignee_not_authorized';end if;
 return new;
end;$$;
revoke all on function public.guard_task_assignment() from public,anon,authenticated,service_role;
create trigger business_task_assignment_guard before insert or update on public.business_tasks for each row execute function public.guard_task_assignment();

-- Staging starts with no founder bound, no paid services or AI.
do $$begin
 if (select count(*) from public.organizations)<>2 or exists(select 1 from public.platform_owner)
 or exists(select 1 from public.user_roles) or exists(select 1 from public.ai_usage)
 or not exists(select 1 from public.platform_settings where id and not ai_enabled)
 or not exists(select 1 from public.ai_budget where id and monthly_paise=0)
 or not exists(select 1 from public.commercial_settings where id and not registration_enabled and not checkout_enabled)
 or has_function_privilege('authenticated','public.ai_reserve_budget(uuid,text,text)','EXECUTE')
 or has_function_privilege('anon','public.ai_reserve_budget(uuid,text,text)','EXECUTE')
 or has_table_privilege('anon','public.org_records','SELECT')
 or has_table_privilege('anon','public.platform_owner','INSERT')
 or has_table_privilege('authenticated','public.commercial_orders','INSERT')
 then raise exception 'Staging security preflight failed'; end if;
end$$;
commit;
select (select count(*) from public.organizations) organizations,
 (select count(*) from public.platform_owner) owners,
 (select ai_enabled from public.platform_settings where id) ai_enabled,
 (select monthly_paise from public.ai_budget where id) budget_paise,
 (select registration_enabled from public.commercial_settings where id) registration_enabled,
 (select checkout_enabled from public.commercial_settings where id) checkout_enabled;

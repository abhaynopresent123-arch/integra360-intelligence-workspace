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
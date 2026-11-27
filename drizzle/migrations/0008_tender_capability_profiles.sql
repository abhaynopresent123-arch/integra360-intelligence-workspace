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

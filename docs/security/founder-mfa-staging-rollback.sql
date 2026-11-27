-- Disposable staging rollback for founder-mfa-staging-candidate.sql ONLY.
begin;
do $$
declare t text;
begin
 foreach t in array array[
 'access_grants','ai_budget','ai_release_gate','ai_usage','audit_log',
 'business_task_events','business_tasks','commercial_orders','commercial_settings',
 'org_invitations','org_records','organizations','platform_owner','platform_settings',
 'profiles','projects','service_catalogue','session_revocations',
 'tender_capability_profiles','tenders','user_roles'
 ] loop
   execute format('drop policy founder_mfa_restrict on public.%I',t);
 end loop;
 foreach t in array array['enquiries','service_enquiries'] loop
   execute format('drop policy founder_mfa_read on public.%I',t);
   execute format('drop policy founder_mfa_update on public.%I',t);
   execute format('drop policy founder_mfa_delete on public.%I',t);
 end loop;
end $$;
create or replace function public.session_is_live()
returns boolean language sql stable security definer set search_path to 'public'
as $$
  select auth.uid() is not null and not exists (
    select 1 from public.session_revocations r
    where r.user_id = auth.uid()
      and coalesce((auth.jwt()->>'iat')::bigint, 0) <= floor(extract(epoch from r.revoked_at))::bigint
  )
$$;
create or replace function public.bootstrap_session()
returns void language plpgsql security definer set search_path to 'public'
as $$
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
drop function integra_mfa_private.founder_assurance_ok();
drop schema integra_mfa_private;
commit;

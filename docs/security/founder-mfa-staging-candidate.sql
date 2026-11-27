-- STAGING CANDIDATE ONLY. Not a production migration. Run in a disposable clone
-- with synthetic auth fixtures, after confirming existing schema matches preflight.
-- Existing public enquiry INSERT remains unchanged. No permissions are widened.
begin;
create schema integra_mfa_private;
revoke all on schema integra_mfa_private from public;
grant usage on schema integra_mfa_private to authenticated;
create function integra_mfa_private.founder_assurance_ok()
returns boolean language sql stable security definer set search_path = ''
as $$
 select auth.uid() is not null and (
   not exists (select 1 from public.platform_owner o where o.user_id = auth.uid())
   or coalesce(auth.jwt()->>'aal', '') = 'aal2'
 )
$$;
revoke all on function integra_mfa_private.founder_assurance_ok() from public, anon, authenticated;
grant execute on function integra_mfa_private.founder_assurance_ok() to authenticated;
-- Central live-session checks already used by the owner, membership,
-- shared-org and individual verification RPCs; retain original revocation test.
create or replace function public.session_is_live()
returns boolean language sql stable security definer set search_path to 'public'
as $$
 select auth.uid() is not null
   and integra_mfa_private.founder_assurance_ok()
   and not exists (
     select 1 from public.session_revocations r
     where r.user_id = auth.uid()
       and coalesce((auth.jwt()->>'iat')::bigint, 0) <= floor(extract(epoch from r.revoked_at))::bigint
   )
$$;
-- These extra restrictive policies also catch paths that previously relied
-- only on a matching user_id, independently of permissive membership policies.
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
   execute format('create policy founder_mfa_restrict on public.%I as restrictive for all to authenticated using ((select integra_mfa_private.founder_assurance_ok())) with check ((select integra_mfa_private.founder_assurance_ok()))', t);
 end loop;
 foreach t in array array['enquiries','service_enquiries'] loop
   execute format('create policy founder_mfa_read on public.%I as restrictive for select to authenticated using ((select integra_mfa_private.founder_assurance_ok()))',t);
   execute format('create policy founder_mfa_update on public.%I as restrictive for update to authenticated using ((select integra_mfa_private.founder_assurance_ok())) with check ((select integra_mfa_private.founder_assurance_ok()))',t);
   execute format('create policy founder_mfa_delete on public.%I as restrictive for delete to authenticated using ((select integra_mfa_private.founder_assurance_ok()))',t);
 end loop;
end $$;
-- bootstrap_session is invoked during login before the UI challenge.
-- Preserve first-time provisioning of a not-yet-linked owner for staging.
-- A linked founder at AAL1 must not write profile data through this definer RPC.
-- Return without writes, so the login challenge can still render.
create or replace function public.bootstrap_session()
returns void language plpgsql security definer set search_path to 'public'
as $$
declare
 _uid uuid := auth.uid();
 _email text;
 _confirmed timestamptz;
 _name text;
begin
 if _uid is null then raise exception 'Not authenticated'; end if;
 if not integra_mfa_private.founder_assurance_ok() then return; end if;
 select lower(u.email),u.email_confirmed_at,
 coalesce(u.raw_user_meta_data->>'full_name',u.raw_user_meta_data->>'name','')
 into _email,_confirmed,_name from auth.users u where u.id=_uid;
 if _email is null then return; end if;
 insert into public.profiles(id,email,display_name)
 values(_uid,_email,left(coalesce(nullif(_name,''),split_part(_email,'@',1)),120))
 on conflict(id) do update set email=excluded.email;
 if _confirmed is not null then
 update public.platform_owner set user_id=_uid where user_id is null and email=_email;
 end if;
end $$;
-- Self-session revocation remains available intentionally for safe logout.
-- Cross-user revocation already calls is_platform_owner() -> session_is_live().
-- Service-role endpoints bypass RLS: review and enforce AAL2 there separately.
-- No public views or storage object policies were present during preflight.
-- Future exposed views, tables, storage and service-role endpoints need explicit review.
commit;

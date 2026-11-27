-- Run with psql -v ON_ERROR_STOP=1 only in disposable staging after the candidate.
-- Requires exactly one synthetic linked founder and the standard auth.uid/jwt helpers.
-- This is a smoke test, not the complete acceptance suite. No real tokens or users.
begin;
do $$
begin
 if (select count(*) from public.platform_owner where user_id is not null) <> 1 then
   raise exception 'Expected exactly one linked synthetic founder';
 end if;
end $$;
select set_config('test.founder_uid',(select user_id::text from public.platform_owner where user_id is not null),true);
set local role authenticated;
do $$
declare
 assurance text; claims jsonb; t text; visible bigint;
begin
 foreach assurance in array array['aal1','missing'] loop
   claims := jsonb_build_object('sub',current_setting('test.founder_uid'),
     'role','authenticated','iat',floor(extract(epoch from now())));
   if assurance <> 'missing' then claims := claims || jsonb_build_object('aal',assurance); end if;
   perform set_config('request.jwt.claims',claims::text,true);
   if public.is_platform_owner() is distinct from false then raise exception 'Owner bypass at %',assurance; end if;
   if public.session_is_live() is distinct from false then raise exception 'Live session bypass at %',assurance; end if;
   foreach t in array array[
    'access_grants','ai_budget','ai_release_gate','ai_usage','audit_log',
    'business_task_events','business_tasks','commercial_orders','commercial_settings',
    'enquiries','org_invitations','org_records','organizations','platform_owner',
    'platform_settings','profiles','projects','service_catalogue','service_enquiries',
    'session_revocations','tender_capability_profiles','tenders','user_roles'
   ] loop
     if has_table_privilege('authenticated',format('public.%I',t),'select') then
       execute format('select count(*) from public.%I',t) into visible;
       if visible <> 0 then raise exception 'Private read bypass: % at %',t,assurance; end if;
     end if;
   end loop;
 end loop;
 perform set_config('request.jwt.claims',jsonb_build_object(
 'sub',current_setting('test.founder_uid'),'role','authenticated',
 'iat',floor(extract(epoch from now())),'aal','aal2')::text,true);
 if public.is_platform_owner() is distinct from true then
   raise exception 'AAL2 founder denied; check synthetic revocation fixture';
 end if;
 if public.session_is_live() is distinct from true then raise exception 'AAL2 session denied'; end if;
end $$;
reset role;
rollback;
-- Required beyond smoke test: seed nonempty private records, test all mutations,
-- public enquiries, partner isolation, revocations, bootstrap and service-role APIs.
-- Run existing tenant regression suite with founder fixture claims set to aal2.
-- Apply rollback in staging and repeat the baseline suite.

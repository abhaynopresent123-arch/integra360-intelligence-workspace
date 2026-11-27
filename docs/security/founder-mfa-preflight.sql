-- Administrator-only diagnostic. No migrations, mutations, or factor secrets.
begin transaction read only;
select count(*) as founder_accounts,
       count(*) filter (where exists (
         select 1 from auth.mfa_factors f
         where f.user_id = o.user_id and f.status = 'verified' and f.factor_type = 'totp'
       )) as founders_with_verified_totp
from public.platform_owner o;

select n.nspname as schema_name, c.relname as table_name,
       c.relrowsecurity as rls_enabled, count(p.polname) as policy_count
from pg_class c join pg_namespace n on n.oid=c.relnamespace
left join pg_policy p on p.polrelid=c.oid
where n.nspname in ('public','storage') and c.relkind in ('r','p')
group by 1,2,3 order by 1,2;

select schemaname, tablename, policyname, permissive, roles, cmd
from pg_policies where schemaname in ('public','storage')
order by schemaname, tablename, policyname;

select p.proname, pg_get_function_identity_arguments(p.oid) as args, p.prosecdef,
       has_function_privilege('authenticated',p.oid,'execute') as authenticated_execute,
       has_function_privilege('anon',p.oid,'execute') as anon_execute
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public'
order by p.proname, args;

select c.relname as view_name, c.reloptions,
       has_table_privilege('authenticated',c.oid,'select') as authenticated_select,
       has_table_privilege('anon',c.oid,'select') as anon_select
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname='public' and c.relkind in ('v','m') order by 1;
rollback;

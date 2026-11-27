-- Run manually on each database. Counts/flags only, no row contents or credentials.
select current_database() as database_name,
 to_regclass('public.platform_owner') is not null as owner_table_present,
 to_regclass('public.ai_budget') is not null as budget_table_present,
 to_regclass('public.commercial_settings') is not null as commercial_table_present;
-- Run the following after restoring the schema and data:
select (select count(*) from public.platform_owner) as owners,
 (select count(*) from public.organizations) as organizations,
 (select count(*) from public.user_roles) as memberships,
 (select count(*) from public.tenders) as tenders,
 (select count(*) from public.org_records) as business_records,
 (select count(*) from public.enquiries) as enquiries,
 (select count(*) from public.service_enquiries) as service_enquiries,
 (select count(*) from public.ai_usage) as ai_attempts,
 (select ai_enabled from public.platform_settings where id) as ai_enabled,
 (select registration_enabled from public.commercial_settings where id) as registration_enabled,
 (select checkout_enabled from public.commercial_settings where id) as checkout_enabled,
 has_function_privilege('authenticated','public.ai_reserve_budget(uuid,text,text)','EXECUTE') as browser_reserve_allowed;

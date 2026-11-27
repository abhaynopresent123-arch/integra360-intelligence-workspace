-- NEW staging only. After creating and independently verifying your founder email account in Auth.
-- Never run against the existing Lovable database. No public signup.
begin;
do $$declare founder_id uuid; begin
 if (select count(*) from auth.users)<>1 or exists(select 1 from public.platform_owner)
 or (select count(*) from public.organizations)<>2 or exists(select 1 from public.user_roles)
 or not exists(select 1 from public.platform_settings where id and not ai_enabled)
 or not exists(select 1 from public.ai_budget where id and monthly_paise=0)
 or not exists(select 1 from public.commercial_settings where id and not registration_enabled and not checkout_enabled) then raise exception 'Not an unbound fresh staging database';end if;
 select id into strict founder_id from auth.users where lower(email)='integra360.founder@gmail.com' and email_confirmed_at is not null;
 insert into public.platform_owner(email,user_id,bound_at) values('integra360.founder@gmail.com',founder_id,now());
end$$;
commit;
select (select count(*) from public.platform_owner) as owners,(select count(*) from public.platform_owner where user_id is not null) as bound_owners,(select ai_enabled from public.platform_settings where id) as ai_enabled;

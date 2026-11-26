-- Run only against a disposable PostgreSQL database after applying migrations.
\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email,email_confirmed_at) values
('10000000-0000-4000-8000-000000000001','owner@example.test',now()),
('10000000-0000-4000-8000-000000000002','partner@example.test',now()),
('10000000-0000-4000-8000-000000000003','other@example.test',now());
insert into public.platform_owner(email,user_id,bound_at) values ('owner@example.test','10000000-0000-4000-8000-000000000001',now());
insert into public.organizations(id,name,slug) values
('20000000-0000-4000-8000-000000000001','Test A','test-a'),
('20000000-0000-4000-8000-000000000002','Test B','test-b');
insert into public.user_roles(user_id,organization_id,role) values
('10000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000001','partner'),
('10000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000002','partner');
insert into public.tenders(organization_id,title,created_by) values
('20000000-0000-4000-8000-000000000001','A','10000000-0000-4000-8000-000000000001'),
('20000000-0000-4000-8000-000000000002','B','10000000-0000-4000-8000-000000000001');

set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$begin
 if public.is_platform_owner() then raise exception 'Partner promoted'; end if;
 perform public.bootstrap_session();
 if public.is_platform_owner() then raise exception 'Bootstrap promoted partner'; end if;
 if exists(select 1 from public.tenders) then raise exception 'Default deny failed'; end if;
 if exists(select 1 from public.audit_log) then raise exception 'Audit leaked'; end if;
 begin
  insert into public.access_grants(organization_id,user_id,tool,action,granted_by) values ('20000000-0000-4000-8000-000000000001',auth.uid(),'tenders','view',auth.uid());
  raise exception 'Partner self-grant succeeded';
 exception when insufficient_privilege then null; end;
 begin
  insert into public.organizations(name,slug,created_by) values ('Unauthorized','unauthorized',auth.uid());
  raise exception 'Partner company creation succeeded';
 exception when insufficient_privilege then null; end;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
do $$begin
 if not public.is_platform_owner() then raise exception 'Owner not recognized'; end if;
 if (select count(*) from public.tenders where title in ('A','B'))<>2 then raise exception 'Owner cannot see both test workspaces'; end if;
end$$;
insert into public.access_grants(organization_id,user_id,tool,action,granted_by) values
('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','tenders','view',auth.uid());
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$begin
 if (select count(*) from public.tenders)<>1 or exists(select 1 from public.tenders where title='B') then raise exception 'Tenant isolation failed'; end if;
 if public.has_access('20000000-0000-4000-8000-000000000001','tenders','delete') then raise exception 'View grant implies delete'; end if;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
update public.user_roles set status='suspended' where user_id='10000000-0000-4000-8000-000000000002';
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$begin if exists(select 1 from public.tenders) then raise exception 'Suspension failed'; end if; end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
update public.user_roles set status='active' where user_id='10000000-0000-4000-8000-000000000002';
delete from public.access_grants where user_id='10000000-0000-4000-8000-000000000002';
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$begin if exists(select 1 from public.tenders) then raise exception 'Revocation failed'; end if; end$$;
-- Verify scoped business records, independently from tender access.
reset role;
insert into public.projects(id,organization_id,name,created_by) values
('30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','Project 1','10000000-0000-4000-8000-000000000001'),
('30000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000001','Project 2','10000000-0000-4000-8000-000000000001');
insert into public.org_records(organization_id,wing,project_id,title,created_by) values
('20000000-0000-4000-8000-000000000001','hr','30000000-0000-4000-8000-000000000001','HR A1','10000000-0000-4000-8000-000000000001'),
('20000000-0000-4000-8000-000000000001','hr','30000000-0000-4000-8000-000000000002','HR A2','10000000-0000-4000-8000-000000000001'),
('20000000-0000-4000-8000-000000000001','finance','30000000-0000-4000-8000-000000000001','Finance A1','10000000-0000-4000-8000-000000000001'),
('20000000-0000-4000-8000-000000000002','hr',null,'HR B','10000000-0000-4000-8000-000000000001');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
insert into public.access_grants(organization_id,user_id,tool,action,project_id,granted_by) values
('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','hr_records','view','30000000-0000-4000-8000-000000000001',auth.uid());
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $begin
 if (select count(*) from public.org_records)<>1 or not exists(select 1 from public.org_records where title='HR A1') then raise exception 'Project or wing isolation failed'; end if;
 update public.org_records set title='Unauthorized edit' where title='HR A1';
 if found then raise exception 'View grant permitted update'; end if;
 delete from public.org_records where title='HR A1';
 if found then raise exception 'View grant permitted deletion'; end if;
end$;
reset role;
rollback;
\echo Owner authorization regression checks passed.

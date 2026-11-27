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
-- Company capability profiles remain founder-only even with tender viewing permission.
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
insert into public.tender_capability_profiles(organization_id,profile) values ('20000000-0000-4000-8000-000000000001','{"equipment":"Test"}');
insert into public.access_grants(organization_id,user_id,tool,action,granted_by) values ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','tenders','view',auth.uid());
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$begin
 if exists(select 1 from public.tender_capability_profiles) then raise exception 'Private capability profile leaked'; end if;
 update public.tender_capability_profiles set profile='{}';
 if found then raise exception 'Partner profile edit allowed'; end if;
 begin
 insert into public.tender_capability_profiles(organization_id,profile) values ('20000000-0000-4000-8000-000000000002','{}');
 raise exception 'Partner profile creation allowed';
 exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
delete from public.access_grants where user_id='10000000-0000-4000-8000-000000000002' and tool='tenders';
do $$begin if (select count(*) from public.tender_capability_profiles)<>1 then raise exception 'Founder profile unavailable';end if;end$$;
reset role;
do $$begin if has_table_privilege('anon','public.tender_capability_profiles','SELECT') then raise exception 'Anonymous capability privilege';end if;end$$;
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
do $$begin
 if (select count(*) from public.org_records)<>1 or not exists(select 1 from public.org_records where title='HR A1') then raise exception 'Project or wing isolation failed'; end if;
 update public.org_records set title='Unauthorized edit' where title='HR A1';
 if found then raise exception 'View grant permitted update'; end if;
 delete from public.org_records where title='HR A1';
 if found then raise exception 'View grant permitted deletion'; end if;
end$$;
-- Public requests are insert-only; assigned company sees only explicitly granted requests.
reset role;
set local role anon;
insert into public.service_enquiries(id,name,phone,location,service_type,details) values
('40000000-0000-4000-8000-000000000001','Test customer','9000000000','Test site','manual_labour','Test service request'),
('40000000-0000-4000-8000-000000000002','Test customer B','9000000001','Other site','skilled_trades','Second test request');
do $$begin
 begin
  perform 1 from public.service_enquiries;
  raise exception 'Anonymous read permitted';
 exception when insufficient_privilege then null; end;
 begin
  insert into public.service_enquiries(name,phone,location,service_type,details,assigned_org_id) values ('Test','9000000000','Test site','manual_labour','Unauthorized assignment','20000000-0000-4000-8000-000000000001');
  raise exception 'Public assignment permitted';
 exception when insufficient_privilege then null; end;
end$$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
update public.service_enquiries set assigned_org_id='20000000-0000-4000-8000-000000000001' where id='40000000-0000-4000-8000-000000000001';
update public.service_enquiries set assigned_org_id='20000000-0000-4000-8000-000000000002' where id='40000000-0000-4000-8000-000000000002';
insert into public.access_grants(organization_id,user_id,tool,action,granted_by) values
('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','service_enquiries','view',auth.uid()),
('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','service_enquiries','edit',auth.uid());
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$begin
 if (select count(*) from public.service_enquiries)<>1 then raise exception 'Service tenant isolation failed'; end if;
 update public.service_enquiries set status='in_progress' where id='40000000-0000-4000-8000-000000000001';
 if not found then raise exception 'Permitted status update failed'; end if;
 begin
  update public.service_enquiries set owner_notes='Unauthorized' where id='40000000-0000-4000-8000-000000000001';
  raise exception 'Partner changed owner-controlled notes';
 exception when raise_exception then
  if sqlerrm<>'Only the status of an assigned enquiry can be changed' then raise; end if;
 end;
end$$;
-- AI usage accounting must never be writable by a browser user.
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$begin
 begin
  perform public.ai_reserve_budget(auth.uid(),'hr_basic','test-model');
  raise exception 'Direct AI quota reservation allowed';
 exception when insufficient_privilege then null; end;
 begin
  perform public.ai_complete('10000000-0000-4000-8000-000000000002',false,0,0);
  raise exception 'Client AI accounting permitted';
 exception when insufficient_privilege then null; end;
end$$;
reset role;
set local role service_role;
do $$begin
 begin
  perform public.ai_reserve_budget('10000000-0000-4000-8000-000000000001','engineering','test-model');
  raise exception 'Disabled AI accepted';
 exception when raise_exception then
  if sqlerrm<>'ai_disabled' then raise; end if;
 end;
end$$;
reset role;
update public.platform_settings set ai_enabled=true,ai_monthly_token_cap=7400,ai_max_output_tokens=1200 where id;
set local role service_role;
do $$begin
 begin perform public.ai_reserve_budget('10000000-0000-4000-8000-000000000001','engineering','test-model'); raise exception 'Zero budget allowed'; exception when raise_exception then if sqlerrm<>'budget_not_configured' then raise; end if; end;
 begin perform public.ai_reserve_server('10000000-0000-4000-8000-000000000001','hr_basic'); raise exception 'Legacy quota bypass'; exception when insufficient_privilege then null; end;
end$$;
reset role;
update public.ai_budget set monthly_paise=37,model='test-model',rate_ceiling_paise_per_million=10000 where id;
set local role service_role;
do $$begin
 begin perform public.ai_reserve_budget('10000000-0000-4000-8000-000000000001','engineering','test-model'); raise exception 'Locked gate permitted reservation'; exception when raise_exception then if sqlerrm<>'ai_release_locked' then raise;end if;end;
end$$;
reset role;
update public.ai_release_gate set mode='single_test' where id;
set local role service_role;
do $$declare request_id uuid; begin
 begin
  perform public.ai_reserve_budget('10000000-0000-4000-8000-000000000002','hr_basic','test-model');
  raise exception 'Nonowner AI accepted';
 exception when raise_exception then
  if sqlerrm<>'owner_beta_only' then raise; end if;
 end;
 begin
  perform public.ai_reserve_budget('10000000-0000-4000-8000-000000000001','engineering','wrong-model');
  raise exception 'Unapproved model accepted';
 exception when raise_exception then if sqlerrm<>'budget_not_configured' then raise; end if; end;
 request_id:=public.ai_reserve_budget('10000000-0000-4000-8000-000000000001','engineering','test-model');
 perform public.ai_complete_server(request_id,'10000000-0000-4000-8000-000000000001',false,0,0);
 begin
  perform public.ai_reserve_budget('10000000-0000-4000-8000-000000000001','engineering','test-model');
  raise exception 'Quota reused after failed attempt';
 exception when raise_exception then
  if sqlerrm<>'monetary_cap_reached' then raise; end if;
 end;
end$$;
reset role;
update public.ai_budget set monthly_paise=370 where id;
set local role service_role;
do $$begin
 begin perform public.ai_reserve_budget('10000000-0000-4000-8000-000000000001','engineering','test-model'); raise exception 'Second attempt accepted'; exception when raise_exception then if sqlerrm<>'single_test_already_attempted' then raise;end if;end;
end$$;
reset role;
do $$begin
 if not exists(select 1 from public.ai_release_gate where id and consumed and consumed_at is not null) then raise exception 'Attempt not consumed';end if;
 if has_table_privilege('authenticated','public.ai_release_gate','UPDATE') or has_table_privilege('anon','public.ai_release_gate','SELECT') then raise exception 'Gate access leak';end if;
end$$;
-- Task approval tests: owner, exact saved content, transition history and outsider denial.
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
insert into public.business_tasks(id,organization_id,department,title,created_by) values ('50000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','engineering','Synthetic task',auth.uid());
do $$begin
 begin update public.business_tasks set status='approved',review_note='Test' where id='50000000-0000-4000-8000-000000000001';raise exception 'Skipped submission';exception when raise_exception then if sqlerrm<>'invalid_task_transition' then raise;end if;end;
 update public.business_tasks set status='submitted' where id='50000000-0000-4000-8000-000000000001';
 begin update public.business_tasks set status='approved' where id='50000000-0000-4000-8000-000000000001';raise exception 'Missing note accepted';exception when raise_exception then if sqlerrm<>'fresh_review_note_required' then raise;end if;end;
 begin update public.business_tasks set title='Changed',status='approved',review_note='Test' where id='50000000-0000-4000-8000-000000000001';raise exception 'Changed submitted draft approved';exception when raise_exception then if sqlerrm<>'review_exact_saved_draft' then raise;end if;end;
 update public.business_tasks set status='approved',review_note='Reviewed evidence' where id='50000000-0000-4000-8000-000000000001';
 begin update public.business_tasks set title='Changed' where id='50000000-0000-4000-8000-000000000001';raise exception 'Approved content changed';exception when raise_exception then if sqlerrm<>'task_content_locked' then raise;end if;end;
 update public.business_tasks set status='completed',review_note='Manual completion verified' where id='50000000-0000-4000-8000-000000000001';
 if (select count(*) from public.business_task_events where task_id='50000000-0000-4000-8000-000000000001')<>4 then raise exception 'Missing history';end if;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$begin
 if exists(select 1 from public.business_tasks) or exists(select 1 from public.business_task_events) then raise exception 'Partner task data leaked';end if;
 update public.business_tasks set status='cancelled';
 if found then raise exception 'Partner update succeeded';end if;
 begin insert into public.business_tasks(organization_id,department,title,created_by) values ('20000000-0000-4000-8000-000000000001','hr','Unauthorized',auth.uid());raise exception 'Partner task insert allowed';exception when raise_exception then if sqlerrm<>'founder_required' then raise;end if; when insufficient_privilege then null;end;
end$$;
reset role;
do $$begin
 if has_table_privilege('anon','public.business_tasks','SELECT') or has_table_privilege('authenticated','public.business_task_events','UPDATE') or has_table_privilege('authenticated','public.business_tasks','DELETE') then raise exception 'Task privileges too broad';end if;
end$$;
-- Partner assignment access only for the explicit approved task, with active grant.
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
insert into public.access_grants(organization_id,user_id,tool,action,granted_by) values ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','business_tasks','view',auth.uid());
insert into public.business_tasks(id,organization_id,department,title,created_by,assigned_user_id) values ('50000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000001','hr','Assigned work',auth.uid(),'10000000-0000-4000-8000-000000000002');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$begin if exists(select 1 from public.business_tasks) then raise exception 'Unapproved task leaked';end if;end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
update public.business_tasks set status='submitted' where id='50000000-0000-4000-8000-000000000002';
update public.business_tasks set status='approved',review_note='Reviewed' where id='50000000-0000-4000-8000-000000000002';
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$begin
 if (select count(*) from public.business_tasks)<>1 or not exists(select 1 from public.business_tasks where title='Assigned work') then raise exception 'Assignment isolation failed';end if;
 update public.business_tasks set status='completed',review_note='Unauthorized';
 if found then raise exception 'Partner approval allowed';end if;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
delete from public.access_grants where user_id='10000000-0000-4000-8000-000000000002' and tool='business_tasks';
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$begin if exists(select 1 from public.business_tasks) then raise exception 'Revoked task access persisted';end if;end$$;
reset role;
-- Commercial beta: draft prices are owner-only and no API role can create payments.
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
do $$begin
 if (select count(*) from public.service_catalogue)<>9 then raise exception 'Owner catalogue missing'; end if;
 if exists(select 1 from public.service_catalogue where price_minor is not null) then raise exception 'Unapproved default price'; end if;
 update public.service_catalogue set cost_minor=12345 where code='hr_pdf';
 if (select price_minor from public.service_catalogue where code='hr_pdf')<>13580 then raise exception 'Cost plus calculation failed'; end if;
 if not found then raise exception 'Owner price edit failed'; end if;
 if (public.individual_verification()->>'email_verified')::boolean is not true then raise exception 'Email verification not recognized'; end if;
 if (public.individual_verification()->>'phone_verified')::boolean is not false then raise exception 'Unverified phone accepted'; end if;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$begin
 if exists(select 1 from public.service_catalogue) then raise exception 'Draft prices leaked'; end if;
 update public.service_catalogue set cost_minor=1 where code='hr_pdf';
 if found then raise exception 'Partner price edit allowed'; end if;
 begin
  insert into public.commercial_orders(user_id,service_code,amount_minor,currency) values(auth.uid(),'hr_pdf',100,'INR');
  raise exception 'Client order creation permitted';
 exception when insufficient_privilege then null; end;
end$$;
reset role;
set local role service_role;
do $$begin
 if exists(select 1 from public.commercial_settings where registration_enabled or checkout_enabled) then raise exception 'Commercial switches open'; end if;
 begin
  insert into public.commercial_orders(user_id,service_code,amount_minor,currency) values('10000000-0000-4000-8000-000000000002','hr_pdf',100,'INR');
  raise exception 'Premature service order creation permitted';
 exception when insufficient_privilege then null; end;
end$$;
-- Public intake caps cannot be bypassed using caller-supplied timestamps.
reset role;
set local role anon;
insert into public.enquiries(name,email,division,message,created_at)
select 'Launch test','launch-test@example.invalid','general','Synthetic test enquiry',now()-interval '7 days' from generate_series(1,3);
do $$begin
 begin
  insert into public.enquiries(name,email,division,message,created_at) values('Launch test','LAUNCH-TEST@example.invalid','general','Synthetic test enquiry',now()-interval '7 days');
  raise exception 'Intake cap bypassed';
 exception when raise_exception then
  if sqlerrm<>'Intake temporarily limited' then raise; end if;
 end;
 begin
  insert into public.service_enquiries(name,phone,location,service_type,details) values('Test','-------','Test site','manual_labour','Synthetic test enquiry');
  raise exception 'Invalid phone accepted';
 exception when raise_exception then
  if sqlerrm<>'Invalid phone' then raise; end if;
 end;
end$$;
reset role;
rollback;
\echo Owner authorization regression checks passed.

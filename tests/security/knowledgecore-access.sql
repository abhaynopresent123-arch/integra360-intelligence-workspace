-- Synthetic fixtures only. Run in disposable CI database.
\set ON_ERROR_STOP on
begin;
-- Extend the test JWT fixture with session ID and assurance level; rollback restores it.
create or replace function auth.jwt() returns jsonb language sql stable as $$
 select jsonb_build_object('iat',extract(epoch from now())::bigint,'aal',current_setting('request.jwt.claim.aal',true),'session_id',current_setting('request.jwt.claim.session_id',true))
$$;
insert into auth.users(id,email,email_confirmed_at) values
('81000000-0000-4000-8000-000000000001','kc-owner@example.test',now()),
('81000000-0000-4000-8000-000000000002','kc-a@example.test',now()),
('81000000-0000-4000-8000-000000000003','kc-b@example.test',now()),
('81000000-0000-4000-8000-000000000004','kc-a-other@example.test',now());
insert into auth.sessions(id,user_id) values
('82000000-0000-4000-8000-000000000001','81000000-0000-4000-8000-000000000001'),
('82000000-0000-4000-8000-000000000002','81000000-0000-4000-8000-000000000002'),
('82000000-0000-4000-8000-000000000003','81000000-0000-4000-8000-000000000003'),
('82000000-0000-4000-8000-000000000004','81000000-0000-4000-8000-000000000004');
insert into public.platform_owner(email,user_id,bound_at) values ('kc-owner@example.test','81000000-0000-4000-8000-000000000001',now());
insert into public.organizations(id,name,slug) values
('83000000-0000-4000-8000-000000000001','KC owner test','kc-owner'),
('83000000-0000-4000-8000-000000000002','KC A test','kc-a'),
('83000000-0000-4000-8000-000000000003','KC B test','kc-b');
insert into public.user_roles(user_id,organization_id,role) values
('81000000-0000-4000-8000-000000000002','83000000-0000-4000-8000-000000000002','partner'),
('81000000-0000-4000-8000-000000000003','83000000-0000-4000-8000-000000000003','partner'),
('81000000-0000-4000-8000-000000000004','83000000-0000-4000-8000-000000000002','partner');
set local role authenticated;
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000001',true),set_config('request.jwt.claim.session_id','82000000-0000-4000-8000-000000000001',true),set_config('request.jwt.claim.aal','aal1',true);
do $$begin
 begin
 insert into public.knowledgecore_notes(organization_id,wing,title,source,summary,limitation) values ('83000000-0000-4000-8000-000000000001','engineering','Denied','Test','Synthetic','Test');
 raise exception 'AAL1 founder write succeeded'; exception when insufficient_privilege then null; end;
end$$;
select set_config('request.jwt.claim.aal','aal2',true);
insert into public.knowledgecore_notes(organization_id,wing,title,source,summary,limitation) values
('83000000-0000-4000-8000-000000000001','engineering','Shared A','Test source','Synthetic checklist','Verify'),
('83000000-0000-4000-8000-000000000001','engineering','Private','Test source','Synthetic private','Verify'),
('83000000-0000-4000-8000-000000000001','hr','Draft','Test source','Synthetic draft','Verify');
do $$begin
 begin
 update public.knowledgecore_notes set status='approved' where title='Shared A';
 raise exception 'Missing review accepted'; exception when raise_exception then if sqlerrm<>'all review checks required' then raise;end if;end;
end$$;
update public.knowledgecore_notes set status='approved',rights_checked=true,sanitized_checked=true,accuracy_checked=true where title in ('Shared A','Private');
insert into public.knowledgecore_agreements(organization_id,agreement_reference,status,valid_from,valid_until) values
('83000000-0000-4000-8000-000000000002','Synthetic agreement A','pending',now()-interval '1 day',now()+interval '1 day'),
('83000000-0000-4000-8000-000000000003','Synthetic agreement B','active',now()-interval '1 day',now()+interval '1 day');
insert into public.knowledgecore_grants(organization_id,user_id,wing) values
('83000000-0000-4000-8000-000000000002','81000000-0000-4000-8000-000000000002','engineering'),
('83000000-0000-4000-8000-000000000003','81000000-0000-4000-8000-000000000003','engineering');
insert into public.knowledgecore_shares(note_id,organization_id) select id,'83000000-0000-4000-8000-000000000002' from public.knowledgecore_notes where title='Shared A';
do $$begin
 begin
 insert into public.knowledgecore_shares(note_id,organization_id) select id,'83000000-0000-4000-8000-000000000002' from public.knowledgecore_notes where title='Draft';
 raise exception 'Draft shared'; exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000002',true),set_config('request.jwt.claim.session_id','82000000-0000-4000-8000-000000000002',true);
do $$begin if exists(select 1 from public.knowledgecore_notes) then raise exception 'Pending agreement allowed';end if;end$$;
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000001',true),set_config('request.jwt.claim.session_id','82000000-0000-4000-8000-000000000001',true);
update public.knowledgecore_agreements set status='active' where organization_id='83000000-0000-4000-8000-000000000002';
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000002',true),set_config('request.jwt.claim.session_id','82000000-0000-4000-8000-000000000002',true);
do $$begin
 if (select count(*) from public.knowledgecore_notes)<>1 or not exists(select 1 from public.knowledgecore_notes where title='Shared A') then raise exception 'Approved share scope failed';end if;
 if exists(select 1 from public.knowledgecore_agreements) or exists(select 1 from public.knowledgecore_grants) or exists(select 1 from public.knowledgecore_shares) then raise exception 'Private grant data leaked';end if;
 update public.knowledgecore_notes set status='withdrawn' where title='Shared A';if found then raise exception 'Partner mutated note';end if;
 begin
 insert into public.knowledgecore_grants(organization_id,user_id,wing) values ('83000000-0000-4000-8000-000000000002',auth.uid(),'hr');
 raise exception 'Self grant allowed'; exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.aal','aal1',true);
do $$begin if exists(select 1 from public.knowledgecore_notes) then raise exception 'Partner AAL1 allowed';end if;end$$;
select set_config('request.jwt.claim.aal','aal2',true),set_config('request.jwt.claim.session_id','82000000-0000-4000-8000-000000000003',true);
do $$begin if exists(select 1 from public.knowledgecore_notes) then raise exception 'Forged session allowed';end if;end$$;
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000003',true);
do $$begin if exists(select 1 from public.knowledgecore_notes) then raise exception 'Cross tenant share leaked';end if;end$$;
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000004',true),set_config('request.jwt.claim.session_id','82000000-0000-4000-8000-000000000004',true);
do $$begin if exists(select 1 from public.knowledgecore_notes) then raise exception 'Same company without user grant allowed';end if;end$$;
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000001',true),set_config('request.jwt.claim.session_id','82000000-0000-4000-8000-000000000001',true);
update public.knowledgecore_agreements set status='suspended' where organization_id='83000000-0000-4000-8000-000000000002';
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000002',true),set_config('request.jwt.claim.session_id','82000000-0000-4000-8000-000000000002',true);
do $$begin if exists(select 1 from public.knowledgecore_notes) then raise exception 'Suspended agreement allowed';end if;end$$;
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000001',true),set_config('request.jwt.claim.session_id','82000000-0000-4000-8000-000000000001',true);
update public.knowledgecore_agreements set status='active' where organization_id='83000000-0000-4000-8000-000000000002';
update public.user_roles set status='suspended' where user_id='81000000-0000-4000-8000-000000000002';
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000002',true),set_config('request.jwt.claim.session_id','82000000-0000-4000-8000-000000000002',true);
do $$begin if exists(select 1 from public.knowledgecore_notes) then raise exception 'Suspended member allowed';end if;end$$;
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000001',true),set_config('request.jwt.claim.session_id','82000000-0000-4000-8000-000000000001',true);
update public.user_roles set status='active' where user_id='81000000-0000-4000-8000-000000000002';
-- Verify agreement expiry, individual permission revocation, and explicit share revocation.
update public.knowledgecore_agreements set valid_from=now()-interval '2 days',valid_until=now()-interval '1 day' where organization_id='83000000-0000-4000-8000-000000000002';
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000002',true),set_config('request.jwt.claim.session_id','82000000-0000-4000-8000-000000000002',true);
do $$begin if exists(select 1 from public.knowledgecore_notes) then raise exception 'Expired agreement allowed';end if;end$$;
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000001',true),set_config('request.jwt.claim.session_id','82000000-0000-4000-8000-000000000001',true);
update public.knowledgecore_agreements set valid_from=now()-interval '1 day',valid_until=now()+interval '1 day' where organization_id='83000000-0000-4000-8000-000000000002';
delete from public.knowledgecore_grants where user_id='81000000-0000-4000-8000-000000000002';
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000002',true),set_config('request.jwt.claim.session_id','82000000-0000-4000-8000-000000000002',true);
do $$begin if exists(select 1 from public.knowledgecore_notes) then raise exception 'Revoked grant allowed';end if;end$$;
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000001',true),set_config('request.jwt.claim.session_id','82000000-0000-4000-8000-000000000001',true);
insert into public.knowledgecore_grants(organization_id,user_id,wing) values ('83000000-0000-4000-8000-000000000002','81000000-0000-4000-8000-000000000002','hr');
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000002',true),set_config('request.jwt.claim.session_id','82000000-0000-4000-8000-000000000002',true);
do $$begin if exists(select 1 from public.knowledgecore_notes) then raise exception 'Wrong department allowed';end if;end$$;
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000001',true),set_config('request.jwt.claim.session_id','82000000-0000-4000-8000-000000000001',true);
insert into public.knowledgecore_grants(organization_id,user_id,wing) values ('83000000-0000-4000-8000-000000000002','81000000-0000-4000-8000-000000000002','engineering');
delete from public.knowledgecore_shares where organization_id='83000000-0000-4000-8000-000000000002';
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000002',true),set_config('request.jwt.claim.session_id','82000000-0000-4000-8000-000000000002',true);
do $$begin if exists(select 1 from public.knowledgecore_notes) then raise exception 'Revoked share allowed';end if;end$$;
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000001',true),set_config('request.jwt.claim.session_id','82000000-0000-4000-8000-000000000001',true);
insert into public.knowledgecore_shares(note_id,organization_id) select id,'83000000-0000-4000-8000-000000000002' from public.knowledgecore_notes where title='Shared A';
-- Confirm restored grants and shares actually restore the authorized read before withdrawal.
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000002',true),set_config('request.jwt.claim.session_id','82000000-0000-4000-8000-000000000002',true);
do $$begin if (select count(*) from public.knowledgecore_notes)<>1 then raise exception 'Restored authorized access failed';end if;end$$;
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000001',true),set_config('request.jwt.claim.session_id','82000000-0000-4000-8000-000000000001',true);
update public.knowledgecore_notes set status='withdrawn' where title='Shared A';
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000002',true),set_config('request.jwt.claim.session_id','82000000-0000-4000-8000-000000000002',true);
do $$begin if exists(select 1 from public.knowledgecore_notes) then raise exception 'Withdrawn note leaked';end if;end$$;
-- Revoke the actual session and verify the owner cannot read protected data.
reset role;
delete from auth.sessions where id='82000000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000001',true),set_config('request.jwt.claim.session_id','82000000-0000-4000-8000-000000000001',true);
do $$begin if exists(select 1 from public.knowledgecore_notes) then raise exception 'Deleted auth session allowed owner reads';end if;end$$;
reset role;
do $$begin if has_table_privilege('anon','public.knowledgecore_notes','SELECT') then raise exception 'Anonymous read privilege';end if;end$$;
rollback;

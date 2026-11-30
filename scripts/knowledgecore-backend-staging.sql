-- STAGING CANDIDATE ONLY. Apply to disposable database; no production deploy.
begin;
create schema knowledgecore_private;
revoke all on schema knowledgecore_private from public, anon, authenticated;
grant usage on schema knowledgecore_private to authenticated;

create table public.knowledgecore_notes (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id),
 wing text not null check (wing in ('engineering','hr','legal','finance','tenders','operations')),
 title text not null check (char_length(btrim(title)) between 1 and 160),
 source text not null check (char_length(btrim(source)) between 1 and 240),
 summary text not null check (char_length(btrim(summary)) between 1 and 4000),
 limitation text not null check (char_length(btrim(limitation)) between 1 and 1000),
 status text not null default 'draft' check (status in ('draft','approved','withdrawn')),
 rights_checked boolean not null default false,
 sanitized_checked boolean not null default false,
 accuracy_checked boolean not null default false,
 created_by uuid not null default auth.uid(),
 created_at timestamptz not null default now(),
 reviewed_by uuid, reviewed_at timestamptz,
 check (status <> 'approved' or (rights_checked and sanitized_checked and accuracy_checked and reviewed_by is not null and reviewed_at is not null))
);
create table public.knowledgecore_agreements (
 organization_id uuid primary key references public.organizations(id),
 agreement_reference text not null check (char_length(btrim(agreement_reference)) between 1 and 240),
 status text not null default 'pending' check (status in ('pending','active','suspended','revoked')),
 capital_bps integer not null default 1500 check (capital_bps=1500),
 service_profit_bps integer not null default 1500 check (service_profit_bps=1500),
 ai_markup_bps integer not null default 1000 check (ai_markup_bps=1000),
 valid_from timestamptz not null,
 valid_until timestamptz not null check (valid_until>valid_from),
 recorded_by uuid not null default auth.uid()
);
create table public.knowledgecore_grants (
 organization_id uuid not null references public.knowledgecore_agreements(organization_id),
 user_id uuid not null references auth.users(id),
 wing text not null check (wing in ('engineering','hr','legal','finance','tenders','operations')),
 granted_by uuid not null default auth.uid(),
 primary key (organization_id,user_id,wing)
);
create table public.knowledgecore_shares (
 note_id uuid not null references public.knowledgecore_notes(id),
 organization_id uuid not null references public.knowledgecore_agreements(organization_id),
 shared_by uuid not null default auth.uid(),
 primary key (note_id,organization_id)
);
create index knowledgecore_grants_user_idx on public.knowledgecore_grants(user_id,organization_id,wing);
create index knowledgecore_notes_org_idx on public.knowledgecore_notes(organization_id,status,wing);
alter table public.knowledgecore_notes enable row level security;
alter table public.knowledgecore_agreements enable row level security;
alter table public.knowledgecore_grants enable row level security;
alter table public.knowledgecore_shares enable row level security;
revoke all on public.knowledgecore_notes,public.knowledgecore_agreements,public.knowledgecore_grants,public.knowledgecore_shares from public,anon,authenticated;
grant select on public.knowledgecore_notes,public.knowledgecore_agreements,public.knowledgecore_grants,public.knowledgecore_shares to authenticated;
grant insert(organization_id,wing,title,source,summary,limitation) on public.knowledgecore_notes to authenticated;
grant update(status,rights_checked,sanitized_checked,accuracy_checked) on public.knowledgecore_notes to authenticated;
grant insert(organization_id,agreement_reference,status,valid_from,valid_until),update(agreement_reference,status,valid_from,valid_until) on public.knowledgecore_agreements to authenticated;
grant insert(organization_id,user_id,wing),delete on public.knowledgecore_grants to authenticated;
grant insert(note_id,organization_id),delete on public.knowledgecore_shares to authenticated;

-- Private predicates use the verified JWT and live Auth session, not user metadata.
create function knowledgecore_private.live_aal2() returns boolean
language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and coalesce(auth.jwt()->>'aal','')='aal2'
 and public.session_is_live()
 and exists(select 1 from auth.sessions s where s.user_id=auth.uid() and s.id::text=auth.jwt()->>'session_id')
$$;
create function knowledgecore_private.owner_ok() returns boolean
language sql stable security invoker set search_path='' as $$
 select knowledgecore_private.live_aal2() and public.is_platform_owner()
$$;
create function knowledgecore_private.partner_note_ok(_note uuid,_wing text) returns boolean
language sql stable security definer set search_path='' as $$
 select knowledgecore_private.live_aal2() and exists(
 select 1 from public.knowledgecore_shares s
 join public.knowledgecore_agreements a on a.organization_id=s.organization_id
 join public.knowledgecore_grants g on g.organization_id=s.organization_id and g.wing=_wing
 join public.organizations o on o.id=s.organization_id
 where s.note_id=_note and g.user_id=auth.uid() and o.kind='partner' and o.status='active'
 and a.status='active' and a.valid_from<=now() and a.valid_until>now()
 and public.current_user_is_member(s.organization_id)
 )
$$;
revoke all on function knowledgecore_private.live_aal2(),knowledgecore_private.owner_ok(),knowledgecore_private.partner_note_ok(uuid,text) from public,anon,authenticated;
grant execute on function knowledgecore_private.live_aal2(),knowledgecore_private.owner_ok(),knowledgecore_private.partner_note_ok(uuid,text) to authenticated;

create function knowledgecore_private.review_transition() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if old.status='withdrawn' or (old.status='approved' and new.status<>'withdrawn')
 or (old.status='draft' and new.status not in ('approved','withdrawn')) then
 raise exception 'invalid knowledge review transition';
 end if;
 if new.status='approved' then
  if not (new.rights_checked and new.sanitized_checked and new.accuracy_checked) then
   raise exception 'all review checks required';
  end if;
  new.reviewed_by:=auth.uid(); new.reviewed_at:=now();
 else
  new.rights_checked:=old.rights_checked;new.sanitized_checked:=old.sanitized_checked;new.accuracy_checked:=old.accuracy_checked;
  new.reviewed_by:=old.reviewed_by;new.reviewed_at:=old.reviewed_at;
 end if;
 return new;
end $$;
revoke all on function knowledgecore_private.review_transition() from public,anon,authenticated;
create trigger knowledgecore_review before update on public.knowledgecore_notes for each row execute function knowledgecore_private.review_transition();

create policy kc_notes_owner_read on public.knowledgecore_notes for select to authenticated using (knowledgecore_private.owner_ok());
create policy kc_notes_partner_read on public.knowledgecore_notes for select to authenticated using (
 status='approved' and knowledgecore_private.partner_note_ok(id,wing));
create policy kc_notes_owner_insert on public.knowledgecore_notes for insert to authenticated with check (
 knowledgecore_private.owner_ok() and status='draft' and created_by=auth.uid()
 and exists(select 1 from public.organizations o where o.id=organization_id and o.status='active'));
create policy kc_notes_owner_update on public.knowledgecore_notes for update to authenticated using (knowledgecore_private.owner_ok()) with check (knowledgecore_private.owner_ok());
create policy kc_agreement_owner_read on public.knowledgecore_agreements for select to authenticated using (knowledgecore_private.owner_ok());
create policy kc_agreement_owner_insert on public.knowledgecore_agreements for insert to authenticated with check (
 knowledgecore_private.owner_ok() and recorded_by=auth.uid() and exists(select 1 from public.organizations o where o.id=organization_id and o.kind='partner' and o.status='active'));
create policy kc_agreement_owner_update on public.knowledgecore_agreements for update to authenticated using (knowledgecore_private.owner_ok()) with check (knowledgecore_private.owner_ok());
create policy kc_grant_owner_read on public.knowledgecore_grants for select to authenticated using (knowledgecore_private.owner_ok());
create policy kc_grant_owner_insert on public.knowledgecore_grants for insert to authenticated with check (
 knowledgecore_private.owner_ok() and granted_by=auth.uid()
 and exists(select 1 from public.user_roles m where m.organization_id=knowledgecore_grants.organization_id and m.user_id=knowledgecore_grants.user_id and m.status='active'));
create policy kc_grant_owner_delete on public.knowledgecore_grants for delete to authenticated using (knowledgecore_private.owner_ok());
create policy kc_share_owner_read on public.knowledgecore_shares for select to authenticated using (knowledgecore_private.owner_ok());
create policy kc_share_owner_insert on public.knowledgecore_shares for insert to authenticated with check (
 knowledgecore_private.owner_ok() and shared_by=auth.uid()
 and exists(select 1 from public.knowledgecore_notes n where n.id=note_id and n.status='approved'));
create policy kc_share_owner_delete on public.knowledgecore_shares for delete to authenticated using (knowledgecore_private.owner_ok());
-- Access and agreement audit uses existing audit trigger; agreement reference must be non-sensitive metadata.
create trigger kc_agreement_audit after insert or update on public.knowledgecore_agreements for each row execute function public.audit_row();
create trigger kc_grant_audit after insert or delete on public.knowledgecore_grants for each row execute function public.audit_row();
create trigger kc_share_audit after insert or delete on public.knowledgecore_shares for each row execute function public.audit_row();
commit;

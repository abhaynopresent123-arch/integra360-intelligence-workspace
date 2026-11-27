-- Private owner-operated task and approval queue. No external action is executed.
create table public.business_tasks (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id),
 department text not null check(department in ('engineering','hr','legal','finance','procurement','customer_service','marketing','academy')),
 title text not null check(length(btrim(title)) between 1 and 200),
 description text not null default '' check(length(description)<=6000),
 source_reference text not null default '' check(length(source_reference)<=500),
 due_date date,
 status text not null default 'draft' check(status in ('draft','submitted','changes_requested','approved','completed','cancelled')),
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 review_note text not null default '' check(length(review_note)<=2000),
 reviewed_by uuid references auth.users(id),
 reviewed_at timestamptz,
 unique(id,organization_id)
);
create index business_tasks_org_idx on public.business_tasks(organization_id,status,due_date);
create table public.business_task_events (
 id bigint generated always as identity primary key,
 task_id uuid not null,
 organization_id uuid not null,
 actor_id uuid not null references auth.users(id),
 from_status text,
 to_status text not null,
 created_at timestamptz not null default now(),
 foreign key(task_id,organization_id) references public.business_tasks(id,organization_id)
);
create index business_task_events_task_idx on public.business_task_events(task_id,created_at);
alter table public.business_tasks enable row level security;
alter table public.business_task_events enable row level security;
revoke all on public.business_tasks,public.business_task_events from public,anon,authenticated,service_role;
grant select,insert on public.business_tasks to authenticated;
grant update(title,department,description,source_reference,due_date,status,review_note) on public.business_tasks to authenticated;
grant select on public.business_task_events to authenticated;
create policy "Founder reads private tasks" on public.business_tasks for select to authenticated using(public.is_platform_owner());
create policy "Founder creates private tasks" on public.business_tasks for insert to authenticated with check(public.is_platform_owner() and created_by=auth.uid());
create policy "Founder updates private tasks" on public.business_tasks for update to authenticated using(public.is_platform_owner()) with check(public.is_platform_owner());
create policy "Founder reads task events" on public.business_task_events for select to authenticated using(public.is_platform_owner());

create function public.guard_business_task() returns trigger language plpgsql set search_path=public as $$
begin
 if not public.is_platform_owner() then raise exception 'founder_required';end if;
 if tg_op='INSERT' then
  if new.status<>'draft' or new.created_by is distinct from auth.uid() or new.review_note<>'' or new.reviewed_at is not null or new.reviewed_by is not null then raise exception 'draft_required';end if;
  new.created_at:=now();new.updated_at:=now();return new;
 end if;
 if new.id is distinct from old.id or new.organization_id is distinct from old.organization_id or new.created_by is distinct from old.created_by or new.created_at is distinct from old.created_at then raise exception 'immutable_task_identity';end if;
 if old.status in ('completed','cancelled') then raise exception 'terminal_task';end if;
 if new.status=old.status then
  if old.status not in ('draft','changes_requested') or new.review_note is distinct from old.review_note then raise exception 'task_content_locked';end if;
 else
  if (new.title,new.department,new.description,new.source_reference,new.due_date) is distinct from (old.title,old.department,old.description,old.source_reference,old.due_date) then raise exception 'review_exact_saved_draft';end if;
  if not ((old.status='draft' and new.status in ('submitted','cancelled')) or (old.status='submitted' and new.status in ('approved','changes_requested','cancelled')) or (old.status='changes_requested' and new.status in ('draft','cancelled')) or (old.status='approved' and new.status in ('completed','cancelled'))) then raise exception 'invalid_task_transition';end if;
  if new.status in ('approved','changes_requested','cancelled','completed') then
   if length(btrim(new.review_note))=0 or new.review_note is not distinct from old.review_note then raise exception 'fresh_review_note_required';end if;
   new.reviewed_by:=auth.uid();new.reviewed_at:=now();
  else
   new.review_note:='';new.reviewed_by:=null;new.reviewed_at:=null;
  end if;
 end if;
 new.updated_at:=now();
 return new;
end;$$;
revoke all on function public.guard_business_task() from public,anon,authenticated,service_role;
create trigger business_task_guard before insert or update on public.business_tasks for each row execute function public.guard_business_task();
create function public.record_business_task_event() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if tg_op='INSERT' then
  insert into public.business_task_events(task_id,organization_id,actor_id,from_status,to_status) values(new.id,new.organization_id,auth.uid(),null,new.status);
 elsif new.status is distinct from old.status then
  insert into public.business_task_events(task_id,organization_id,actor_id,from_status,to_status) values(new.id,new.organization_id,auth.uid(),old.status,new.status);
 end if;
 return new;
end;$$;
revoke all on function public.record_business_task_event() from public,anon,authenticated,service_role;
create trigger business_task_event after insert or update on public.business_tasks for each row execute function public.record_business_task_event();

-- Explicit company-wide task access; no partner approval or live AI access.
alter table public.access_grants drop constraint access_grants_valid_pair;
alter table public.access_grants add constraint access_grants_valid_pair check (
 (tool='tenders' and action in ('view','create','edit','delete'))
 or (tool in ('engineering_records','hr_records','legal_records','finance_records') and action in ('view','create','edit','delete'))
 or (tool='projects' and action in ('create','edit'))
 or (tool='service_enquiries' and action in ('view','edit'))
 or (tool in ('engineering_ai','hr_ai','legal_ai','finance_ai') and action='use')
 or (tool='business_tasks' and action='view')
);
alter table public.business_tasks add column assigned_user_id uuid;
alter table public.business_tasks add constraint task_assignee_membership foreign key(assigned_user_id,organization_id) references public.user_roles(user_id,organization_id);
grant update(assigned_user_id) on public.business_tasks to authenticated;
create index business_tasks_assigned_idx on public.business_tasks(assigned_user_id,organization_id);
create policy "Assigned partner reads approved work only" on public.business_tasks for select to authenticated using(
 assigned_user_id=auth.uid() and status in ('approved','completed') and public.has_access(organization_id,'business_tasks','view')
);
create function public.guard_task_assignment() returns trigger language plpgsql set search_path=public as $$
begin
 if tg_op='UPDATE' then
  if new.assigned_user_id is not distinct from old.assigned_user_id then return new;end if;
  -- Assignment is part of the reviewed draft. Revocation is always possible through the access grant.
  if old.status not in ('draft','changes_requested') or new.status<>old.status then raise exception 'assignment_requires_editable_draft';end if;
 end if;
 if new.assigned_user_id is not null and not exists(
  select 1 from public.user_roles m join public.organizations o on o.id=m.organization_id
  join public.access_grants g on g.user_id=m.user_id and g.organization_id=m.organization_id
  where m.user_id=new.assigned_user_id and m.organization_id=new.organization_id and m.status='active' and o.status='active'
  and g.tool='business_tasks' and g.action='view' and g.project_id is null
 ) then raise exception 'assignee_not_authorized';end if;
 return new;
end;$$;
revoke all on function public.guard_task_assignment() from public,anon,authenticated,service_role;
create trigger business_task_assignment_guard before insert or update on public.business_tasks for each row execute function public.guard_task_assignment();

-- Default locked. No provider call, budget change or activation in this migration.
create table public.ai_release_gate (
 id boolean primary key default true check(id),
 mode text not null default 'locked' check(mode in ('locked','single_test')),
 consumed boolean not null default false,
 consumed_at timestamptz,
 check((consumed and consumed_at is not null) or (not consumed and consumed_at is null))
);
insert into public.ai_release_gate default values;
alter table public.ai_release_gate enable row level security;
revoke all on public.ai_release_gate from public,anon,authenticated,service_role;
grant select on public.ai_release_gate to authenticated,service_role;
create policy "Founder reads AI release gate" on public.ai_release_gate for select to authenticated using(public.is_platform_owner());
create function public.guard_ai_single_attempt() returns trigger language plpgsql security definer set search_path=public as $$
begin
 perform pg_advisory_xact_lock(hashtext('integra360_ai_quota'));
 if new.status<>'reserved' or new.reserved_paise is null or new.reserved_paise>370 or new.feature<>'engineering' or not exists(select 1 from public.platform_owner where user_id=new.user_id) then
  raise exception 'single_test_not_authorized';
 end if;
 if exists(select 1 from public.ai_usage) then raise exception 'single_test_already_attempted'; end if;
 if not exists(select 1 from public.ai_budget where id and monthly_paise between 1 and 370) then raise exception 'single_test_budget_required'; end if;
 update public.ai_release_gate set consumed=true,consumed_at=now() where id and mode='single_test' and not consumed;
 if not found then raise exception 'ai_release_locked';end if;
 return new;
end;$$;
revoke all on function public.guard_ai_single_attempt() from public,anon,authenticated,service_role;
create trigger ai_single_attempt_guard before insert on public.ai_usage for each row execute function public.guard_ai_single_attempt();

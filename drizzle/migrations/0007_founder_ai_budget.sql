-- Founder-only monetary reservation control. Default zero; no activation.
alter table public.ai_usage drop constraint ai_usage_feature_check;
alter table public.ai_usage add constraint ai_usage_feature_check check(feature in ('engineering','hr_basic','legal_readonly','finance'));
create table public.ai_budget (
 id boolean primary key default true check(id),
 monthly_paise integer not null default 0 check(monthly_paise between 0 and 1000000),
 model text,
 rate_ceiling_paise_per_million bigint check(rate_ceiling_paise_per_million between 1 and 1000000000),
 check(monthly_paise=0 or (model is not null and length(model) between 1 and 150 and rate_ceiling_paise_per_million is not null))
);
insert into public.ai_budget default values;
alter table public.ai_budget enable row level security;
revoke all on public.ai_budget from public,anon,authenticated;
grant select on public.ai_budget to service_role;
alter table public.ai_usage add column reserved_paise integer check(reserved_paise is null or reserved_paise>0);
alter table public.ai_usage add column rate_paise_per_million bigint;
alter table public.ai_usage add column model text;
-- Old reservation endpoint must not bypass the new budget.
revoke execute on function public.ai_reserve_server(uuid,text) from public,anon,authenticated,service_role;
create function public.ai_reserve_budget(_user_id uuid,_feature text,_model text)
returns uuid language plpgsql security definer set search_path=public as $$
declare s public.platform_settings; b public.ai_budget; reservation integer; charge integer; used bigint; used_cost bigint; result_id uuid; month_start timestamptz;
begin
 if _user_id is null or not exists(select 1 from public.platform_owner where user_id=_user_id) then raise exception 'owner_beta_only'; end if;
 if _feature is null or _feature not in ('engineering','hr_basic','legal_readonly','finance') then raise exception 'unknown_feature'; end if;
 perform pg_advisory_xact_lock(hashtext('integra360_ai_quota'));
 select * into s from public.platform_settings where id;
 if not found or not s.ai_enabled then raise exception 'ai_disabled'; end if;
 select * into b from public.ai_budget where id;
 if not found or b.monthly_paise<=0 or b.model is distinct from _model or b.rate_ceiling_paise_per_million is null then raise exception 'budget_not_configured'; end if;
 if (select count(*) from public.ai_usage where user_id=_user_id and created_at>now()-interval '1 minute')>=s.ai_requests_per_minute then raise exception 'rate_limited'; end if;
 if (select count(*) from public.ai_usage where user_id=_user_id and created_at>now()-interval '24 hours')>=s.ai_daily_requests_per_user then raise exception 'daily_quota_reached'; end if;
 month_start:=date_trunc('month',now() at time zone 'UTC') at time zone 'UTC';
 reservation:=s.ai_max_output_tokens+2500;
 charge:=greatest(1,ceil(reservation::numeric*b.rate_ceiling_paise_per_million/1000000)::integer);
 if exists(select 1 from public.ai_usage where created_at>=month_start and reserved_paise is null) then raise exception 'legacy_usage_requires_review'; end if;
 select coalesce(sum(greatest(reserved_tokens::bigint,coalesce(input_tokens,0)::bigint+coalesce(output_tokens,0)::bigint)),0),coalesce(sum(greatest(reserved_paise::numeric,ceil((coalesce(input_tokens,0)::numeric+coalesce(output_tokens,0)::numeric)*rate_paise_per_million/1000000))),0) into used,used_cost from public.ai_usage where created_at>=month_start;
 if used+reservation>s.ai_monthly_token_cap then raise exception 'monthly_cap_reached'; end if;
 if used_cost+charge>b.monthly_paise then raise exception 'monetary_cap_reached'; end if;
 insert into public.ai_usage(user_id,feature,reserved_tokens,reserved_paise,rate_paise_per_million,model) values(_user_id,_feature,reservation,charge,b.rate_ceiling_paise_per_million,b.model) returning id into result_id;
 return result_id;
end;
$$;
revoke all on function public.ai_reserve_budget(uuid,text,text) from public,anon,authenticated;
grant execute on function public.ai_reserve_budget(uuid,text,text) to service_role;
create function public.ai_budget_status(_model text)
returns jsonb language sql stable security definer set search_path=public as $$
 select jsonb_build_object('configured',b.monthly_paise>0 and b.model is not distinct from _model and b.rate_ceiling_paise_per_million is not null,'monthly_paise',b.monthly_paise,'reserved_paise',coalesce((select sum(greatest(u.reserved_paise::numeric,ceil((coalesce(u.input_tokens,0)::numeric+coalesce(u.output_tokens,0)::numeric)*u.rate_paise_per_million/1000000))) from public.ai_usage u where u.created_at>=date_trunc('month',now() at time zone 'UTC') at time zone 'UTC'),0),'legacy_usage',exists(select 1 from public.ai_usage u where u.created_at>=date_trunc('month',now() at time zone 'UTC') at time zone 'UTC' and u.reserved_paise is null)) from public.ai_budget b where b.id
$$;
revoke all on function public.ai_budget_status(text) from public,anon,authenticated;
grant execute on function public.ai_budget_status(text) to service_role;
-- Stop future requests if the provider reports more tokens than reserved.
create or replace function public.ai_complete_server(_id uuid,_user_id uuid,_ok boolean,_input_tokens integer,_output_tokens integer)
returns void language plpgsql security definer set search_path=public as $$
declare reserved integer;
begin
 perform pg_advisory_xact_lock(hashtext('integra360_ai_quota'));
 update public.ai_usage set status=case when _ok then 'ok' else 'failed' end,input_tokens=greatest(coalesce(_input_tokens,0),0),output_tokens=greatest(coalesce(_output_tokens,0),0),completed_at=now()
 where id=_id and user_id=_user_id and status='reserved' returning reserved_tokens into reserved;
 if found and greatest(coalesce(_input_tokens,0),0)::bigint+greatest(coalesce(_output_tokens,0),0)::bigint>reserved then
  update public.platform_settings set ai_enabled=false where id;
 end if;
end;
$$;

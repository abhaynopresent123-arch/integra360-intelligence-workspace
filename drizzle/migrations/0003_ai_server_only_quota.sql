-- Apply before any AI provider is enabled. Owner-only beta, no public AI calls yet.
revoke execute on function public.ai_reserve(text) from public, anon, authenticated;
revoke execute on function public.ai_complete(uuid, boolean, integer, integer) from public, anon, authenticated;

create or replace function public.ai_reserve_server(_user_id uuid, _feature text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  s public.platform_settings;
  reservation integer;
  used bigint;
  result_id uuid;
begin
  if _user_id is null or not exists(select 1 from public.platform_owner where user_id=_user_id) then
    raise exception 'owner_beta_only';
  end if;
  if _feature not in ('hr_basic','legal_readonly','finance') or _feature is null then
    raise exception 'unknown_feature';
  end if;
  perform pg_advisory_xact_lock(hashtext('integra360_ai_quota'));
  select * into s from public.platform_settings where id;
  if not found or not s.ai_enabled then raise exception 'ai_disabled'; end if;
  if (select count(*) from public.ai_usage where user_id=_user_id and created_at>now()-interval '1 minute')>=s.ai_requests_per_minute then raise exception 'rate_limited'; end if;
  if (select count(*) from public.ai_usage where user_id=_user_id and created_at>now()-interval '24 hours')>=s.ai_daily_requests_per_user then raise exception 'daily_quota_reached'; end if;
  reservation:=s.ai_max_output_tokens+2500;
  select coalesce(sum(greatest(reserved_tokens,coalesce(input_tokens,0)+coalesce(output_tokens,0))),0)
    into used from public.ai_usage where created_at>=date_trunc('month',now());
  if used+reservation>s.ai_monthly_token_cap then raise exception 'monthly_cap_reached'; end if;
  insert into public.ai_usage(user_id,feature,reserved_tokens) values (_user_id,_feature,reservation) returning id into result_id;
  return result_id;
end;
$$;
create or replace function public.ai_complete_server(_id uuid,_user_id uuid,_ok boolean,_input_tokens integer,_output_tokens integer)
returns void language plpgsql security definer set search_path=public as $$
begin
  update public.ai_usage set status=case when _ok then 'ok' else 'failed' end,
    input_tokens=greatest(coalesce(_input_tokens,0),0),output_tokens=greatest(coalesce(_output_tokens,0),0),completed_at=now()
  where id=_id and user_id=_user_id and status='reserved';
end;
$$;
revoke all on function public.ai_reserve_server(uuid,text) from public,anon,authenticated;
revoke all on function public.ai_complete_server(uuid,uuid,boolean,integer,integer) from public,anon,authenticated;
grant execute on function public.ai_reserve_server(uuid,text) to service_role;
grant execute on function public.ai_complete_server(uuid,uuid,boolean,integer,integer) to service_role;

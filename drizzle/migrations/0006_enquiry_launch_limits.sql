-- Conservative intake limits; not a substitute for CAPTCHA or IP-based abuse prevention.
create index enquiries_created_idx on public.enquiries(created_at);
create index service_enquiries_created_idx on public.service_enquiries(created_at);
create or replace function public.limit_public_enquiry()
returns trigger language plpgsql security definer set search_path=public as $$
declare recent_count bigint; contact_count bigint;
begin
 perform pg_advisory_xact_lock(hashtext('integra360_public_enquiry_limit'));
 new.created_at:=now();
 select (select count(*) from public.enquiries where created_at>=now()-interval '1 hour')+
        (select count(*) from public.service_enquiries where created_at>=now()-interval '1 hour') into recent_count;
 if recent_count>=100 then raise exception 'Intake temporarily limited'; end if;
 if tg_table_name='enquiries' then
  select count(*) into contact_count from public.enquiries where created_at>=now()-interval '1 hour' and lower(trim(email))=lower(trim(new.email));
 else
  if length(regexp_replace(new.phone,'[^0-9]','','g'))<7 then raise exception 'Invalid phone'; end if;
  select count(*) into contact_count from public.service_enquiries where created_at>=now()-interval '1 hour' and regexp_replace(phone,'[^0-9]','','g')=regexp_replace(new.phone,'[^0-9]','','g');
 end if;
 if contact_count>=3 then raise exception 'Intake temporarily limited'; end if;
 return new;
end;
$$;
create trigger enquiries_launch_limit before insert on public.enquiries for each row execute function public.limit_public_enquiry();
create trigger service_enquiries_launch_limit before insert on public.service_enquiries for each row execute function public.limit_public_enquiry();
revoke execute on function public.limit_public_enquiry() from public,anon,authenticated;

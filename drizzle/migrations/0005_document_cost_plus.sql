-- Cost plus 10% (markup on expense, not margin on selling price).
-- Costs include allocated overhead and estimated delivery/payment fees.
alter table public.service_catalogue add column cost_minor integer check(cost_minor is null or cost_minor between 1 and 90909090);
-- Existing price values are not evidence of cost; reset document draft prices.
update public.service_catalogue set price_minor=null where code<>'finance_ai';
alter table public.service_catalogue drop constraint service_catalogue_price_minor_check;
alter table public.service_catalogue add constraint service_catalogue_price_minor_check check(price_minor is null or price_minor between 1 and 100000000);
alter table public.service_catalogue add constraint document_cost_plus check(
 (code='finance_ai' and cost_minor is null and price_minor is null)
 or (code<>'finance_ai' and ((cost_minor is null and price_minor is null) or (cost_minor is not null and price_minor is not null and price_minor=(cost_minor::bigint*110+99)/100)))
);
revoke update(price_minor) on public.service_catalogue from authenticated;
grant update(cost_minor) on public.service_catalogue to authenticated;
create function public.calculate_document_price() returns trigger language plpgsql set search_path=public as $$
begin
 if new.code='finance_ai' then
  if new.cost_minor is not null then raise exception 'Finance billing unit undecided'; end if;
  new.price_minor:=null;
 elsif new.cost_minor is null then new.price_minor:=null;
 else new.price_minor:=((new.cost_minor::bigint*110+99)/100)::integer;
 end if;
 return new;
end;
$$;
create trigger document_cost_plus_price before insert or update on public.service_catalogue for each row execute function public.calculate_document_price();
revoke execute on function public.calculate_document_price() from public,anon,authenticated;

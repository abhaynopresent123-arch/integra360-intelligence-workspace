-- No checkout, signup, payment or entitlement activation in this migration.
create table public.commercial_settings (
 id boolean primary key default true check(id),
 registration_enabled boolean not null default false,
 checkout_enabled boolean not null default false,
 check(not registration_enabled and not checkout_enabled)
);
insert into public.commercial_settings default values;
alter table public.commercial_settings enable row level security;
revoke all on public.commercial_settings from public,anon,authenticated;
grant select on public.commercial_settings to service_role;

create table public.service_catalogue (
 code text primary key,
 label text not null,
 price_minor integer check(price_minor is null or price_minor between 100 and 100000000),
 currency text not null default 'INR' check(currency='INR'),
 updated_at timestamptz not null default now()
);
insert into public.service_catalogue(code,label) values
 ('hr_pdf','HR PDF export'),('hr_docx','HR Word export'),('hr_xlsx','HR Excel export'),('hr_csv','HR CSV export'),
 ('legal_pdf','Legal PDF export'),('legal_docx','Legal Word export'),('legal_xlsx','Legal Excel export'),('legal_csv','Legal CSV export'),
 ('finance_ai','Finance AI access (commercial unit to be defined)');
alter table public.service_catalogue enable row level security;
revoke all on public.service_catalogue from public,anon,authenticated;
grant select,update(price_minor) on public.service_catalogue to authenticated;
grant select on public.service_catalogue to service_role;
create policy "Only owner reads draft prices" on public.service_catalogue for select to authenticated using(public.is_platform_owner());
create policy "Only owner edits draft prices" on public.service_catalogue for update to authenticated using(public.is_platform_owner()) with check(public.is_platform_owner());

create or replace function public.touch_catalogue_price()
returns trigger language plpgsql set search_path=public as $$
begin new.updated_at:=now();return new;end;
$$;
create trigger service_catalogue_touch before update on public.service_catalogue for each row execute function public.touch_catalogue_price();
revoke execute on function public.touch_catalogue_price() from public,anon,authenticated;

-- Read only own verified identity state, not other users' phone numbers or emails.
create or replace function public.individual_verification()
returns jsonb language sql stable security definer set search_path=public as $$
 select coalesce((select jsonb_build_object(
 'email_verified',u.email_confirmed_at is not null,
 'phone_verified',u.phone_confirmed_at is not null and nullif(u.phone,'') is not null
 ) from auth.users u where u.id=auth.uid() and public.session_is_live()),
 '{"email_verified":false,"phone_verified":false}'::jsonb)
$$;
revoke execute on function public.individual_verification() from public,anon;
grant execute on function public.individual_verification() to authenticated;

-- Ledger foundation only; no client can create orders or set payment state.
create table public.commercial_orders (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete restrict,
 service_code text not null references public.service_catalogue(code),
 amount_minor integer not null check(amount_minor>0),
 currency text not null check(currency='INR'),
 status text not null default 'created' check(status in ('created','pending','paid','failed','refunded')),
 provider text,
 provider_order_id text unique,
 provider_payment_id text unique,
 created_at timestamptz not null default now(),
 paid_at timestamptz,
 check(status<>'paid' or (provider is not null and provider_order_id is not null and provider_payment_id is not null and paid_at is not null))
);
alter table public.commercial_orders enable row level security;
revoke all on public.commercial_orders from public,anon,authenticated;
grant select on public.commercial_orders to authenticated;
grant select on public.commercial_orders to service_role;
create policy "Owner and live customer can see own orders" on public.commercial_orders for select to authenticated
using(public.is_platform_owner() or (public.session_is_live() and user_id=auth.uid()));
-- Future verified webhook and order creation migration must explicitly grant write privileges.

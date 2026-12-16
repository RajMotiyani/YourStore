-- 012: DukaanBot subscription (30-day free trial, then ₹99/month).
-- A separate table so a shop owner can read their plan but never change it.
-- Only the server (service role: admin page, payment webhook) writes here.
create table if not exists shop_billing (
  shop_id uuid primary key references shops(id) on delete cascade,
  trial_ends_at timestamptz not null default now() + interval '30 days',
  paid_until timestamptz,
  note text not null default '',
  updated_at timestamptz not null default now()
);
alter table shop_billing enable row level security;
-- Newer Supabase projects don't grant table access automatically. Owners may only read.
grant select on shop_billing to authenticated;
grant select, insert, update, delete on shop_billing to service_role;
drop policy if exists "owner reads billing" on shop_billing;
create policy "owner reads billing" on shop_billing for select
  using (shop_id in (select id from shops where owner_id = auth.uid()));

-- Shops that already exist get a fresh 30-day trial from today.
insert into shop_billing (shop_id) select id from shops on conflict (shop_id) do nothing;

-- Every new shop starts its trial automatically.
create or replace function start_shop_trial() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into shop_billing (shop_id) values (new.id) on conflict (shop_id) do nothing;
  return new;
end $$;
drop trigger if exists shops_start_trial on shops;
create trigger shops_start_trial after insert on shops
  for each row execute function start_shop_trial();

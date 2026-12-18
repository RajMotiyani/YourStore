-- 015: bills, discount codes and customer reviews.

-- Bills: optional GST number and the address printed on the bill.
alter table shops add column if not exists gstin text not null default '';
alter table shops add column if not exists bill_address text not null default '';
alter table shops add column if not exists auto_bill boolean not null default true;

-- Discount codes (e.g. DIWALI10). The customer types the code in WhatsApp.
create table if not exists discount_codes (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops(id) on delete cascade,
  code text not null,
  kind text not null default 'percent' check (kind in ('percent', 'flat')),
  value numeric(10,2) not null check (value > 0),
  min_order numeric(10,2) not null default 0,
  max_uses int,
  used_count int not null default 0,
  expires_at timestamptz,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (shop_id, code)
);
alter table carts add column if not exists coupon text;
alter table orders add column if not exists discount numeric(10,2) not null default 0;
alter table orders add column if not exists discount_code text;

-- Counts a code as used when its order is paid (and gives the use back if a paid order is cancelled).
create or replace function count_discount_use(p_shop uuid, p_code text, p_delta int) returns void
language sql security definer set search_path = public as $$
  update discount_codes set used_count = greatest(0, used_count + p_delta)
  where shop_id = p_shop and code = p_code;
$$;

-- Reviews: one per order, from the tracking page or the WhatsApp star buttons.
create table if not exists reviews (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops(id) on delete cascade,
  order_id uuid not null unique references orders(id) on delete cascade,
  customer_id uuid references customers(id) on delete set null,
  rating int not null check (rating between 1 and 5),
  comment text not null default '',
  name text not null default '',
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists reviews_shop on reviews (shop_id, created_at desc);

alter table discount_codes enable row level security;
alter table reviews enable row level security;
drop policy if exists "own shop rows" on discount_codes;
create policy "own shop rows" on discount_codes for all
  using (shop_id in (select id from shops where owner_id = auth.uid()))
  with check (shop_id in (select id from shops where owner_id = auth.uid()));
drop policy if exists "own shop rows" on reviews;
create policy "own shop rows" on reviews for all
  using (shop_id in (select id from shops where owner_id = auth.uid()))
  with check (shop_id in (select id from shops where owner_id = auth.uid()));

grant select, insert, update, delete on discount_codes, reviews to authenticated, service_role;
grant execute on function count_discount_use(uuid, text, int) to service_role;

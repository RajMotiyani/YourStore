-- 011: carts saved from the shop page, so "Order on WhatsApp" sends a short code
-- like "🛒 Order JVS-48213" instead of a long list. Only the server reads/writes them.
create table if not exists cart_links (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops(id) on delete cascade,
  code text not null,
  items jsonb not null,
  total numeric not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists cart_links_shop_code on cart_links (shop_id, code);
alter table cart_links enable row level security;

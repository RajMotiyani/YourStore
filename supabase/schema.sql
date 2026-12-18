-- DukaanBot database schema. Paste this whole file into Supabase > SQL Editor and click Run.

create extension if not exists pgcrypto;

create table if not exists shops (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users(id) on delete cascade,
  name text not null default 'My Shop',
  description text not null default '',
  city text not null default '',
  languages text not null default 'Hindi, English',
  upi_id text not null default '',
  delivery_fee numeric(10,2) not null default 0,
  delivery_areas text not null default '',
  hours text not null default '',
  extra_instructions text not null default '',
  owner_whatsapp text not null default '',
  wa_phone_number_id text unique,
  wa_access_token text,
  bot_enabled boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops(id) on delete cascade,
  name text not null,
  description text not null default '',
  category text not null default '',
  price numeric(10,2) not null check (price >= 0),
  image_url text not null default '',
  in_stock boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists products_shop_idx on products(shop_id);

-- One row per WhatsApp customer of a shop. Also holds the chat state.
create table if not exists customers (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops(id) on delete cascade,
  wa_number text not null,
  name text not null default '',
  opted_in boolean not null default true,
  bot_paused boolean not null default false,
  is_test boolean not null default false,
  last_message_at timestamptz,
  last_order_at timestamptz,
  created_at timestamptz not null default now(),
  unique (shop_id, wa_number)
);

create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops(id) on delete cascade,
  customer_id uuid not null references customers(id) on delete cascade,
  role text not null check (role in ('customer','bot','owner')),
  body text not null,
  wa_message_id text unique,
  created_at timestamptz not null default now()
);
create index if not exists messages_customer_idx on messages(customer_id, created_at);

create table if not exists carts (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops(id) on delete cascade,
  customer_id uuid not null unique references customers(id) on delete cascade,
  items jsonb not null default '[]',
  delivery jsonb not null default '{}',
  reminders_sent int not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  order_number bigint generated always as identity,
  shop_id uuid not null references shops(id) on delete cascade,
  customer_id uuid not null references customers(id) on delete cascade,
  items jsonb not null,
  subtotal numeric(10,2) not null,
  delivery_fee numeric(10,2) not null default 0,
  total numeric(10,2) not null,
  delivery jsonb not null default '{}',
  status text not null default 'awaiting_payment'
    check (status in ('awaiting_payment','paid','preparing','out_for_delivery','delivered','cancelled')),
  payment_link_id text,
  payment_url text,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists orders_shop_idx on orders(shop_id, created_at desc);

-- Row Level Security: an owner can only see and change their own shop's data.
-- The server (webhooks) uses the service role key, which bypasses these rules.
alter table shops enable row level security;
alter table products enable row level security;
alter table customers enable row level security;
alter table messages enable row level security;
alter table carts enable row level security;
alter table orders enable row level security;

drop policy if exists "own shop" on shops;
create policy "own shop" on shops for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

do $$
declare t text;
begin
  foreach t in array array['products','customers','messages','carts','orders'] loop
    execute format('drop policy if exists "own shop rows" on %I', t);
    execute format(
      'create policy "own shop rows" on %I for all
         using (shop_id in (select id from shops where owner_id = auth.uid()))
         with check (shop_id in (select id from shops where owner_id = auth.uid()))', t);
  end loop;
end $$;

-- Table permissions. Newer Supabase projects don't grant these automatically.
-- Row Level Security above still limits each owner to their own rows.
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

-- Product photos: a public storage bucket; each owner uploads into a folder named after their user id
-- and a column so chat messages can carry a photo.
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

alter table messages add column if not exists image_url text;

drop policy if exists "owners upload product photos" on storage.objects;
create policy "owners upload product photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- Stock and options (colour, size...) ----------
-- stock_qty: null = unlimited (e.g. made to order).
-- variants: [{ "name": "Red", "stock": 2, "image_url": "" }, ...]; stock null = unlimited.
alter table products add column if not exists stock_qty int check (stock_qty is null or stock_qty >= 0);
alter table products add column if not exists variants jsonb not null default '[]';

-- Take stock for an order line. Returns false (and changes nothing) if not enough.
-- Locks the product row so two customers can't buy the last item at the same time.
create or replace function reserve_stock(p_product uuid, p_variant text, p_qty int)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  prod products%rowtype;
  i int;
  s int;
begin
  select * into prod from products where id = p_product for update;
  if not found then return false; end if;

  if coalesce(p_variant, '') = '' then
    if prod.stock_qty is null then return true; end if;
    if prod.stock_qty < p_qty then return false; end if;
    update products set stock_qty = stock_qty - p_qty where id = p_product;
    return true;
  end if;

  for i in 0 .. jsonb_array_length(prod.variants) - 1 loop
    if lower(prod.variants -> i ->> 'name') = lower(p_variant) then
      if prod.variants -> i ->> 'stock' is null then return true; end if;
      s := (prod.variants -> i ->> 'stock')::int;
      if s < p_qty then return false; end if;
      update products set variants = jsonb_set(variants, array[i::text, 'stock'], to_jsonb(s - p_qty))
        where id = p_product;
      return true;
    end if;
  end loop;
  return false; -- unknown option
end $$;

-- Give stock back (order cancelled, or a multi-item order could not be completed).
create or replace function release_stock(p_product uuid, p_variant text, p_qty int)
returns void language plpgsql security definer set search_path = public as $$
declare
  prod products%rowtype;
  i int;
begin
  select * into prod from products where id = p_product for update;
  if not found then return; end if;
  if coalesce(p_variant, '') = '' then
    update products set stock_qty = stock_qty + p_qty where id = p_product and stock_qty is not null;
    return;
  end if;
  for i in 0 .. jsonb_array_length(prod.variants) - 1 loop
    if lower(prod.variants -> i ->> 'name') = lower(p_variant) and prod.variants -> i ->> 'stock' is not null then
      update products set variants = jsonb_set(variants, array[i::text, 'stock'],
        to_jsonb((prod.variants -> i ->> 'stock')::int + p_qty)) where id = p_product;
      return;
    end if;
  end loop;
end $$;

-- Only the server (service role) may call these.
revoke all on function reserve_stock(uuid, text, int) from public, anon, authenticated;
revoke all on function release_stock(uuid, text, int) from public, anon, authenticated;
grant execute on function reserve_stock(uuid, text, int) to service_role;
grant execute on function release_stock(uuid, text, int) to service_role;

-- ---------- Shop types ----------
-- business_type: bakery, clothing, grocery, laundry, restaurant, other (null = not chosen yet).
-- unit: "per kg", "per piece"... shown next to the price. Options can also carry their own price.
alter table shops add column if not exists business_type text;
alter table products add column if not exists unit text not null default '';

-- ---------- Shop's own payment QR (optional) ----------
alter table shops add column if not exists upi_qr_url text;

-- ---------- Customer menu (in stock, call, Instagram, offers) ----------
alter table shops add column if not exists shop_phone text not null default '';
alter table shops add column if not exists instagram text not null default '';
alter table shops add column if not exists offers text not null default '';
alter table messages add column if not exists options text[];

-- ---------- Shop web page ----------
alter table shops add column if not exists wa_display_number text not null default '';

-- ---------- Order tracking ----------
alter table orders add column if not exists status_history jsonb not null default '[]';

-- ---------- Theme ----------
alter table shops add column if not exists theme_color text not null default '#128c7e';
alter table shops add column if not exists theme_mode text not null default 'light';

-- ---------- Welcome message ----------
alter table shops add column if not exists welcome_message text not null default '';
-- ---------- Shop-page cart codes (011) ----------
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

create table if not exists app_errors (
  id bigint generated always as identity primary key,
  shop_id uuid references shops(id) on delete cascade,
  kind text not null,
  message text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists app_errors_created on app_errors (created_at desc);
alter table app_errors enable row level security;
-- Only the server reads and writes it (no policy for owners).
grant select, insert, delete on app_errors to service_role;

alter table shop_billing add column if not exists reminded_at timestamptz;

alter table orders add column if not exists shipment jsonb;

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

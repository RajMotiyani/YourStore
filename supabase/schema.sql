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

-- Run this once in Supabase > SQL Editor to add stock quantities and colour/size options.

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

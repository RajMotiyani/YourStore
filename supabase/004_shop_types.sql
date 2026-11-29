-- Run this once in Supabase > SQL Editor to add shop types.

-- ---------- Shop types ----------
-- business_type: bakery, clothing, grocery, laundry, restaurant, other (null = not chosen yet).
-- unit: "per kg", "per piece"... shown next to the price. Options can also carry their own price.
alter table shops add column if not exists business_type text;
alter table products add column if not exists unit text not null default '';

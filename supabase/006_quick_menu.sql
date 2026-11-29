-- Run this once in Supabase > SQL Editor to add the customer menu
-- (see items in stock, call the shop, Instagram, offers).

alter table shops add column if not exists shop_phone text not null default '';
alter table shops add column if not exists instagram text not null default '';
alter table shops add column if not exists offers text not null default '';
-- Tappable choices shown under a bot message (the menu).
alter table messages add column if not exists options text[];

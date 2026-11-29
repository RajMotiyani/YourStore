-- Run this once in Supabase > SQL Editor for the shop web page (catalogue with photos and filters).

-- The WhatsApp number customers message (the number the bot runs on).
-- Used by the "Order on WhatsApp" button on the shop page.
alter table shops add column if not exists wa_display_number text not null default '';

-- Run this once in Supabase > SQL Editor for "Track my order".
-- Remembers when each order status was reached, for the tracking timeline.
alter table orders add column if not exists status_history jsonb not null default '[]';

-- Run this once in Supabase > SQL Editor if you set up the database before product photos were added.

-- Product photos: a public storage bucket (uploads happen on the server)
-- and a column so chat messages can carry a photo.
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

alter table messages add column if not exists image_url text;

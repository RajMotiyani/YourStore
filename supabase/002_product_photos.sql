-- Run this once in Supabase > SQL Editor if you set up the database before product photos were added.

-- Product photos: a public storage bucket; each owner uploads into a folder named after their user id
-- and a column so chat messages can carry a photo.
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

alter table messages add column if not exists image_url text;

drop policy if exists "owners upload product photos" on storage.objects;
create policy "owners upload product photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and (storage.foldername(name))[1] = auth.uid()::text);

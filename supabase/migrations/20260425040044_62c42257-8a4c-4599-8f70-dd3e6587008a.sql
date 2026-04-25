create or replace function public.set_updated_at()
returns trigger language plpgsql
security definer set search_path = public
as $$ begin new.updated_at = now(); return new; end; $$;

drop policy if exists "public read store assets" on storage.objects;
create policy "public read store assets" on storage.objects
  for select to anon, authenticated using (bucket_id = 'store-assets' and (storage.foldername(name))[1] is not null);
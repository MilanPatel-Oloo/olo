-- Profile photos: let each user upload to their own folder in the "avatars" bucket.
-- Run once in Supabase → SQL Editor. Safe to re-run.
--
-- Without these policies, changing the photo in Profile → Edit profile fails
-- with "new row violates row-level security policy". Signup's photo works
-- either way, because the create-account edge function uploads it with the
-- service role.
--
-- The app uploads to avatars/<user id>/<timestamp>-0.jpg. The bucket is
-- public, so anyone can still view a photo by its URL; these rules only decide
-- who may add, replace or remove files. Admins may also tidy any folder.

drop policy if exists oloo_av_read on storage.objects;
drop policy if exists oloo_av_insert on storage.objects;
drop policy if exists oloo_av_update on storage.objects;
drop policy if exists oloo_av_delete on storage.objects;

create policy oloo_av_read on storage.objects
  for select to authenticated
  using (bucket_id = 'avatars'
         and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

create policy oloo_av_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars'
              and (storage.foldername(name))[1] = auth.uid()::text);

create policy oloo_av_update on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars'
         and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

create policy oloo_av_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars'
         and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- Check: should list the four oloo_av_* policies.
select policyname, cmd from pg_policies
where schemaname = 'storage' and tablename = 'objects' and policyname like 'oloo_av_%'
order by policyname;

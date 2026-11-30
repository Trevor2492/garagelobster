-- Optional file attachment (PDF or image) on a service record, e.g. a receipt or invoice.
-- Files live in a private Storage bucket under "<user id>/<vehicle id>/..."; the
-- table keeps the object path plus the original file name and type for display.

alter table public.service_records
  add column attachment_path text,
  add column attachment_name text,
  add column attachment_type text,
  add column attachment_size integer,
  add constraint service_records_attachment_complete check (
    attachment_path is null or (attachment_name is not null and attachment_type is not null)
  );

-- Private bucket: files are only reachable through short-lived signed URLs.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'service-attachments',
  'service-attachments',
  false,
  10485760, -- 10 MB
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Each user can only touch objects inside their own top-level folder.
create policy "Owners read their service attachments" on storage.objects
  for select to authenticated
  using (bucket_id = 'service-attachments' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Owners upload their service attachments" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'service-attachments' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Owners update their service attachments" on storage.objects
  for update to authenticated
  using (bucket_id = 'service-attachments' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'service-attachments' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Owners delete their service attachments" on storage.objects
  for delete to authenticated
  using (bucket_id = 'service-attachments' and (storage.foldername(name))[1] = (select auth.uid())::text);

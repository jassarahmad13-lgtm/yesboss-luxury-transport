-- Allow customers to clean up only their own Lost & Found uploads if report creation fails.
drop policy if exists customer_lost_found_storage_delete_own on storage.objects;
create policy customer_lost_found_storage_delete_own
  on storage.objects for delete to authenticated
  using (
    bucket_id='customer-lost-found'
    and (storage.foldername(name))[1]=(select auth.uid())::text
    and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='customer' and p.is_active=true)
  );

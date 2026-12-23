-- Keep private booking photo object access aligned with booking_photos row access.
-- Only active Admin/Manager users or the driver assigned to the booking may upload/read objects.

drop policy if exists yesboss_booking_photos_upload on storage.objects;
create policy yesboss_booking_photos_upload
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'booking-photos'
  and (
    exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.is_active = true
        and lower(p.role) in ('admin', 'manager')
    )
    or exists (
      select 1
      from public.bookings b
      where b.id::text = (storage.foldername(name))[1]
        and b.assigned_driver = (select auth.uid())
    )
  )
);

drop policy if exists yesboss_booking_photos_view on storage.objects;
create policy yesboss_booking_photos_view
on storage.objects
for select
to authenticated
using (
  bucket_id = 'booking-photos'
  and (
    exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.is_active = true
        and lower(p.role) in ('admin', 'manager')
    )
    or exists (
      select 1
      from public.bookings b
      where b.id::text = (storage.foldername(name))[1]
        and b.assigned_driver = (select auth.uid())
    )
  )
);

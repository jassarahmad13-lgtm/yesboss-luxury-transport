-- Restrict private customer and booking media to active account owners/staff.
-- Inactive or demoted accounts must not retain Storage access through an old JWT.

drop policy if exists "customer_lost_found_storage_read_own_or_staff" on storage.objects;
create policy "customer_lost_found_storage_read_own_or_staff"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'customer-lost-found'
  and (
    (
      (storage.foldername(name))[1] = (select auth.uid())::text
      and exists (
        select 1
        from public.profiles p
        where p.id = (select auth.uid())
          and p.role = 'customer'
          and p.is_active = true
      )
    )
    or public.is_staff()
  )
);

drop policy if exists "yesboss_booking_photos_upload" on storage.objects;
create policy "yesboss_booking_photos_upload"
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
        and lower(p.role) in ('admin','manager')
    )
    or exists (
      select 1
      from public.bookings b
      join public.profiles p
        on p.id = b.assigned_driver
       and p.is_active = true
       and lower(p.role) = 'driver'
      where b.id::text = (storage.foldername(name))[1]
        and b.assigned_driver = (select auth.uid())
    )
  )
);

drop policy if exists "yesboss_booking_photos_view" on storage.objects;
create policy "yesboss_booking_photos_view"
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
        and lower(p.role) in ('admin','manager')
    )
    or exists (
      select 1
      from public.bookings b
      join public.profiles p
        on p.id = b.assigned_driver
       and p.is_active = true
       and lower(p.role) = 'driver'
      where b.id::text = (storage.foldername(name))[1]
        and b.assigned_driver = (select auth.uid())
    )
  )
);

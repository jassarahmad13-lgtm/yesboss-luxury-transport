create table if not exists public.driver_private_profiles (
  driver_user_id uuid primary key references public.profiles(id) on delete cascade,
  passport_last4 text check (passport_last4 is null or passport_last4 ~ '^[0-9A-Za-z]{4}$'),
  passport_expiry date,
  emirates_id_last4 text check (emirates_id_last4 is null or emirates_id_last4 ~ '^[0-9A-Za-z]{4}$'),
  emirates_id_expiry date,
  driving_license_last4 text check (driving_license_last4 is null or driving_license_last4 ~ '^[0-9A-Za-z]{4}$'),
  driving_license_expiry date,
  visa_expiry date,
  emergency_contact_name text,
  emergency_contact_phone text,
  employment_status text not null default 'active' check (employment_status in ('active','on_leave','suspended','inactive')),
  joined_on date,
  updated_at timestamptz not null default now()
);
alter table public.driver_private_profiles enable row level security;
revoke all on public.driver_private_profiles from anon, authenticated;
grant select, insert, update, delete on public.driver_private_profiles to authenticated;
create policy driver_private_profiles_admin_select on public.driver_private_profiles for select to authenticated using (public.is_yesboss_admin());
create policy driver_private_profiles_admin_insert on public.driver_private_profiles for insert to authenticated with check (public.is_yesboss_admin());
create policy driver_private_profiles_admin_update on public.driver_private_profiles for update to authenticated using (public.is_yesboss_admin()) with check (public.is_yesboss_admin());
create policy driver_private_profiles_admin_delete on public.driver_private_profiles for delete to authenticated using (public.is_yesboss_admin());

create table if not exists public.driver_live_locations (
  driver_user_id uuid primary key references public.profiles(id) on delete cascade,
  booking_id uuid not null references public.bookings(id) on delete cascade,
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  accuracy_m double precision,
  sharing_active boolean not null default true,
  recorded_at timestamptz not null default now()
);
create index if not exists driver_live_locations_booking_idx on public.driver_live_locations(booking_id);
alter table public.driver_live_locations enable row level security;
revoke all on public.driver_live_locations from anon, authenticated;
grant select, insert, update on public.driver_live_locations to authenticated;
create policy driver_live_locations_select_staff_or_self on public.driver_live_locations for select to authenticated using (public.is_staff() or driver_user_id = (select auth.uid()));
create policy driver_live_locations_insert_own_active_trip on public.driver_live_locations for insert to authenticated with check (
  driver_user_id = (select auth.uid())
  and exists (
    select 1 from public.bookings b
    where b.id = booking_id and b.assigned_driver = (select auth.uid())
      and b.status in ('accepted','arrived','guest_received')
  )
);
create policy driver_live_locations_update_own_active_trip on public.driver_live_locations for update to authenticated
using (driver_user_id = (select auth.uid()))
with check (
  driver_user_id = (select auth.uid())
  and exists (
    select 1 from public.bookings b
    where b.id = booking_id and b.assigned_driver = (select auth.uid())
      and b.status in ('accepted','arrived','guest_received')
  )
);

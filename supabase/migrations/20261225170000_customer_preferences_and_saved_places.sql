-- Customer-owned preferences and saved pickup/drop-off places.
create table if not exists public.customer_portal_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  preferred_language text not null default 'English' check (preferred_language in ('English','Arabic')),
  preferred_vehicle text not null default 'Any' check (preferred_vehicle in ('Any','Sedan','SUV','Van')),
  default_passengers integer not null default 1 check (default_passengers between 1 and 20),
  travel_notes text not null default '' check (length(travel_notes) <= 1000),
  updated_at timestamptz not null default now()
);
create table if not exists public.customer_saved_places (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  label text not null check (length(trim(label)) between 2 and 40),
  address text not null check (length(trim(address)) between 3 and 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists customer_saved_places_user_created_idx
  on public.customer_saved_places(user_id, created_at desc);
alter table public.customer_portal_preferences enable row level security;
alter table public.customer_saved_places enable row level security;
drop policy if exists customer_preferences_select_own on public.customer_portal_preferences;
create policy customer_preferences_select_own on public.customer_portal_preferences
for select to authenticated using (
 user_id = (select auth.uid()) and exists (
  select 1 from public.profiles p where p.id = (select auth.uid()) and p.role='customer' and p.is_active=true
 )
);
drop policy if exists customer_preferences_insert_own on public.customer_portal_preferences;
create policy customer_preferences_insert_own on public.customer_portal_preferences
for insert to authenticated with check (
 user_id = (select auth.uid()) and exists (
  select 1 from public.profiles p where p.id = (select auth.uid()) and p.role='customer' and p.is_active=true
 )
);
drop policy if exists customer_preferences_update_own on public.customer_portal_preferences;
create policy customer_preferences_update_own on public.customer_portal_preferences
for update to authenticated using (
 user_id = (select auth.uid()) and exists (
  select 1 from public.profiles p where p.id = (select auth.uid()) and p.role='customer' and p.is_active=true
 )
) with check (
 user_id = (select auth.uid()) and exists (
  select 1 from public.profiles p where p.id = (select auth.uid()) and p.role='customer' and p.is_active=true
 )
);
drop policy if exists customer_places_select_own on public.customer_saved_places;
create policy customer_places_select_own on public.customer_saved_places
for select to authenticated using (
 user_id = (select auth.uid()) and exists (
  select 1 from public.profiles p where p.id = (select auth.uid()) and p.role='customer' and p.is_active=true
 )
);
drop policy if exists customer_places_insert_own on public.customer_saved_places;
create policy customer_places_insert_own on public.customer_saved_places
for insert to authenticated with check (
 user_id = (select auth.uid()) and exists (
  select 1 from public.profiles p where p.id = (select auth.uid()) and p.role='customer' and p.is_active=true
 )
);
drop policy if exists customer_places_delete_own on public.customer_saved_places;
create policy customer_places_delete_own on public.customer_saved_places
for delete to authenticated using (
 user_id = (select auth.uid()) and exists (
  select 1 from public.profiles p where p.id = (select auth.uid()) and p.role='customer' and p.is_active=true
 )
);
revoke all on public.customer_portal_preferences, public.customer_saved_places from public, anon;
grant select, insert, update, delete on public.customer_portal_preferences, public.customer_saved_places to authenticated;

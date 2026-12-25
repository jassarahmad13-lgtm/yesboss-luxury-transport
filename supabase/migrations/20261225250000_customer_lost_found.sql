-- YESBOSS customer Lost & Found reports with private evidence uploads and office review.
create table if not exists public.customer_lost_found_reports (
  id uuid primary key default gen_random_uuid(),
  customer_user_id uuid not null references public.profiles(id) on delete cascade,
  customer_booking_request_id uuid references public.customer_booking_requests(id) on delete set null,
  report_type text not null check (report_type in ('lost','found')),
  item_category text not null check (item_category in ('electronics','bag_luggage','documents','clothing','jewellery','personal_item','other')),
  item_description text not null check (char_length(trim(item_description)) between 10 and 2000),
  last_seen_at timestamptz,
  location_description text not null check (char_length(trim(location_description)) between 2 and 300),
  contact_phone text not null check (char_length(trim(contact_phone)) between 5 and 40),
  photo_path text,
  status text not null default 'submitted' check (status in ('submitted','reviewing','item_located','resolved','closed')),
  office_notes text check (office_notes is null or char_length(office_notes)<=1500),
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint customer_lost_found_photo_path_user_folder check (
    photo_path is null or photo_path like customer_user_id::text || '/%'
  )
);
create index if not exists customer_lost_found_customer_created_idx
  on public.customer_lost_found_reports(customer_user_id,created_at desc);
create index if not exists customer_lost_found_status_created_idx
  on public.customer_lost_found_reports(status,created_at desc);

alter table public.customer_lost_found_reports enable row level security;
revoke all on public.customer_lost_found_reports from public,anon,authenticated;
grant select,insert,update on public.customer_lost_found_reports to authenticated;

drop policy if exists customer_lost_found_customer_select on public.customer_lost_found_reports;
create policy customer_lost_found_customer_select
  on public.customer_lost_found_reports for select to authenticated
  using (customer_user_id=(select auth.uid()));

drop policy if exists customer_lost_found_customer_insert on public.customer_lost_found_reports;
create policy customer_lost_found_customer_insert
  on public.customer_lost_found_reports for insert to authenticated
  with check (
    customer_user_id=(select auth.uid())
    and status='submitted'
    and reviewed_by is null
    and reviewed_at is null
    and office_notes is null
    and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='customer' and p.is_active=true)
    and (
      customer_booking_request_id is null
      or exists(select 1 from public.customer_booking_requests r
        where r.id=customer_booking_request_id and r.customer_user_id=(select auth.uid()))
    )
  );

drop policy if exists customer_lost_found_staff_select on public.customer_lost_found_reports;
create policy customer_lost_found_staff_select
  on public.customer_lost_found_reports for select to authenticated
  using (public.is_staff());

drop policy if exists customer_lost_found_staff_update on public.customer_lost_found_reports;
create policy customer_lost_found_staff_update
  on public.customer_lost_found_reports for update to authenticated
  using (public.is_staff())
  with check (
    public.is_staff()
    and status in ('submitted','reviewing','item_located','resolved','closed')
  );

create or replace function public.yesboss_customer_lost_found_touch()
returns trigger language plpgsql set search_path=''
as $$
begin
  new.updated_at=now();
  if new.status is distinct from old.status or new.office_notes is distinct from old.office_notes then
    new.reviewed_by=(select auth.uid());
    new.reviewed_at=now();
  end if;
  return new;
end;
$$;
drop trigger if exists customer_lost_found_touch on public.customer_lost_found_reports;
create trigger customer_lost_found_touch
before update on public.customer_lost_found_reports
for each row execute function public.yesboss_customer_lost_found_touch();
revoke all on function public.yesboss_customer_lost_found_touch() from public,anon,authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('customer-lost-found','customer-lost-found',false,5242880,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=false,file_size_limit=5242880,allowed_mime_types=array['image/jpeg','image/png','image/webp'];

drop policy if exists customer_lost_found_storage_upload_own on storage.objects;
create policy customer_lost_found_storage_upload_own
  on storage.objects for insert to authenticated
  with check (
    bucket_id='customer-lost-found'
    and (storage.foldername(name))[1]=(select auth.uid())::text
    and storage.extension(name) in ('jpg','jpeg','png','webp')
    and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='customer' and p.is_active=true)
  );

drop policy if exists customer_lost_found_storage_read_own_or_staff on storage.objects;
create policy customer_lost_found_storage_read_own_or_staff
  on storage.objects for select to authenticated
  using (
    bucket_id='customer-lost-found'
    and (
      (storage.foldername(name))[1]=(select auth.uid())::text
      or public.is_staff()
    )
  );

create or replace function public.yesboss_office_customer_lost_found_reports()
returns table(
  report_id uuid,customer_user_id uuid,customer_name text,report_type text,item_category text,
  item_description text,last_seen_at timestamptz,location_description text,contact_phone text,
  photo_path text,status text,office_notes text,created_at timestamptz,
  booking_date date,pickup_location text,dropoff_location text,booking_reference text
)
language plpgsql security definer set search_path=''
stable
as $$
begin
  if auth.uid() is null or not public.is_staff() then
    raise exception 'Only active YESBOSS staff can view Lost & Found reports.';
  end if;
  return query
  select r.id,r.customer_user_id,coalesce(p.full_name,'Customer'),r.report_type,r.item_category,
    r.item_description,r.last_seen_at,r.location_description,r.contact_phone,r.photo_path,
    r.status,r.office_notes,r.created_at,c.booking_date,c.pickup_location,c.dropoff_location,b.booking_reference
  from public.customer_lost_found_reports r
  left join public.profiles p on p.id=r.customer_user_id
  left join public.customer_booking_requests c on c.id=r.customer_booking_request_id
  left join public.bookings b on b.id=c.linked_booking_id
  order by case when r.status in ('submitted','reviewing','item_located') then 0 else 1 end,r.created_at desc
  limit 500;
end;
$$;

create or replace function public.yesboss_review_customer_lost_found(
  p_report_id uuid,p_status text,p_office_notes text default null
)
returns boolean
language plpgsql security definer set search_path=''
as $$
begin
  if auth.uid() is null or not public.is_staff() then
    raise exception 'Only active YESBOSS staff can update Lost & Found reports.';
  end if;
  if p_status not in ('reviewing','item_located','resolved','closed') then
    raise exception 'Choose a valid Lost & Found status.';
  end if;
  if p_office_notes is not null and char_length(p_office_notes)>1500 then
    raise exception 'Office notes must be 1500 characters or fewer.';
  end if;
  update public.customer_lost_found_reports
    set status=p_status,office_notes=nullif(trim(coalesce(p_office_notes,'')),'')
    where id=p_report_id and status not in ('resolved','closed');
  if not found then raise exception 'This report was not found or is already closed.'; end if;
  return true;
end;
$$;

revoke all on function public.yesboss_office_customer_lost_found_reports() from public,anon;
grant execute on function public.yesboss_office_customer_lost_found_reports() to authenticated;
revoke all on function public.yesboss_review_customer_lost_found(uuid,text,text) from public,anon;
grant execute on function public.yesboss_review_customer_lost_found(uuid,text,text) to authenticated;

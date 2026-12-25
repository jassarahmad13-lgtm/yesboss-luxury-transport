-- Run office Lost & Found actions as the caller; RLS and is_staff() enforce access.
create or replace function public.yesboss_office_customer_lost_found_reports()
returns table(
  report_id uuid,customer_user_id uuid,customer_name text,report_type text,item_category text,
  item_description text,last_seen_at timestamptz,location_description text,contact_phone text,
  photo_path text,status text,office_notes text,created_at timestamptz,
  booking_date date,pickup_location text,dropoff_location text,booking_reference text
)
language plpgsql security invoker set search_path=''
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
language plpgsql security invoker set search_path=''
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

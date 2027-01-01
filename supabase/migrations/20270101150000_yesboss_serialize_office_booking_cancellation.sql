-- Serialize office cancellation with dispatch and reassignment.
create or replace function public.yesboss_cancel_booking(p_booking_id uuid)
returns table(booking_id uuid, booking_status text)
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_booking public.bookings%rowtype;
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles p
    where p.id=auth.uid() and p.is_active is true
      and lower(p.role) in ('admin','manager')
  ) then
    raise exception 'Active Admin or Manager access required';
  end if;

  if p_booking_id is null then
    raise exception 'A booking ID is required';
  end if;

  perform pg_advisory_xact_lock(hashtext('yesboss_bulk_dispatch'));

  select * into v_booking
  from public.bookings
  where id=p_booking_id
  for update;

  if not found then
    raise exception 'Booking not found';
  end if;
  if v_booking.status in ('completed','cancelled') then
    raise exception 'Completed or cancelled bookings cannot be cancelled again';
  end if;

  update public.bookings
  set status='cancelled'
  where id=v_booking.id;

  return query select v_booking.id,'cancelled'::text;
end;
$function$;

revoke all on function public.yesboss_cancel_booking(uuid) from public,anon;
grant execute on function public.yesboss_cancel_booking(uuid) to authenticated;

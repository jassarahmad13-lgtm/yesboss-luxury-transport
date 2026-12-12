-- Record booking operations performed by both Admin and Manager office users.
-- Driver transitions remain recorded by yesboss_driver_update to avoid duplicates.
create or replace function public.yesboss_booking_activity_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_actor uuid;
  v_role text;
begin
  v_actor := (select auth.uid());
  if v_actor is null then
    return new;
  end if;

  select lower(role)
    into v_role
  from public.profiles
  where id = v_actor
    and is_active = true;

  if v_role not in ('admin', 'manager') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    insert into public.booking_events (
      booking_id, driver_id, actor_user_id, event_type, notes
    ) values (
      new.id, new.assigned_driver, v_actor,
      'booking_created', 'New booking created by office staff'
    );
    return new;
  end if;

  if old.status is distinct from new.status
     and new.status = 'cancelled' then
    insert into public.booking_events (
      booking_id, driver_id, actor_user_id, event_type, notes
    ) values (
      new.id, new.assigned_driver, v_actor,
      'booking_cancelled', 'Booking cancelled by office staff'
    );
  end if;

  if old.assigned_driver is distinct from new.assigned_driver then
    insert into public.booking_events (
      booking_id, driver_id, actor_user_id, event_type, notes
    ) values (
      new.id, new.assigned_driver, v_actor,
      case
        when old.assigned_driver is null then 'driver_assigned'
        when new.assigned_driver is null then 'driver_unassigned'
        else 'driver_reassigned'
      end,
      'Previous driver: ' || coalesce(old.assigned_driver::text, 'None') ||
      '; New driver: ' || coalesce(new.assigned_driver::text, 'None')
    );
  end if;

  if (to_jsonb(old) - array[
        'status', 'assigned_driver', 'assigned_by',
        'accepted_at', 'arrived_at', 'guest_received_at', 'completed_at'
      ]) is distinct from
     (to_jsonb(new) - array[
        'status', 'assigned_driver', 'assigned_by',
        'accepted_at', 'arrived_at', 'guest_received_at', 'completed_at'
      ]) then
    insert into public.booking_events (
      booking_id, driver_id, actor_user_id, event_type, notes
    ) values (
      new.id, new.assigned_driver, v_actor,
      'booking_edited', 'Booking details updated by office staff'
    );
  end if;

  return new;
end;
$function$;

revoke all on function public.yesboss_booking_activity_trigger() from public;
revoke all on function public.yesboss_booking_activity_trigger() from anon, authenticated;

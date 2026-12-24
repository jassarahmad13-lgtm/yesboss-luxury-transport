-- Allow new unassigned bookings to reach the push sender so active office users
-- are notified. Driver assignment updates that clear an assignment remain silent.
create or replace function public.yesboss_notify_driver_booking_push()
returns trigger
language plpgsql
security definer
set search_path = 'pg_catalog', 'public', 'vault', 'net'
as $function$
declare
  v_secret text;
  v_payload jsonb;
begin
  if tg_op = 'UPDATE'
     and old.assigned_driver is not distinct from new.assigned_driver
     and old.status is not distinct from new.status then
    return new;
  end if;

  if tg_op = 'UPDATE' and new.assigned_driver is null then
    return new;
  end if;

  select decrypted_secret into v_secret
  from vault.decrypted_secrets
  where name = 'yesboss_push_webhook_secret'
  limit 1;

  if v_secret is null then
    raise warning 'YESBOSS push webhook secret is not configured in Vault';
    return new;
  end if;

  v_payload := jsonb_build_object(
    'type', tg_op,
    'table', 'bookings',
    'schema', 'public',
    'record', jsonb_build_object(
      'id', new.id,
      'assigned_driver', new.assigned_driver,
      'status', new.status,
      'booking_reference', new.booking_reference,
      'pickup_location', new.pickup_location
    ),
    'old_record', case when tg_op = 'UPDATE' then jsonb_build_object(
      'assigned_driver', old.assigned_driver,
      'status', old.status
    ) else '{}'::jsonb end
  );

  perform net.http_post(
    url := 'https://dotrvdjesmwsmokyzszp.supabase.co/functions/v1/yesboss-send-push',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-yesboss-push-secret', v_secret
    ),
    body := v_payload,
    timeout_milliseconds := 10000
  );

  return new;
end;
$function$;

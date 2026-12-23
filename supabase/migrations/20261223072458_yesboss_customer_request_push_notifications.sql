create or replace function public.yesboss_notify_customer_request_push()
returns trigger
language plpgsql
security definer
set search_path = 'pg_catalog', 'public', 'vault', 'net'
as $function$
declare
  v_secret text;
  v_payload jsonb;
begin
  if tg_op <> 'UPDATE' then return new; end if;
  if old.status is not distinct from new.status
     and old.linked_booking_id is not distinct from new.linked_booking_id then
    return new;
  end if;
  if new.customer_user_id is null then return new; end if;

  select decrypted_secret into v_secret
  from vault.decrypted_secrets
  where name = 'yesboss_push_webhook_secret'
  limit 1;

  if v_secret is null then
    raise warning 'YESBOSS push webhook secret is not configured in Vault';
    return new;
  end if;

  v_payload := jsonb_build_object(
    'type', 'CUSTOMER_REQUEST',
    'table', 'customer_booking_requests',
    'schema', 'public',
    'record', jsonb_build_object(
      'id', new.id,
      'customer_user_id', new.customer_user_id,
      'status', new.status,
      'linked_booking_id', new.linked_booking_id,
      'booking_date', new.booking_date,
      'pickup_time', new.pickup_time,
      'pickup_location', new.pickup_location,
      'dropoff_location', new.dropoff_location
    ),
    'old_record', jsonb_build_object(
      'status', old.status,
      'linked_booking_id', old.linked_booking_id
    )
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

revoke execute on function public.yesboss_notify_customer_request_push() from public, anon, authenticated;

drop trigger if exists yesboss_customer_request_push_notification on public.customer_booking_requests;

create trigger yesboss_customer_request_push_notification
after update of status, linked_booking_id on public.customer_booking_requests
for each row
execute function public.yesboss_notify_customer_request_push();
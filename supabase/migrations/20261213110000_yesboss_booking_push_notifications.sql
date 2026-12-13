-- YESBOSS Firebase push delivery for driver booking assignments and status changes.
-- The webhook shared secret is provisioned separately in Supabase Vault; never commit it here.

create extension if not exists pg_net with schema extensions;

create or replace function public.yesboss_notify_driver_booking_push()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, vault, net
as $$
declare
  v_secret text;
  v_payload jsonb;
begin
  if tg_op = 'UPDATE'
     and old.assigned_driver is not distinct from new.assigned_driver
     and old.status is not distinct from new.status then
    return new;
  end if;

  if new.assigned_driver is null then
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
    'record', to_jsonb(new),
    'old_record', case when tg_op = 'UPDATE' then to_jsonb(old) else '{}'::jsonb end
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
$$;

revoke all on function public.yesboss_notify_driver_booking_push() from public, anon, authenticated;

drop trigger if exists yesboss_booking_push_notification on public.bookings;
create trigger yesboss_booking_push_notification
after insert or update of assigned_driver, status
on public.bookings
for each row
execute function public.yesboss_notify_driver_booking_push();

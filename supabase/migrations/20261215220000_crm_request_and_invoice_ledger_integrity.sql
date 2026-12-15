-- Prevent duplicate active customer requests for the same trip.
create unique index if not exists customer_booking_requests_active_duplicate_key
on public.customer_booking_requests (
  customer_user_id,
  booking_date,
  pickup_time,
  lower(btrim(pickup_location)),
  lower(btrim(dropoff_location)),
  vehicle_type,
  passenger_count
)
where status in ('pending','contacted','confirmed');

-- Keep paid invoice receipts idempotent in the cash ledger.
create unique index if not exists finance_transactions_invoice_payment_ref_key
on public.finance_transactions(reference_number)
where category = 'Invoice payment' and reference_number is not null;

create or replace function public.yesboss_record_invoice_payment()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.status = 'paid'
     and (tg_op = 'INSERT' or old.status is distinct from 'paid')
     and new.total_amount > 0 then
    insert into public.finance_transactions (
      transaction_date, transaction_type, category, amount, description,
      counterparty, payment_method, booking_id, reference_number, created_by
    ) values (
      coalesce((new.paid_at at time zone 'Asia/Dubai')::date, new.invoice_date),
      'income',
      'Invoice payment',
      new.total_amount,
      'Payment received for invoice ' || new.invoice_number,
      new.customer_name,
      coalesce(new.payment_method, 'Not specified'),
      new.booking_id,
      'INV:' || new.invoice_number,
      coalesce(auth.uid(), new.created_by)
    )
    on conflict (reference_number)
      where category = 'Invoice payment' and reference_number is not null
    do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists yesboss_invoice_record_payment on public.invoices;
create trigger yesboss_invoice_record_payment
after insert or update of status on public.invoices
for each row execute function public.yesboss_record_invoice_payment();

comment on function public.yesboss_record_invoice_payment()
is 'Records paid invoices exactly once in the finance ledger.';

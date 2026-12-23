-- Enforce immutable issued/paid invoices and safe status transitions.
create or replace function public.yesboss_guard_invoice_lifecycle()
returns trigger
language plpgsql
set search_path to ''
as $function$
begin
  if old.status in ('paid','void') then
    raise exception 'Paid or void invoices are locked and cannot be changed';
  end if;

  if old.status = 'sent' and
    row(new.invoice_number,new.invoice_date,new.due_date,new.customer_id,new.booking_id,
        new.customer_name,new.customer_phone,new.billing_company,new.billing_address,
        new.description,new.subtotal,new.vat_rate,new.vat_amount,new.total_amount,new.currency,
        new.created_by)
    is distinct from
    row(old.invoice_number,old.invoice_date,old.due_date,old.customer_id,old.booking_id,
        old.customer_name,old.customer_phone,old.billing_company,old.billing_address,
        old.description,old.subtotal,old.vat_rate,old.vat_amount,old.total_amount,old.currency,
        old.created_by) then
    raise exception 'Issued invoice details are immutable; create a credit note or replacement invoice';
  end if;

  if old.status = 'draft' and new.status not in ('draft','sent','paid','void') then
    raise exception 'Invalid draft invoice status transition';
  end if;
  if old.status = 'sent' and new.status not in ('sent','paid','void') then
    raise exception 'Invalid issued invoice status transition';
  end if;

  if new.status = 'paid' then
    new.paid_at := coalesce(new.paid_at, now());
  else
    new.paid_at := null;
  end if;
  new.updated_at := now();
  return new;
end;
$function$;

drop trigger if exists yesboss_invoice_lifecycle_guard on public.invoices;
create trigger yesboss_invoice_lifecycle_guard
before update on public.invoices
for each row execute function public.yesboss_guard_invoice_lifecycle();

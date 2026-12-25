-- Prevent moving one approved promo between invoices; release it only when the invoice is voided.
create or replace function public.yesboss_link_invoice_promo_application()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare v_application_id uuid;
begin
  if new.status='void' then
    update public.customer_promo_applications
      set invoice_id=null,applied_discount_amount=null
      where invoice_id=new.id;
    return new;
  end if;
  if nullif(trim(coalesce(new.discount_code,'')),'') is null then
    return new;
  end if;
  if exists (
    select 1 from public.customer_promo_applications a
    where a.invoice_id=new.id and a.code_snapshot<>upper(trim(new.discount_code))
  ) then
    raise exception 'A different promo code is already attached to this invoice. Void and reissue the invoice to change the offer.';
  end if;
  select a.id into v_application_id
  from public.customer_promo_applications a
  join public.customer_booking_requests r on r.id=a.request_id
  where r.linked_booking_id=new.booking_id
    and a.code_snapshot=upper(trim(new.discount_code))
    and a.status='approved'
    and (a.invoice_id is null or a.invoice_id=new.id)
  for update of a;
  if not found then raise exception 'Approved promo application could not be linked to this invoice.'; end if;
  update public.customer_promo_applications
    set invoice_id=new.id,applied_discount_amount=new.discount_amount
    where id=v_application_id;
  return new;
end;
$$;

drop trigger if exists invoices_link_customer_promo_application on public.invoices;
create trigger invoices_link_customer_promo_application
after insert or update of gross_subtotal,discount_code,discount_amount,subtotal,vat_rate,booking_id,status
on public.invoices
for each row execute function public.yesboss_link_invoice_promo_application();

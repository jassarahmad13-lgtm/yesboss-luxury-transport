-- Keep promo redemption linkage in an AFTER trigger so invoice foreign keys remain valid.
create or replace function public.yesboss_apply_invoice_promo_discount()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare v_application public.customer_promo_applications%rowtype; v_gross numeric(12,2); v_discount numeric(12,2);
begin
  v_gross:=round(coalesce(new.gross_subtotal,new.subtotal),2);
  if nullif(trim(coalesce(new.discount_code,'')),'') is null then
    new.gross_subtotal:=v_gross;
    new.discount_code:=null;
    new.discount_amount:=0;
    new.subtotal:=v_gross;
  else
    if new.booking_id is null then raise exception 'Link this invoice to the customer booking before applying its promo code.'; end if;
    select a.* into v_application
    from public.customer_promo_applications a
    join public.customer_booking_requests r on r.id=a.request_id
    where r.linked_booking_id=new.booking_id
      and a.code_snapshot=upper(trim(new.discount_code))
      and a.status='approved'
      and (a.invoice_id is null or a.invoice_id=new.id)
    for update of a;
    if not found then raise exception 'No unused, approved customer promo application is linked to this booking.'; end if;
    if v_gross < v_application.minimum_subtotal then raise exception 'Invoice fare is below the minimum fare for this promo code.'; end if;
    if v_application.discount_type='percentage' then v_discount:=round(v_gross*v_application.discount_value/100,2);
    else v_discount:=v_application.discount_value; end if;
    if v_application.max_discount_amount is not null then v_discount:=least(v_discount,v_application.max_discount_amount); end if;
    v_discount:=least(v_discount,v_gross);
    new.gross_subtotal:=v_gross;
    new.discount_code:=v_application.code_snapshot;
    new.discount_amount:=v_discount;
    new.subtotal:=round(v_gross-v_discount,2);
  end if;
  new.vat_amount:=round(new.subtotal*new.vat_rate/100,2);
  new.total_amount:=round(new.subtotal+new.vat_amount,2);
  return new;
end;
$$;

create or replace function public.yesboss_link_invoice_promo_application()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare v_application_id uuid;
begin
  if nullif(trim(coalesce(new.discount_code,'')),'') is null then
    update public.customer_promo_applications
      set invoice_id=null,applied_discount_amount=null
      where invoice_id=new.id;
    return new;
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
after insert or update of gross_subtotal,discount_code,discount_amount,subtotal,vat_rate,booking_id
on public.invoices
for each row execute function public.yesboss_link_invoice_promo_application();

create or replace function public.yesboss_preview_customer_promo_discount(
  p_code text,p_booking_id uuid,p_gross_subtotal numeric,p_invoice_id uuid
)
returns table(code text,discount_type text,discount_value numeric,discount_amount numeric,net_subtotal numeric)
language plpgsql
security definer
set search_path = ''
as $$
declare v_application public.customer_promo_applications%rowtype; v_discount numeric(12,2); v_gross numeric(12,2);
begin
  if auth.uid() is null or not public.is_staff() then raise exception 'Only active YESBOSS admin or manager staff can preview invoice discounts.'; end if;
  if p_booking_id is null or p_gross_subtotal is null or p_gross_subtotal < 0 then raise exception 'Choose a booking and enter a valid fare.'; end if;
  v_gross:=round(p_gross_subtotal,2);
  select a.* into v_application
  from public.customer_promo_applications a
  join public.customer_booking_requests r on r.id=a.request_id
  where r.linked_booking_id=p_booking_id and a.code_snapshot=upper(trim(coalesce(p_code,'')))
    and a.status='approved' and (a.invoice_id is null or a.invoice_id=p_invoice_id);
  if not found then raise exception 'No approved promo application for this booking was found.'; end if;
  if v_gross < v_application.minimum_subtotal then raise exception 'Fare does not meet this promo code minimum.'; end if;
  if v_application.discount_type='percentage' then v_discount:=round(v_gross*v_application.discount_value/100,2);
  else v_discount:=v_application.discount_value; end if;
  if v_application.max_discount_amount is not null then v_discount:=least(v_discount,v_application.max_discount_amount); end if;
  v_discount:=least(v_discount,v_gross);
  return query select v_application.code_snapshot,v_application.discount_type,v_application.discount_value,v_discount,round(v_gross-v_discount,2);
end;
$$;
revoke all on function public.yesboss_preview_customer_promo_discount(text,uuid,numeric) from public,anon;
revoke all on function public.yesboss_preview_customer_promo_discount(text,uuid,numeric,uuid) from public,anon;
grant execute on function public.yesboss_preview_customer_promo_discount(text,uuid,numeric,uuid) to authenticated;

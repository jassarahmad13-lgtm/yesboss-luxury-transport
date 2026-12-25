-- Link approved customer promo applications to final office-issued invoices.
alter table public.customer_promo_applications
  add column if not exists max_discount_amount numeric(12,2),
  add column if not exists minimum_subtotal numeric(12,2) not null default 0,
  add column if not exists invoice_id uuid references public.invoices(id) on delete set null,
  add column if not exists applied_discount_amount numeric(12,2);
create unique index if not exists customer_promo_applications_invoice_unique
  on public.customer_promo_applications(invoice_id) where invoice_id is not null;

alter table public.invoices
  add column if not exists gross_subtotal numeric(12,2),
  add column if not exists discount_code text,
  add column if not exists discount_amount numeric(12,2) not null default 0;
update public.invoices set gross_subtotal=subtotal where gross_subtotal is null;
alter table public.invoices
  add constraint invoices_gross_subtotal_check check (gross_subtotal is null or gross_subtotal >= 0),
  add constraint invoices_discount_amount_check check (discount_amount >= 0 and discount_amount <= coalesce(gross_subtotal,subtotal));

create or replace function public.yesboss_apply_invoice_promo_discount()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_application public.customer_promo_applications%rowtype;
  v_gross numeric(12,2);
  v_discount numeric(12,2);
begin
  v_gross := round(coalesce(new.gross_subtotal,new.subtotal),2);
  if nullif(trim(coalesce(new.discount_code,'')),'') is null then
    if tg_op='UPDATE' and new.id is not null then
      update public.customer_promo_applications
      set invoice_id=null,applied_discount_amount=null
      where invoice_id=new.id;
    end if;
    new.gross_subtotal := v_gross;
    new.discount_code := null;
    new.discount_amount := 0;
    new.subtotal := v_gross;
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
    if not found then raise exception 'No approved customer promo application is linked to this booking.'; end if;
    if v_gross < v_application.minimum_subtotal then
      raise exception 'Invoice fare is below the minimum fare for this promo code.';
    end if;
    if v_application.discount_type='percentage' then
      v_discount := round(v_gross * v_application.discount_value / 100,2);
    else
      v_discount := v_application.discount_value;
    end if;
    if v_application.max_discount_amount is not null then
      v_discount := least(v_discount,v_application.max_discount_amount);
    end if;
    v_discount := least(v_discount,v_gross);
    new.gross_subtotal := v_gross;
    new.discount_code := v_application.code_snapshot;
    new.discount_amount := v_discount;
    new.subtotal := round(v_gross-v_discount,2);
    update public.customer_promo_applications
      set invoice_id=new.id,applied_discount_amount=v_discount
      where id=v_application.id;
  end if;
  new.vat_amount := round(new.subtotal * new.vat_rate / 100,2);
  new.total_amount := round(new.subtotal + new.vat_amount,2);
  return new;
end;
$$;

drop trigger if exists invoices_apply_customer_promo_discount on public.invoices;
create trigger invoices_apply_customer_promo_discount
before insert or update of gross_subtotal,discount_code,discount_amount,subtotal,vat_rate,booking_id
on public.invoices
for each row execute function public.yesboss_apply_invoice_promo_discount();

create or replace function public.yesboss_preview_customer_promo_discount(
  p_code text,p_booking_id uuid,p_gross_subtotal numeric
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
    and a.status='approved' and a.invoice_id is null;
  if not found then raise exception 'No unused, approved promo application for this booking was found.'; end if;
  if v_gross < v_application.minimum_subtotal then raise exception 'Fare does not meet this promo code minimum.'; end if;
  if v_application.discount_type='percentage' then v_discount:=round(v_gross*v_application.discount_value/100,2);
  else v_discount:=v_application.discount_value; end if;
  if v_application.max_discount_amount is not null then v_discount:=least(v_discount,v_application.max_discount_amount); end if;
  v_discount:=least(v_discount,v_gross);
  return query select v_application.code_snapshot,v_application.discount_type,v_application.discount_value,v_discount,round(v_gross-v_discount,2);
end;
$$;

revoke all on function public.yesboss_preview_customer_promo_discount(text,uuid,numeric) from public,anon;
grant execute on function public.yesboss_preview_customer_promo_discount(text,uuid,numeric) to authenticated;

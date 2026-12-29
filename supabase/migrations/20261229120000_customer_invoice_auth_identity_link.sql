-- Bind CRM customer records to authenticated customer accounts explicitly.
-- A phone number entered during signup is not proof of ownership and must never grant invoice access.
alter table public.customers
  add column if not exists linked_user_id uuid references public.profiles(id) on delete set null;

create unique index if not exists customers_linked_user_id_unique
  on public.customers(linked_user_id)
  where linked_user_id is not null;

comment on column public.customers.linked_user_id is
  'Authenticated customer profile explicitly linked by an active YESBOSS admin/manager after identity verification. Never populate by phone-number matching.';

create or replace function public.yesboss_customer_portal_invoices()
returns table (
 id uuid, invoice_number text, invoice_date date, due_date date, customer_name text,
 billing_company text, description text, subtotal numeric, gross_subtotal numeric,
 discount_code text, discount_amount numeric, vat_rate numeric, vat_amount numeric,
 total_amount numeric, currency text, status text, payment_method text, payment_reference text,
 paid_at timestamptz, supplier_legal_name text, supplier_trn text, supplier_address text,
 supplier_phone text, supplier_email text
)
language plpgsql
security definer
set search_path = ''
as $$
declare v_customer_id uuid;
begin
 if auth.uid() is null then
   raise exception 'Sign in with a customer account to view invoices.';
 end if;

 if not exists (
   select 1 from public.profiles p
   where p.id = auth.uid() and p.role = 'customer' and p.is_active = true
 ) then
   raise exception 'An active customer account is required to view invoices.';
 end if;

 select c.id into v_customer_id
 from public.customers c
 where c.linked_user_id = auth.uid() and c.status = 'active'
 limit 1;

 if v_customer_id is null then
   return;
 end if;

 return query
 select i.id,i.invoice_number,i.invoice_date,i.due_date,i.customer_name,
   i.billing_company,i.description,i.subtotal,i.gross_subtotal,i.discount_code,
   i.discount_amount,i.vat_rate,i.vat_amount,i.total_amount,i.currency,i.status,
   i.payment_method,i.payment_reference,i.paid_at,i.supplier_legal_name,i.supplier_trn,
   i.supplier_address,i.supplier_phone,i.supplier_email
 from public.invoices i
 where i.customer_id = v_customer_id and i.status in ('sent','paid')
 order by i.invoice_date desc,i.created_at desc;
end;
$$;

create or replace function public.yesboss_link_customer_account(
  p_customer_id uuid,
  p_customer_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
 if auth.uid() is null or not exists (
   select 1 from public.profiles p
   where p.id = auth.uid() and p.is_active = true and p.role in ('admin','manager')
 ) then
   raise exception 'Only an active YESBOSS admin or manager can link a customer account.';
 end if;

 if not exists (
   select 1 from public.customers c
   where c.id = p_customer_id and c.status = 'active'
 ) then
   raise exception 'Active CRM customer record not found.';
 end if;

 if p_customer_user_id is not null and not exists (
   select 1 from public.profiles p
   where p.id = p_customer_user_id and p.role = 'customer' and p.is_active = true
 ) then
   raise exception 'The selected account is not an active customer account.';
 end if;

 update public.customers
 set linked_user_id = p_customer_user_id, updated_at = now()
 where id = p_customer_id;
end;
$$;

revoke all on function public.yesboss_customer_portal_invoices() from public, anon;
grant execute on function public.yesboss_customer_portal_invoices() to authenticated;
revoke all on function public.yesboss_link_customer_account(uuid,uuid) from public, anon;
grant execute on function public.yesboss_link_customer_account(uuid,uuid) to authenticated;

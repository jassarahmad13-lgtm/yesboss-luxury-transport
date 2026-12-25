-- Customer billing portal: expose only issued invoices for the uniquely matched verified customer account.
-- Matching uses the authenticated profile phone, never a client-supplied value.
create or replace function public.yesboss_customer_portal_invoices()
returns table (
 id uuid, invoice_number text, invoice_date date, due_date date, customer_name text,
 billing_company text, description text, subtotal numeric, vat_rate numeric, vat_amount numeric,
 total_amount numeric, currency text, status text, payment_method text, payment_reference text,
 paid_at timestamptz, supplier_legal_name text, supplier_trn text, supplier_address text,
 supplier_phone text, supplier_email text
)
language plpgsql security definer set search_path = ''
as $$
declare v_phone text; v_customer_id uuid; v_matches integer;
begin
 if auth.uid() is null then raise exception 'Sign in with a customer account to view invoices.'; end if;
 select coalesce(nullif(to_jsonb(p)->>'mobile',''),nullif(to_jsonb(p)->>'phone',''),nullif(to_jsonb(p)->>'phone_number',''))
 into v_phone from public.profiles p
 where p.id=auth.uid() and p.role='customer' and p.is_active=true;
 if v_phone is null or length(regexp_replace(v_phone,'[^0-9]','','g'))<5 then return; end if;
 select count(*),(array_agg(c.id order by c.created_at))[1] into v_matches,v_customer_id
 from public.customers c
 where c.status='active' and regexp_replace(coalesce(c.phone,''),'[^0-9]','','g')=regexp_replace(v_phone,'[^0-9]','','g');
 -- Shared phone numbers are ambiguous; fail closed and return no invoice records.
 if v_matches<>1 then return; end if;
 return query select i.id,i.invoice_number,i.invoice_date,i.due_date,i.customer_name,
 i.billing_company,i.description,i.subtotal,i.vat_rate,i.vat_amount,i.total_amount,i.currency,
 i.status,i.payment_method,i.payment_reference,i.paid_at,i.supplier_legal_name,i.supplier_trn,
 i.supplier_address,i.supplier_phone,i.supplier_email
 from public.invoices i where i.customer_id=v_customer_id and i.status in ('sent','paid')
 order by i.invoice_date desc,i.created_at desc;
end;
$$;
revoke all on function public.yesboss_customer_portal_invoices() from public,anon;
grant execute on function public.yesboss_customer_portal_invoices() to authenticated;

create or replace function public.yesboss_customer_support_contact()
returns table (legal_name text,phone text,email text,website text)
language plpgsql security definer set search_path = ''
as $$
begin
 if auth.uid() is null or not exists(
  select 1 from public.profiles p where p.id=auth.uid() and p.role='customer' and p.is_active=true
 ) then raise exception 'An active customer account is required to view support contact details.'; end if;
 return query select s.legal_name,s.phone,s.email,s.website from public.company_settings s where s.id=1;
end;
$$;
revoke all on function public.yesboss_customer_support_contact() from public,anon;
grant execute on function public.yesboss_customer_support_contact() to authenticated;

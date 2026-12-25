-- Snapshot promo limits at application time so later catalogue edits do not change an approved offer.
create or replace function public.yesboss_apply_customer_promo_code(p_request_id uuid,p_code text)
returns table (application_id uuid, code text, discount_type text, discount_value numeric, status text)
language plpgsql
security definer
set search_path = ''
as $$
declare v_user_id uuid := (select auth.uid()); v_code public.customer_promo_codes%rowtype; v_request public.customer_booking_requests%rowtype; v_application_id uuid;
begin
  if v_user_id is null or not exists (
    select 1 from public.profiles p where p.id=v_user_id and p.role='customer' and p.is_active=true
  ) then raise exception 'An active customer account is required.'; end if;
  select * into v_request from public.customer_booking_requests r
    where r.id=p_request_id and r.customer_user_id=v_user_id for update;
  if not found or v_request.status <> 'pending' then raise exception 'Only your pending ride request can receive a promo code.'; end if;
  select * into v_code from public.customer_promo_codes c
    where c.code=upper(trim(coalesce(p_code,''))) and c.active=true
      and c.starts_at <= now() and (c.expires_at is null or c.expires_at > now())
    for update;
  if not found then raise exception 'This promo code is invalid, inactive or expired.'; end if;
  if exists (select 1 from public.customer_promo_applications a where a.request_id=p_request_id) then
    raise exception 'A promo code has already been submitted for this ride request.';
  end if;
  if v_code.usage_limit is not null and (
    select count(*) from public.customer_promo_applications a
    where a.promo_code_id=v_code.id and a.status in ('pending','approved')
  ) >= v_code.usage_limit then raise exception 'This promo code has reached its usage limit.'; end if;
  if (
    select count(*) from public.customer_promo_applications a
    where a.promo_code_id=v_code.id and a.customer_user_id=v_user_id and a.status in ('pending','approved')
  ) >= v_code.per_customer_limit then raise exception 'You have already used this promo code the maximum number of times.'; end if;
  insert into public.customer_promo_applications(
    promo_code_id,request_id,customer_user_id,code_snapshot,discount_type,discount_value,max_discount_amount,minimum_subtotal
  ) values(
    v_code.id,p_request_id,v_user_id,v_code.code,v_code.discount_type,v_code.discount_value,v_code.max_discount_amount,v_code.minimum_subtotal
  ) returning id into v_application_id;
  return query select v_application_id,v_code.code,v_code.discount_type,v_code.discount_value,'pending'::text;
end;
$$;
revoke all on function public.yesboss_apply_customer_promo_code(uuid,text) from public,anon;
grant execute on function public.yesboss_apply_customer_promo_code(uuid,text) to authenticated;

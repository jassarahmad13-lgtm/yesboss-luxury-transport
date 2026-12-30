-- Serialize loyalty redemption requests per customer to prevent concurrent balance checks.
CREATE OR REPLACE FUNCTION public.yesboss_customer_request_loyalty_redemption(p_points integer)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
declare
  v_user_id uuid := (select auth.uid());
  v_settings public.customer_loyalty_settings%rowtype;
  v_balance bigint;
  v_request_id uuid;
  v_value numeric(12,2);
begin
  if v_user_id is null or not exists(
    select 1 from public.profiles p where p.id=v_user_id and p.role='customer' and p.is_active=true
  ) then raise exception 'An active customer account is required.'; end if;
  if p_points is null or p_points<=0 then raise exception 'Enter a valid number of points.'; end if;

  -- The profile row is the per-customer mutex for concurrent redemption submissions.
  perform 1 from public.profiles p where p.id=v_user_id and p.role='customer' and p.is_active=true for update;
  if not found then raise exception 'An active customer account is required.'; end if;

  select * into v_settings from public.customer_loyalty_settings where id=true;
  if not found or not v_settings.active or v_settings.redemption_aed_per_point<=0 then
    raise exception 'Rewards redemption is not currently enabled by YESBOSS.';
  end if;
  if p_points<v_settings.minimum_redemption_points then
    raise exception 'The minimum redemption is % points.',v_settings.minimum_redemption_points;
  end if;
  if exists(
    select 1 from public.customer_loyalty_redemption_requests r
    where r.customer_user_id=v_user_id and r.status='pending'
  ) then raise exception 'You already have a pending rewards redemption request.'; end if;
  select coalesce(sum(l.points_delta),0) into v_balance
    from public.customer_loyalty_ledger l where l.customer_user_id=v_user_id;
  if p_points>v_balance then raise exception 'Your available points balance is not sufficient.'; end if;
  v_value:=round(p_points*v_settings.redemption_aed_per_point,2);
  if v_value<=0 then raise exception 'The selected points do not have a redeemable value.'; end if;
  insert into public.customer_loyalty_redemption_requests(customer_user_id,points_requested,estimated_aed_value)
    values(v_user_id,p_points,v_value) returning id into v_request_id;
  return v_request_id;
end;
$function$;

REVOKE ALL ON FUNCTION public.yesboss_customer_request_loyalty_redemption(integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.yesboss_customer_request_loyalty_redemption(integer) TO authenticated;

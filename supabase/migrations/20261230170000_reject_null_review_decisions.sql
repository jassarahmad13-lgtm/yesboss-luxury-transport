-- Reject NULL decisions in privileged review RPCs.
-- PL/pgSQL treats "NULL NOT IN (...)" as NULL, which does not enter an IF branch.
CREATE OR REPLACE FUNCTION public.yesboss_review_access_request(p_request_id uuid, p_decision text, p_driver_id text DEFAULT NULL::text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
declare v_request public.office_access_requests%rowtype; v_driver_id text;
begin
  if not public.is_yesboss_admin() then raise exception 'Admin access required'; end if;
  if p_decision is null or p_decision not in ('approve','reject') then
    raise exception 'Decision must be approve or reject';
  end if;
  select * into v_request from public.office_access_requests where id=p_request_id and status='pending' for update;
  if not found then raise exception 'Pending access request not found'; end if;
  if p_decision='reject' then
    update public.office_access_requests set status='rejected',reviewed_at=now(),reviewed_by=auth.uid() where id=p_request_id;
    return jsonb_build_object('status','rejected');
  end if;
  if exists(select 1 from public.profiles where id=v_request.user_id) then
    raise exception 'User already has a YESBOSS profile; manage the existing profile directly';
  end if;
  if v_request.requested_role='driver' then
    v_driver_id:=coalesce(nullif(trim(p_driver_id),''),'DRV-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,8)));
    if exists(select 1 from public.profiles where driver_id=v_driver_id) then raise exception 'Driver ID already exists'; end if;
  else v_driver_id:=null; end if;
  insert into public.profiles(id,full_name,role,is_active,driver_id)
  values(v_request.user_id,v_request.full_name,v_request.requested_role,true,v_driver_id);
  update public.office_access_requests set status='approved',driver_id=v_driver_id,reviewed_at=now(),reviewed_by=auth.uid() where id=p_request_id;
  return jsonb_build_object('status','approved','role',v_request.requested_role,'driver_id',v_driver_id);
end;
$function$;

CREATE OR REPLACE FUNCTION public.yesboss_review_customer_booking_change_request(p_request_id uuid,p_decision text,p_review_notes text DEFAULT NULL::text)
RETURNS TABLE(request_id uuid,status text,booking_id uuid,booking_status text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
declare v_request public.customer_booking_change_requests%rowtype; v_booking public.bookings%rowtype; v_status text;
begin
  if auth.uid() is null or not public.is_staff() then raise exception 'Only active YESBOSS office staff can review change requests.'; end if;
  if p_decision is null or p_decision not in ('approved','declined') then raise exception 'Decision must be approved or declined.'; end if;
  if p_review_notes is not null and length(trim(p_review_notes))>1000 then raise exception 'Review notes must be 1000 characters or fewer.'; end if;
  select * into v_request from public.customer_booking_change_requests where id=p_request_id for update;
  if not found then raise exception 'Change request not found.'; end if;
  if v_request.status<>'pending' then
    if v_request.status=p_decision then
      select * into v_booking from public.bookings where id=v_request.booking_id;
      return query select v_request.id,v_request.status,v_request.booking_id,v_booking.status; return;
    end if;
    raise exception 'This change request has already been reviewed.';
  end if;
  select * into v_booking from public.bookings where id=v_request.booking_id for update;
  if not found then raise exception 'Operational booking not found.'; end if;
  if p_decision='approved' then
    if v_booking.status not in ('pending','assigned') or v_booking.booking_date<(now() at time zone 'Asia/Dubai')::date then
      raise exception 'This trip has progressed or its date has passed. Handle it directly in the operational booking workspace.';
    end if;
    if v_request.request_type='cancellation' then
      update public.bookings set status='cancelled' where id=v_booking.id;
    else
      if v_request.requested_booking_date<(now() at time zone 'Asia/Dubai')::date
        or (v_request.requested_booking_date=(now() at time zone 'Asia/Dubai')::date and v_request.requested_pickup_time<=(now() at time zone 'Asia/Dubai')::time) then
        raise exception 'The requested new pickup time must be in the future in Dubai.';
      end if;
      update public.bookings set booking_date=v_request.requested_booking_date,pickup_time=v_request.requested_pickup_time where id=v_booking.id;
      v_status:=v_booking.status;
    end if;
  end if;
  update public.customer_booking_change_requests set status=p_decision,reviewed_by=auth.uid(),reviewed_at=now(),
    review_notes=nullif(trim(coalesce(p_review_notes,'')),'') where id=v_request.id;
  select b.status into v_status from public.bookings b where b.id=v_booking.id;
  return query select v_request.id,p_decision,v_booking.id,v_status;
end;
$function$;

CREATE OR REPLACE FUNCTION public.yesboss_review_customer_booking_request(p_request_id uuid,p_status text)
RETURNS TABLE(request_id uuid,status text,linked_booking_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
declare req public.customer_booking_requests%rowtype;
begin
  if auth.uid() is null or not public.is_staff() then raise exception 'Only active YESBOSS office staff can review customer requests.'; end if;
  if p_status is null or p_status not in ('contacted','confirmed','declined','cancelled') then raise exception 'Invalid customer request status.'; end if;
  select * into req from public.customer_booking_requests where id=p_request_id for update;
  if not found then raise exception 'Customer request not found.'; end if;
  if req.status=p_status then return query select req.id,req.status,req.linked_booking_id; return; end if;
  if req.linked_booking_id is not null then raise exception 'This request is already linked to a booking. Manage the operational booking instead.'; end if;
  if not ((req.status='pending' and p_status in ('contacted','confirmed','declined','cancelled'))
    or (req.status='contacted' and p_status in ('confirmed','declined','cancelled'))
    or (req.status='confirmed' and p_status in ('declined','cancelled'))) then
    raise exception 'This customer request status transition is not allowed.';
  end if;
  update public.customer_booking_requests set status=p_status,reviewed_by=auth.uid(),reviewed_at=now() where id=req.id;
  return query select r.id,r.status,r.linked_booking_id from public.customer_booking_requests r where r.id=req.id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.yesboss_review_customer_loyalty_redemption(p_request_id uuid,p_status text,p_review_notes text DEFAULT NULL::text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
declare v_request public.customer_loyalty_redemption_requests%rowtype; v_balance bigint;
begin
  if auth.uid() is null or not public.is_staff() then raise exception 'Only active YESBOSS staff can review rewards requests.'; end if;
  if p_status is null or p_status not in ('approved','declined') then raise exception 'Choose approved or declined.'; end if;
  select * into v_request from public.customer_loyalty_redemption_requests where id=p_request_id and status='pending' for update;
  if not found then raise exception 'This rewards request is no longer pending.'; end if;
  if p_status='approved' then
    perform 1 from public.profiles where id=v_request.customer_user_id for update;
    select coalesce(sum(l.points_delta),0) into v_balance from public.customer_loyalty_ledger l where l.customer_user_id=v_request.customer_user_id;
    if v_balance<v_request.points_requested then raise exception 'Customer no longer has enough points for this redemption.'; end if;
    insert into public.customer_loyalty_ledger(customer_user_id,points_delta,event_type,description,redemption_request_id)
    values(v_request.customer_user_id,-v_request.points_requested,'redeemed',
      'Rewards redemption approved · estimated AED '||to_char(v_request.estimated_aed_value,'FM999999990.00'),v_request.id);
  end if;
  update public.customer_loyalty_redemption_requests set status=p_status,
    review_notes=nullif(left(trim(coalesce(p_review_notes,'')),1000),''),reviewed_by=auth.uid(),reviewed_at=now()
    where id=v_request.id;
  return true;
end;
$function$;

CREATE OR REPLACE FUNCTION public.yesboss_review_customer_promo_application(p_application_id uuid,p_status text,p_review_notes text DEFAULT NULL::text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
begin
  if auth.uid() is null or not public.is_staff() then raise exception 'Only active YESBOSS admin or manager staff can review promo applications.'; end if;
  if p_status is null or p_status not in ('approved','declined') then raise exception 'Choose approved or declined.'; end if;
  update public.customer_promo_applications set status=p_status,
    review_notes=nullif(left(trim(coalesce(p_review_notes,'')),1000),''),reviewed_by=auth.uid(),reviewed_at=now()
    where id=p_application_id and status='pending';
  if not found then raise exception 'Promo application is no longer pending.'; end if;
  return true;
end;
$function$;

REVOKE ALL ON FUNCTION public.yesboss_review_access_request(uuid,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.yesboss_review_access_request(uuid,text,text) TO authenticated;
REVOKE ALL ON FUNCTION public.yesboss_review_customer_booking_change_request(uuid,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.yesboss_review_customer_booking_change_request(uuid,text,text) TO authenticated;
REVOKE ALL ON FUNCTION public.yesboss_review_customer_booking_request(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.yesboss_review_customer_booking_request(uuid,text) TO authenticated;
REVOKE ALL ON FUNCTION public.yesboss_review_customer_loyalty_redemption(uuid,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.yesboss_review_customer_loyalty_redemption(uuid,text,text) TO authenticated;
REVOKE ALL ON FUNCTION public.yesboss_review_customer_promo_application(uuid,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.yesboss_review_customer_promo_application(uuid,text,text) TO authenticated;

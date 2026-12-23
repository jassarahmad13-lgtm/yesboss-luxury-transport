-- Extend the existing customer booking progress RPC with a fresh, opt-in location
-- belonging only to the driver assigned to the customer's own linked booking.
DROP FUNCTION IF EXISTS public.yesboss_get_my_customer_bookings();

CREATE FUNCTION public.yesboss_get_my_customer_bookings()
RETURNS TABLE(
  booking_id uuid,
  booking_reference text,
  status text,
  booking_date date,
  pickup_time time without time zone,
  pickup_location text,
  dropoff_location text,
  required_vehicle_type text,
  passenger_count integer,
  live_latitude double precision,
  live_longitude double precision,
  live_accuracy_m double precision,
  live_recorded_at timestamp with time zone
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_user_id uuid := (SELECT auth.uid());
BEGIN
  IF v_user_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = v_user_id AND p.role = 'customer' AND p.is_active = true
  ) THEN
    RAISE EXCEPTION 'An active customer account is required to view customer booking progress.';
  END IF;

  RETURN QUERY
    SELECT b.id, b.booking_reference, b.status, b.booking_date, b.pickup_time,
           b.pickup_location, b.dropoff_location, b.required_vehicle_type,
           b.passenger_count, l.latitude, l.longitude, l.accuracy_m, l.recorded_at
    FROM public.customer_booking_requests r
    JOIN public.bookings b ON b.id = r.linked_booking_id
    LEFT JOIN public.driver_live_locations l
      ON l.booking_id = b.id
     AND l.driver_user_id = b.assigned_driver
     AND l.sharing_active = true
     AND l.recorded_at >= now() - interval '15 minutes'
     AND b.status IN ('accepted','arrived','guest_received')
    WHERE r.customer_user_id = v_user_id
      AND r.linked_booking_id IS NOT NULL
    ORDER BY b.booking_date DESC, b.pickup_time DESC;
END;
$function$;

REVOKE ALL ON FUNCTION public.yesboss_get_my_customer_bookings() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.yesboss_get_my_customer_bookings() FROM anon;
GRANT EXECUTE ON FUNCTION public.yesboss_get_my_customer_bookings() TO authenticated;

-- Harden SECURITY DEFINER customer request functions against object shadowing.
alter function public.yesboss_convert_customer_request_to_booking(uuid) set search_path to '';
alter function public.yesboss_review_customer_booking_request(uuid,text) set search_path to '';
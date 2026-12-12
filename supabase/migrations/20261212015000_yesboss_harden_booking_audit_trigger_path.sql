-- Internal booking audit trigger also uses fully qualified application objects.
alter function public.yesboss_booking_activity_trigger() set search_path = '';

-- Keep the driver activation RPC's SECURITY DEFINER search path fully locked.
-- Its application tables and auth.uid() references are schema-qualified.
ALTER FUNCTION public.yesboss_set_driver_active_status(uuid, boolean)
  SET search_path = '';

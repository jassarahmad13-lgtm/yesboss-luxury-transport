-- Harden all intentionally exposed SECURITY DEFINER YESBOSS RPCs against search_path shadowing.
-- Function bodies already schema-qualify application tables and auth.uid().
alter function public.is_staff() set search_path = '';
alter function public.yesboss_approve_driver_device(uuid) set search_path = '';
alter function public.yesboss_driver_update(uuid, text) set search_path = '';
alter function public.yesboss_request_driver_device(text) set search_path = '';
alter function public.yesboss_revoke_driver_device(uuid) set search_path = '';
alter function public.yesboss_set_driver_active_status(uuid, boolean) set search_path = '';

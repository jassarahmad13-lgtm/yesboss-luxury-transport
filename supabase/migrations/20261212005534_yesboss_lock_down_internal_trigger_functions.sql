-- YESBOSS least-privilege hardening.
-- Keep is_staff callable only by authenticated sessions because RLS policies use it.
revoke all on function public.is_staff() from public, anon;
grant execute on function public.is_staff() to authenticated;

-- These functions are invoked by database triggers/event triggers, never by browser RPC.
revoke all on function public.yesboss_booking_activity_trigger() from public, anon, authenticated;
revoke all on function public.rls_auto_enable() from public, anon, authenticated;

-- Booking history is an audit trail, not a client-writable activity feed.
-- All legitimate writes are performed by the SECURITY DEFINER booking trigger
-- and driver lifecycle RPC, which set actor_user_id from auth.uid().
drop policy if exists events_insert_staff_or_assigned_driver on public.booking_events;

-- Defense in depth: prevent direct PostgREST inserts by browser/mobile users.
-- SECURITY DEFINER functions owned by the table owner retain their ability to write.
revoke insert on table public.booking_events from public, anon, authenticated;

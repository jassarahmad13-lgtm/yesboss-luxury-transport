-- Remove the duplicate booking_id index while preserving the canonical index.
-- Both indexes covered the same btree key on public.driver_live_locations(booking_id).
DROP INDEX IF EXISTS public.driver_live_locations_booking_idx;

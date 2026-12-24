import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  new URL("../supabase/migrations/20261224060000_yesboss_lock_booking_event_audit_writes.sql", import.meta.url),
  "utf8"
);
const driverUpdate = readFileSync(
  new URL("../supabase/migrations/20261212010000_yesboss_driver_booking_lifecycle.sql", import.meta.url),
  "utf8"
);
const auditTrigger = readFileSync(
  new URL("../supabase/migrations/20261212024000_yesboss_audit_trigger_null_role_guard.sql", import.meta.url),
  "utf8"
);

assert.match(migration, /drop policy if exists events_insert_staff_or_assigned_driver on public\.booking_events/i,
  "Direct authenticated booking-event insert policy must be removed.");
assert.match(migration, /revoke insert on table public\.booking_events from public, anon, authenticated/i,
  "Direct client inserts must also be blocked by table privileges.");
assert.match(driverUpdate, /create or replace function public\.yesboss_driver_update[\s\S]*?security definer[\s\S]*?insert into public\.booking_events[\s\S]*?actor_user_id[\s\S]*?v_driver/i,
  "Driver lifecycle events must continue through the guarded SECURITY DEFINER RPC with the authenticated driver as actor.");
assert.match(auditTrigger, /create or replace function public\.yesboss_booking_activity_trigger[\s\S]*?security definer[\s\S]*?set search_path = ''[\s\S]*?insert into public\.booking_events[\s\S]*?v_actor/i,
  "Office booking audit events must continue through the pinned-search_path SECURITY DEFINER trigger.");
assert.match(auditTrigger, /revoke all on function public\.yesboss_booking_activity_trigger\(\) from anon, authenticated/i,
  "The internal audit trigger function must not be directly callable by clients.");

console.log("YESBOSS booking-event audit writes are restricted to trusted database paths.");

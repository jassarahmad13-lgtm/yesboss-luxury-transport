import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  new URL("../supabase/migrations/20261231003100_harden_driver_device_identifier_length.sql", import.meta.url),
  "utf8"
);

assert.ok(migration.includes("create or replace function public.yesboss_request_driver_device(p_device_id text)"),
  "The driver-device request RPC must be preserved.");
assert.ok(migration.includes("security definer") && migration.includes("set search_path to ''"),
  "The RPC must retain SECURITY DEFINER with an empty search_path.");
assert.ok(migration.includes("v_device_id text := btrim(coalesce(p_device_id, ''))"),
  "The device identifier must be normalized before validation and use.");
assert.ok(migration.includes("length(v_device_id) < 16 or length(v_device_id) > 200"),
  "The device identifier must be constrained to 16–200 characters.");
assert.ok(migration.includes("where id = v_uid and is_active = true") &&
  migration.includes("v_role is distinct from 'driver'"),
  "Only active driver accounts may request device approval.");
assert.ok(migration.includes("for update") &&
  migration.includes("v_existing.status = 'approved' and v_existing.device_id <> v_device_id"),
  "The existing approved-device lockout and row serialization must remain intact.");
assert.ok(migration.includes("set is_active = false, updated_at = now()") &&
  migration.includes("device_id = v_existing.device_id"),
  "Replacing a revoked or pending device must deactivate tokens for the previous installation.");
assert.ok(migration.includes("status = 'pending'") &&
  migration.includes("approved_at = null") &&
  migration.includes("approved_by = null"),
  "A replacement device must return to pending approval.");

console.log("YESBOSS driver-device identifier validation checks passed.");

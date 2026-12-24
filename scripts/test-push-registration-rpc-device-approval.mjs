import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  new URL("../supabase/migrations/20261224120000_yesboss_enforce_approved_driver_device_in_push_registration_rpc.sql", import.meta.url),
  "utf8"
);

assert.ok(migration.includes("create or replace function public.yesboss_register_push_device_token("),
  "The existing registration RPC must be preserved.");
assert.ok(migration.includes("security definer") && migration.includes("set search_path = ''"),
  "The registration RPC must retain its locked-down SECURITY DEFINER search path.");
assert.ok(migration.includes("where id = v_user_id and is_active = true"),
  "Only an active profile may register a push token.");
assert.ok(migration.includes("if v_role = 'driver' and not exists"),
  "Driver token registration must include an explicit approval guard.");
assert.ok(migration.includes("d.user_id = v_user_id") &&
  migration.includes("d.device_id = p_device_id") &&
  migration.includes("d.status = 'approved'"),
  "Driver registration must require the exact approved device row.");
const approvalGuard = migration.indexOf("if v_role = 'driver' and not exists");
const tokenDelete = migration.indexOf("delete from public.push_device_tokens");
const tokenInsert = migration.indexOf("insert into public.push_device_tokens");
assert.ok(approvalGuard >= 0 && approvalGuard < tokenDelete && approvalGuard < tokenInsert,
  "The approval check must run before any token cleanup or write.");
assert.ok(migration.includes("revoke all on function public.yesboss_register_push_device_token(text, text, text) from public, anon"),
  "The registration RPC must remain unavailable to anon and PUBLIC.");
assert.ok(migration.includes("grant execute on function public.yesboss_register_push_device_token(text, text, text) to authenticated"),
  "Authenticated users must retain the existing RPC access.");
assert.ok(migration.includes("on conflict (fcm_token) do update") &&
  migration.includes("user_id = excluded.user_id") &&
  migration.includes("device_id = excluded.device_id"),
  "Shared-device account switching must remain supported after the approval check.");


assert.ok(migration.includes("create or replace function public.yesboss_request_driver_device(p_device_id text)"),
  "The device replacement RPC must be updated.");
assert.ok(migration.includes("where user_id = v_uid") &&
  migration.includes("device_id = v_existing.device_id") &&
  migration.includes("set is_active = false, updated_at = now()"),
  "Replacing a revoked or pending device must deactivate tokens from the previous installation.");
assert.ok(migration.includes("create or replace function public.yesboss_revoke_driver_device(p_driver_user_id uuid)"),
  "The admin device revocation RPC must be updated.");
assert.ok(migration.includes("update public.push_device_tokens t") &&
  migration.includes("p.is_active = false or not exists") &&
  migration.includes("d.device_id = t.device_id") &&
  migration.includes("d.status = 'approved'"),
  "The migration must deactivate legacy driver tokens not backed by the currently approved device.");
assert.ok(migration.includes("where user_id = p_driver_user_id") &&
  migration.includes("and is_active = true"),
  "Revocation must deactivate every active token owned by the driver.");
assert.ok(migration.includes("create or replace function public.yesboss_set_driver_active_status(p_driver_user_id uuid, p_is_active boolean)"),
  "The driver active-status RPC must be updated.");
assert.ok(migration.includes("where user_id = p_driver_user_id") &&
  migration.includes("and is_active = true"),
  "Driver account deactivation must disable all of the driver's active push tokens.");

console.log("YESBOSS SECURITY DEFINER push registration and token lifecycle checks passed.");

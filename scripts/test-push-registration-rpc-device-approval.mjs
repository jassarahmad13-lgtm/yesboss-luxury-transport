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

console.log("YESBOSS SECURITY DEFINER push registration approval checks passed.");

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  new URL("../supabase/migrations/20261224090000_yesboss_require_approved_driver_device_for_push_tokens.sql", import.meta.url),
  "utf8"
);
const app = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const client = readFileSync(new URL("../src/push-notifications.js", import.meta.url), "utf8");

assert.match(migration, /create policy "Drivers view their own device approval"[\\s\\S]*?user_id = \\(select auth\\.uid\\(\\)\\)[\\s\\S]*?lower\\(p\\.role\\) = 'driver'/i,
  "Drivers must be able to read only their own active device approval row so the token policy can evaluate it.");
assert.match(migration, /drop policy if exists "Users manage their own push tokens"/i,
  "The permissive all-operations token policy must be replaced.");
assert.match(migration, /for select[\s\S]*?using \(user_id = \(select auth\.uid\(\)\)\)/i,
  "Users may only read their own push-token rows.");
assert.match(migration, /for insert[\s\S]*?with check \([\s\S]*?user_id = \(select auth\.uid\(\)\)/i,
  "Push-token inserts must remain owner-scoped.");
assert.match(migration, /for update[\s\S]*?using \(user_id = \(select auth\.uid\(\)\)\)[\s\S]*?with check/i,
  "Push-token updates must remain owner-scoped and validate the resulting row.");
assert.equal((migration.match(/d\.status = 'approved'/g) || []).length, 2,
  "Both inserts and updates must require an approved driver device.");
assert.equal((migration.match(/d\.device_id = public\.push_device_tokens\.device_id/g) || []).length, 2,
  "Driver approval must match the exact device ID being registered.");
assert.equal((migration.match(/p\.is_active = true/g) || []).length, 2,
  "Only active profiles may register or update push tokens.");
assert.match(migration, /for delete[\s\S]*?using \(user_id = \(select auth\.uid\(\)\)\)/i,
  "Users must still be able to remove their own tokens after device revocation.");

const driverFlow = app.slice(app.indexOf("async function loadUserProfile("), app.indexOf("\nfunction showForgotForm", app.indexOf("async function loadUserProfile(")));
assert.match(driverFlow, /yesboss_request_driver_device[\s\S]*?if \(deviceStatus !== "approved"\)[\s\S]*?return;[\s\S]*?enablePush\(\)/,
  "The normal driver login flow must continue to approve the device before push registration.");
assert.match(client, /\.upsert\([\s\S]*?onConflict: "user_id,device_id"/,
  "The approved device must continue to use the existing user/device token upsert.");

console.log("YESBOSS push-token RLS and approved-driver-device contract checks passed.");

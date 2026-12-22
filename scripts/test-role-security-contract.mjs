import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const grant = readFileSync(new URL("../supabase/migrations/20261212020000_yesboss_lock_profile_role_updates.sql", import.meta.url), "utf8");
const audit = readFileSync(new URL("../supabase/migrations/20261212024000_yesboss_audit_trigger_null_role_guard.sql", import.meta.url), "utf8");
const app = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");

assert.match(grant, /create or replace function public\.yesboss_set_profile_role\([\s\S]*?security definer[\s\S]*?set search_path = ''/, "Role grant RPC must pin an empty search_path.");
assert.match(grant, /where p\.id = \(select auth\.uid\(\)\)[\s\S]*?p\.is_active = true/, "Only the authenticated active profile may act.");
assert.match(grant, /v_actor_role is distinct from 'admin'/, "Only active Admin may grant Manager.");
assert.match(grant, /lower\(coalesce\(p_new_role, ''\)\) <> 'manager'/, "RPC must not grant arbitrary roles.");
assert.match(grant, /p_target_profile_id = \(select auth\.uid\(\)\)/, "Admin cannot change their own role.");
assert.match(grant, /and is_active = true[\s\S]*?and lower\(role\) = 'driver'/, "Only an existing active Driver can be promoted.");
assert.match(grant, /revoke all on function public\.yesboss_set_profile_role\(uuid, text\) from public/);
assert.match(grant, /revoke all on function public\.yesboss_set_profile_role\(uuid, text\) from anon/);
assert.match(grant, /grant execute on function public\.yesboss_set_profile_role\(uuid, text\) to authenticated/);
assert.match(grant, /drop policy if exists profiles_staff_update on public\.profiles/, "Direct profile role updates must not remain available via the removed staff policy.");

assert.match(audit, /if v_actor is null then return new; end if;/, "Audit trigger must fail closed without an authenticated actor.");
assert.match(audit, /v_role is null or v_role not in \('admin', 'manager'\)/, "Audit trigger must ignore missing/inactive/non-office actor profiles.");
assert.match(audit, /revoke all on function public\.yesboss_booking_activity_trigger\(\) from anon, authenticated/);

const start = app.indexOf("async function updateStaffRole(");
const end = app.indexOf("\nasync function setDriverActiveStatus(", start);
assert.ok(start >= 0 && end > start, "Manager grant UI handler must exist.");
const handler = app.slice(start, end);
assert.match(handler, /if \(!isYesbossAdmin\(\)\)/, "UI must restrict Manager grant to Admin.");
assert.match(handler, /String\(role\)\.toLowerCase\(\) !== "manager"/, "UI must not offer arbitrary role grants.");
assert.match(handler, /db\.rpc\("yesboss_set_profile_role"/, "UI must use the guarded role RPC.");

console.log("YESBOSS profile-role authorization and audit fail-closed contract checks passed.");

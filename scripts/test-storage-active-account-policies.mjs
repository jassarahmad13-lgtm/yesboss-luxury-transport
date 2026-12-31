import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  new URL("../supabase/migrations/20261231002208_harden_storage_access_for_active_accounts.sql", import.meta.url),
  "utf8"
);

assert.match(migration, /create policy "customer_lost_found_storage_read_own_or_staff"[\s\S]*?to authenticated[\s\S]*?bucket_id = 'customer-lost-found'[\s\S]*?p\.role = 'customer'[\s\S]*?p\.is_active = true[\s\S]*?or public\.is_staff\(\)/i,
  "Customer Lost & Found reads must require an active Customer owner or authorized staff.");
assert.equal((migration.match(/create policy "yesboss_booking_photos_upload"/g) || []).length, 1);
assert.equal((migration.match(/create policy "yesboss_booking_photos_view"/g) || []).length, 1);
for (const policy of ["yesboss_booking_photos_upload", "yesboss_booking_photos_view"]) {
  const start = migration.indexOf(`create policy "${policy}"`);
  assert.notEqual(start, -1, `${policy} must be recreated by the hardening migration.`);
  const section = migration.slice(start, migration.indexOf(");", start) + 2);
  assert.match(section, /p\.is_active = true/i, `${policy} must reject inactive driver profiles.`);
  assert.match(section, /lower\(p\.role\) = 'driver'/i, `${policy} must require the Driver role.`);
  assert.match(section, /b\.assigned_driver = \(select auth\.uid\(\)\)/i, `${policy} must restrict drivers to their assigned bookings.`);
  assert.match(section, /to authenticated/i, `${policy} must not be available to anonymous callers.`);
}
console.log("YESBOSS private storage active-account access checks passed.");

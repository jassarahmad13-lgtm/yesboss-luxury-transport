import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  new URL("../supabase/migrations/20261224110000_combine_driver_device_select_policy.sql", import.meta.url),
  "utf8"
);

assert.match(migration, /drop policy if exists "Admins view driver device requests"/);
assert.match(migration, /drop policy if exists "Drivers view their own device approval"/);
assert.match(migration, /create policy "Permitted users view driver device requests"/);
assert.match(migration, /for select\s+to authenticated/i);
assert.match(migration, /lower\(p\.role\) = 'admin'[\s\S]*?p\.is_active = true/,
  "Active admins must retain access to all driver device requests.");
assert.match(migration, /user_id = \(select auth\.uid\(\)\)[\s\S]*?lower\(p\.role\) = 'driver'[\s\S]*?p\.is_active = true/,
  "Active drivers must retain access only to their own device approval row.");
assert.match(migration, /\)\s+or\s+\(/i,
  "The two original visibility rules must be combined as an OR.");
console.log("YESBOSS driver-device SELECT policy equivalence checks passed.");

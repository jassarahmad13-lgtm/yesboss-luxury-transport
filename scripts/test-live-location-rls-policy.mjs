import assert from "node:assert/strict";
import fs from "node:fs";

const migration = fs.readFileSync(new URL("../supabase/migrations/20261222180000_yesboss_allow_driver_to_stop_live_location_after_trip.sql", import.meta.url), "utf8");
assert.match(migration, /drop policy if exists driver_live_locations_update_own_active_trip/i);
assert.match(migration, /for update\s+to authenticated/i);
assert.match(migration, /using \(driver_user_id = \(select auth\.uid\(\)\)\)/i);
assert.match(migration, /sharing_active = false\s+or exists/i, "Drivers must be able to stop sharing after a trip becomes inactive.");
assert.match(migration, /b\.assigned_driver = \(select auth\.uid\(\)\)/i, "Only the assigned driver may keep sharing active.");
assert.match(migration, /b\.status = any \(array\['accepted','arrived','guest_received'\]/i, "Active sharing must remain limited to active trips.");
console.log("YESBOSS live-location RLS policy checks passed.");

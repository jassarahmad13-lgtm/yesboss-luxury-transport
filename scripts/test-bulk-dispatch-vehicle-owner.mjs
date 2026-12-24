import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  new URL("../supabase/migrations/20261224100000_fix_bulk_dispatch_vehicle_owner_match.sql", import.meta.url),
  "utf8"
);
const trigger = readFileSync(
  new URL("../supabase/migrations/20261218090000_yesboss_validate_booking_vehicle_assignment.sql", import.meta.url),
  "utf8"
);

assert.match(migration, /pg_get_functiondef\('public\.yesboss_bulk_create_bookings\(jsonb,boolean\)'::regprocedure\)/,
  "Migration must patch the currently deployed bulk dispatch function definition.");
assert.match(migration, /v_occurrences <> 2/,
  "Migration must fail safely if the expected two legacy predicates are not present.");
assert.match(migration, /replace\(v_definition, v_old_predicate, v_new_predicate\)/,
  "Migration must replace only the known legacy vehicle-owner predicate.");
assert.match(migration, /v_new_predicate constant text := 'vv\.driver_id = p\.id'/,
  "Bulk dispatch must select only vehicles assigned to the selected driver.");
assert.match(trigger, /assigned_vehicle\.driver_id is distinct from new\.assigned_driver/,
  "The regression is grounded in the existing booking vehicle ownership trigger.");

console.log("YESBOSS bulk-dispatch vehicle ownership contract checks passed.");

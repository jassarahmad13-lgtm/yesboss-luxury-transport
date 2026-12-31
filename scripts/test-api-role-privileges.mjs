import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  new URL("../supabase/migrations/20261231002531_revoke_unneeded_api_maintain_and_trigger_execute.sql", import.meta.url),
  "utf8"
);

assert.match(migration, /revoke maintain on all tables in schema public from public, anon, authenticated/i,
  "API roles must not receive PostgreSQL 17 MAINTAIN privileges on application tables.");
for (const fn of [
  "enforce_driver_shift_no_overlap",
  "validate_vehicle_driver_assignment",
  "yesboss_guard_invoice_lifecycle",
  "yesboss_record_invoice_payment"
]) {
  assert.match(
    migration,
    new RegExp(`revoke execute on function public\\.${fn}\\(\\) from public, anon, authenticated`, "i"),
    `${fn} is trigger-only and must not be exposed as an API callable function.`
  );
}
console.log("YESBOSS API-role MAINTAIN and trigger-function privilege checks passed.");

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  new URL("../supabase/migrations/20261224030000_yesboss_harden_driver_activation_search_path.sql", import.meta.url),
  "utf8"
);

assert.match(
  migration,
  /ALTER FUNCTION public\.yesboss_set_driver_active_status\(uuid, boolean\)\s+SET search_path = '';/i,
  "The SECURITY DEFINER driver activation RPC must use an empty search_path."
);

console.log("YESBOSS SECURITY DEFINER search_path migration check passed.");

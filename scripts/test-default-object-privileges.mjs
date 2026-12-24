import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  new URL("../supabase/migrations/20261224070000_yesboss_revoke_public_default_object_privileges.sql", import.meta.url),
  "utf8"
);

assert.match(migration, /revoke truncate, references, trigger on all tables in schema public\s+from public, anon, authenticated/i,
  "Existing public tables must not grant TRUNCATE, REFERENCES or TRIGGER to API roles.");
for (const owner of ["supabase_admin", "postgres"]) {
  assert.match(migration, new RegExp("alter default privileges for role " + owner + "[\\s\\S]*?revoke all on tables from public, anon, authenticated", "i"),
    owner + " must not grant default table privileges to API roles.");
  assert.match(migration, new RegExp("alter default privileges for role " + owner + "[\\s\\S]*?revoke all on sequences from public, anon, authenticated", "i"),
    owner + " must not grant default sequence privileges to API roles.");
  assert.match(migration, new RegExp("alter default privileges for role " + owner + "[\\s\\S]*?revoke execute on functions from public, anon, authenticated", "i"),
    owner + " must not grant default function execution to API roles.");
}
console.log("YESBOSS public object privilege and default privilege hardening checks passed.");

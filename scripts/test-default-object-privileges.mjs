import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  new URL("../supabase/migrations/20261224070000_yesboss_revoke_public_default_object_privileges.sql", import.meta.url),
  "utf8"
);

assert.match(migration, /revoke truncate, references, trigger on all tables in schema public\s+from public, anon, authenticated/i,
  "Existing public tables must not grant TRUNCATE, REFERENCES or TRIGGER to API roles.");
assert.match(migration, /alter default privileges for role postgres[\s\S]*?revoke all on tables from public, anon, authenticated/i,
  "Future tables created by the migration owner must not grant default privileges to API roles.");
assert.match(migration, /alter default privileges for role postgres[\s\S]*?revoke all on sequences from public, anon, authenticated/i,
  "Future sequences created by the migration owner must not grant default privileges to API roles.");
assert.match(migration, /alter default privileges for role postgres[\s\S]*?revoke execute on functions from public, anon, authenticated/i,
  "Future functions created by the migration owner must not grant default execution to API roles.");
assert.doesNotMatch(migration, /alter default privileges for role supabase_admin/i,
  "Do not attempt to alter default privileges for a role the migration executor does not own or belong to.");
console.log("YESBOSS public object privilege and default privilege hardening checks passed.");

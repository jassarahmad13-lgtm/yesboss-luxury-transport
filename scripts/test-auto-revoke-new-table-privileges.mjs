import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  new URL("../supabase/migrations/20261231002657_auto_revoke_unsafe_new_table_api_privileges.sql", import.meta.url),
  "utf8"
);

assert.match(migration, /create or replace function public\.rls_auto_enable\(\)/i);
assert.match(migration, /security definer[\s\S]*?set search_path = 'pg_catalog'/i,
  "The DDL event trigger must retain its pinned search_path.");
assert.match(migration, /alter table if exists %I\.%I enable row level security/i,
  "New public tables must automatically have RLS enabled.");
assert.match(migration, /revoke maintain, truncate, references, trigger on table %I\.%I from public, anon, authenticated/i,
  "New public tables must not retain elevated API-role privileges.");
console.log("YESBOSS future-table RLS and API privilege hardening checks passed.");

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  new URL("../supabase/migrations/20261215210000_fix_bulk_duplicate_whitespace_regex.sql", import.meta.url),
  "utf8"
);

// E-string escaping must turn four source backslashes into two in the
// pg_get_functiondef text, then replace them with one source backslash.
// PostgreSQL's regex engine must therefore receive \\s+ as the pattern.
const doubleEscaped = "v_double_escaped text := E'" + "\\\\".repeat(1) + "s+';";
const singleEscaped = "v_single_escaped text := E'" + "\\\\".slice(0, 2) + "s+';";
assert.ok(migration.includes(doubleEscaped), "Migration must detect the previously double-escaped pattern.");
assert.ok(migration.includes(singleEscaped), "Migration must replace it with a single regex whitespace escape.");
assert.match(migration, /position\(v_double_escaped in v_def\) > 0[\s\S]*?replace\(v_def, v_double_escaped, v_single_escaped\)/,
  "Migration must rewrite the function definition only when the bad pattern is present.");
assert.match(migration, /elsif position\(v_single_escaped in v_def\) > 0 then[\s\S]*?return;/,
  "Migration must be idempotent when the live function is already corrected.");
assert.match(migration, /raise exception 'Bulk booking duplicate fingerprint regex did not match/,
  "Unexpected function definitions must fail closed rather than be overwritten.");

const normalize = value => value.trim().replace(/\\s+/g, " ").toLowerCase();
assert.equal(normalize("  JASAR   AHMAD "), normalize("jasar ahmad"));
assert.equal(normalize("Dubai   Airport"), normalize("dubai airport"));

console.log("YESBOSS bulk duplicate whitespace migration regression checks passed.");

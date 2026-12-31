import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  new URL("../supabase/migrations/20261231003200_prevent_duplicate_account_deletion_requests.sql", import.meta.url),
  "utf8"
);

assert.ok(migration.includes("create unique index if not exists customer_account_deletion_one_open_request_per_user"),
  "A partial unique index must enforce one open deletion request per customer.");
assert.ok(migration.includes("where user_id is not null and status in ('pending', 'under_review', 'approved')"),
  "Only open deletion states should be covered by the uniqueness invariant.");
assert.ok(migration.includes("perform 1") && migration.includes("for update"),
  "The customer profile row must serialize concurrent deletion submissions.");
assert.ok(migration.includes("p.role = 'customer'") && migration.includes("p.is_active = true"),
  "Only active Customer profiles may request deletion.");
assert.ok(migration.includes("set search_path to ''") && migration.includes("security definer"),
  "The RPC must retain its hardened execution context.");
assert.ok(migration.includes("A deletion request is already open for this account."),
  "The RPC must retain a clear duplicate-request guard.");

console.log("YESBOSS account-deletion concurrency checks passed.");

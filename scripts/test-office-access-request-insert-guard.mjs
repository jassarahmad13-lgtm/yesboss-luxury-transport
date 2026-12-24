import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(new URL("../supabase/migrations/20261224130000_yesboss_guard_office_access_request_insert.sql", import.meta.url), "utf8");
const schema = readFileSync(new URL("../supabase/migrations/20261212005523_yesboss_admin_manager_permissions.sql", import.meta.url), "utf8");

assert.match(migration, /drop policy if exists users_submit_own_access_request/i);
assert.match(migration, /create policy users_submit_own_access_request[\s\S]*?for insert[\s\S]*?to authenticated/i);
assert.match(migration, /user_id = \(select auth\.uid\(\)\)/i);
assert.match(migration, /status = 'pending'/i);
assert.match(migration, /driver_id is null/i);
assert.match(migration, /reviewed_at is null/i);
assert.match(migration, /reviewed_by is null/i);
assert.match(migration, /length\(trim\(full_name\)\) between 2 and 100/i);
assert.match(schema, /users_submit_own_access_request/i);
console.log("YESBOSS office access request insert-state authorization checks passed.");

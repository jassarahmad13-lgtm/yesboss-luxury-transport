import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(new URL("../supabase/migrations/20261224140000_yesboss_preserve_existing_profile_on_access_approval.sql", import.meta.url), "utf8");

assert.match(migration, /create or replace function public\.yesboss_review_access_request/i);
assert.match(migration, /if not public\.is_yesboss_admin\(\) then/i);
assert.match(migration, /where id = p_request_id and status = 'pending'[\s\S]*?for update/i);
assert.match(migration, /if exists \([\s\S]*?from public\.profiles[\s\S]*?where id = v_request\.user_id[\s\S]*?\) then[\s\S]*?raise exception 'User already has a YESBOSS profile/i);
assert.match(migration, /insert into public\.profiles\(id, full_name, role, is_active, driver_id\)/i);
assert.doesNotMatch(migration, /on conflict\s*\(id\)\s*do update/i);
assert.match(migration, /set status = 'approved',[\s\S]*?reviewed_by = auth\.uid\(\)/i);
console.log("YESBOSS access approval existing-profile protection checks passed.");

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const migration = await readFile(
  new URL('../supabase/migrations/20261231004000_prevent_unverified_phone_customer_linking.sql', import.meta.url),
  'utf8'
);

assert.match(migration, /yesboss_convert_customer_request_to_booking\(p_request_id uuid\)/i);
assert.match(migration, /auth\.uid\(\) is null or not public\.is_staff\(\)/i);
assert.match(migration, /where c\.status = 'active'\s+and c\.linked_user_id = req\.customer_user_id/i);
assert.match(migration, /for update/i);
assert.match(migration, /req\.linked_booking_id is not null/i);
assert.match(migration, /req\.status in \('declined', 'cancelled'\)/i);
assert.doesNotMatch(migration, /regexp_replace\s*\(\s*coalesce\s*\(\s*c\.phone/i);
assert.doesNotMatch(migration, /regexp_replace\s*\(\s*coalesce\s*\(\s*req\.customer_phone/i);
assert.match(migration, /set search_path to ''/i);

console.log('Customer request conversion requires an explicit CRM account link; unverified phone matching is blocked.');

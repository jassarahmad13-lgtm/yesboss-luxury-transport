import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(new URL("../supabase/migrations/20261224120000_yesboss_guard_customer_request_insert_state.sql", import.meta.url), "utf8");
const customer = readFileSync(new URL("../public/customer.js", import.meta.url), "utf8");
const conversion = readFileSync(new URL("../supabase/migrations/20261213100000_customer_request_booking_conversion.sql", import.meta.url), "utf8");

assert.match(migration, /drop policy if exists customer_requests_create_own/i);
assert.match(migration, /create policy customer_requests_create_own[\\s\\S]*?for insert[\\s\\S]*?to authenticated/i);
assert.match(migration, /customer_user_id = \\(select auth\\.uid\\(\\)\\)/i);
assert.match(migration, /p\\.role = 'customer'[\\s\\S]*?p\\.is_active = true/i);
assert.match(migration, /status = 'pending'/i);
assert.match(migration, /reviewed_by is null/i);
assert.match(migration, /reviewed_at is null/i);
assert.match(migration, /linked_booking_id is null/i);
assert.match(customer, /customer_user_id:\\s*currentUser\\.id/);
const submitStart = customer.indexOf("async function submitCustomerRideRequest");
const submitEnd = customer.indexOf("function yesbossCustomerTripProgress", submitStart);
assert.notEqual(submitStart, -1, "Customer request submit function must exist.");
assert.notEqual(submitEnd, -1, "Customer progress function must exist after submit function.");
assert.doesNotMatch(customer.slice(submitStart, submitEnd), /reviewed_by:|reviewed_at:|linked_booking_id:|status:/);
assert.match(conversion, /set status = 'confirmed',[\\s\\S]*?reviewed_by = auth\\.uid\\(\\),[\\s\\S]*?reviewed_at = now\\(\\),[\\s\\S]*?linked_booking_id = new_id/i);
console.log("YESBOSS customer request insert-state authorization checks passed.");

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sql = readFileSync(new URL("../supabase/migrations/20261214120000_prevent_duplicate_whatsapp_imports.sql", import.meta.url), "utf8");
const dispatchGapSql = readFileSync(new URL("../supabase/migrations/20261215190000_align_bulk_dispatch_gap.sql", import.meta.url), "utf8");
assert.match(sql, /pg_advisory_xact_lock\(hashtext\('yesboss_bulk_dispatch'\)\)/, "Imports must be serialized to prevent concurrent duplicate races.");
assert.match(sql, /b\.booking_date = v_date[\s\S]*b\.pickup_time = v_time/, "Server must compare exact booking date and pickup time.");
assert.match(sql, /regexp_replace\(btrim\(coalesce\(b\.guest_name,b\.customer_name,''\)\)/, "Guest-name matching must normalize whitespace and case.");
assert.match(sql, /coalesce\(b\.status,''\) <> 'cancelled'/, "Cancelled bookings must not block a legitimate re-import.");
assert.match(sql, /'duplicate_reason','Matching guest, date, time and route already exist'/, "Duplicate results must explain why a row was skipped.");
assert.match(sql, /lower\(btrim\(b\.source_reference\)\)/, "External source references must remain idempotent.");
assert.equal((sql.match(/public\.driver_leave_requests/g) || []).length, 2, "Manual and automatic dispatch must both exclude approved leave.");
assert.equal((sql.match(/public\.driver_attendance/g) || []).length, 2, "Manual and automatic dispatch must both exclude absent/off/leave attendance.");
assert.equal((sql.match(/public\.driver_shifts/g) || []).length, 2, "Manual and automatic dispatch must both require a scheduled or confirmed shift.");
assert.match(sql, /at time zone 'Asia\/Dubai'/i, "Shift checks must interpret pickup time in Dubai local time.");
assert.equal((dispatchGapSql.match(/< 3600/g) || []).length, 4, "Bulk dispatch must use the same 60-minute gap for driver and vehicle checks.");
assert.doesNotMatch(dispatchGapSql, /5400/, "Bulk dispatch must not retain the old 90-minute gap.");
console.log("YESBOSS server-side bulk duplicate protection tests passed.");

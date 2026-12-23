import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");

function section(startMarker, endMarker) {
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker, start);
  assert.notEqual(start, -1, `Missing source section: ${startMarker}`);
  assert.ok(end > start, `Missing section boundary after: ${startMarker}`);
  return source.slice(start, end);
}

const driverAction = section("async function driverBookingAction(", "async function showBookingDetails(");
assert.match(driverAction, /db\.rpc\("yesboss_driver_update"/, "Driver state changes must use the guarded database RPC.");
assert.match(driverAction, /p_booking_id:\s*(?:bookingId|key)/, "Driver action must send the booking ID to the guarded RPC.");
assert.match(driverAction, /p_action:\s*action/);
assert.match(driverAction, /yesbossDriverActionsInProgress\.has\(key\)/, "Driver actions must reject duplicate taps while a request is pending.");
assert.match(driverAction, /finally \{/ , "Driver action lock must be released after success or failure.");

const driverCards = section("async function loadDriverBookings()", "function bookingEventLabel(");
for (const [from, action] of [
  ["booking.status === \"assigned\"", "'accepted'"],
  ["booking.status === \"assigned\"", "'rejected'"],
  ["booking.status === \"accepted\"", "'arrived'"],
  ["booking.status === \"arrived\"", "'guest_received'"],
  ["booking.status === \"guest_received\"", "'completed'"]
]) {
  assert.ok(driverCards.includes(from) && driverCards.includes(action), `Driver UI must expose ${action} only at the expected lifecycle step.`);
}

const cancel = section("async function cancelBooking(", "async function editBooking(");
assert.match(cancel, /\["admin",\s*"manager"\]/, "Only Admin/Manager may cancel from the office UI.");
assert.match(cancel, /\.not\("status",\s*"in",\s*'\("completed","cancelled"\)'\)/, "Completed and already-cancelled bookings must not be cancelled again.");

const activity = section("async function loadBookingActivity(", "/* YESBOSS booking photo evidence */");
assert.match(activity, /from\("booking_events"\)/, "Booking detail must display the event history.");
assert.match(activity, /order\("created_at",\s*\{\s*ascending:\s*true\s*\}\)/, "Booking events must be displayed chronologically.");

const bulk = section("async function importBulkBookings()", "async function createBooking(event)");
assert.match(bulk, /db\.rpc\("yesboss_bulk_create_bookings"/, "Bulk import must use the validated bulk RPC.");
assert.match(bulk, /yesbossChunkBookings\(payload,\s*100\)/, "Bulk import must respect the 100-row server limit.");
assert.match(bulk, /yesbossValidateBulkImportResults\(data,\s*batches\[index\]\.length\)/, "Every batch response must be validated.");

const bulkImport = section("async function importBulkBookings()", "async function createBooking(event)");
assert.match(bulkImport, /\["admin","manager"\]/,
  "Bulk import must allow only roles that can actually enter the office dashboard.");
assert.match(bulkImport, /currentProfile\?\.is_active !== true/,
  "Bulk import must reject inactive office profiles.");


const photoUpload = section("async function uploadBookingPhoto(", "async function loadBookingPhotoGallery(");
assert.match(photoUpload, /\["driver",\s*"admin",\s*"manager"\]/,
  "Photo upload UI roles must match Storage/RLS: assigned drivers and active Admin/Manager only.");
assert.doesNotMatch(photoUpload, /\["driver",\s*"admin",\s*"manager",\s*"staff"\]/,
  "Staff must not be offered photo upload when Storage/RLS denies staff access.");


const bookingInsertPolicy = readFileSync(new URL("../supabase/migrations/20261223090000_yesboss_booking_create_admin_manager_only.sql", import.meta.url), "utf8");
assert.match(bookingInsertPolicy, /create policy bookings_office_create/i,
  "Booking insert RLS policy must be explicitly defined for office roles.");
assert.match(bookingInsertPolicy, /p\.role in \('admin',\s*'manager'\)/i,
  "Booking creation must be restricted to Admin and Manager profiles.");
assert.doesNotMatch(bookingInsertPolicy, /is_staff\(\)/i,
  "Broad staff helper must not grant booking creation to non-office roles.");

console.log("YESBOSS booking lifecycle, dispatch, audit and booking-create authorization checks passed.");

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");

function section(startMarker, endMarker) {
  const start = app.indexOf(startMarker);
  const end = app.indexOf(endMarker, start);
  assert.ok(start >= 0 && end > start, `Could not locate ${startMarker}`);
  return app.slice(start, end);
}

const cancel = section("async function cancelBooking(bookingId)", "async function editBooking(bookingId)");
assert.match(cancel, /Only authorized office accounts can cancel bookings/);
assert.ok(cancel.includes('.not("status", "in", \'("completed","cancelled")\')'), "Completed and cancelled bookings must be excluded from cancellation.");
assert.match(cancel, /\.select\("id"\)\s*\.maybeSingle\(\)/, "Cancellation must verify that a booking row was actually updated.");
assert.match(cancel, /if \(!updated\)/, "Cancellation must not report success when no row matched.");
assert.match(cancel, /already be completed\/cancelled/, "No-op cancellation must explain why it was not applied.");

const update = section("async function updateBooking(event, bookingId, oldDriverId, oldStatus)", "function setStat(elementId, result)");
assert.match(update, /Only authorized office accounts can edit bookings/);
assert.match(update, /\.eq\("status", currentStatus\)/, "Booking edits must use the status read when the edit form opened.");
assert.match(update, /\.eq\("assigned_driver", oldDriverId\)/, "Booking edits must reject concurrent driver reassignment.");
assert.match(update, /\.is\("assigned_driver", null\)/, "Unassigned booking edits must guard the original null driver.");
assert.match(update, /\.select\("id"\)\s*\.maybeSingle\(\)/, "Booking edits must verify that a row was actually updated.");
assert.match(update, /if \(!updated\)/, "Booking edits must not show success when the booking changed concurrently.");
assert.match(update, /changed elsewhere or is no longer editable/);

console.log("YESBOSS booking lifecycle concurrency and persisted-update checks passed.");

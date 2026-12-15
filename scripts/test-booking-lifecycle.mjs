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

const update = section("async function updateBooking(event, bookingId, oldDriverId, oldStatus,", "function setStat(elementId, result)");
assert.match(update, /Only authorized office accounts can edit bookings/);
assert.match(update, /\.eq\("status", currentStatus\)/, "Booking edits must use the status read when the edit form opened.");
assert.match(update, /\.eq\("assigned_driver", oldDriverId\)/, "Booking edits must reject concurrent driver reassignment.");
assert.match(update, /\.is\("assigned_driver", null\)/, "Unassigned booking edits must guard the original null driver.");
assert.match(update, /\.eq\("assigned_vehicle_id", oldVehicleId\)/, "Booking edits must reject concurrent vehicle reassignment.");
assert.match(update, /\.is\("assigned_vehicle_id", null\)/, "Unassigned vehicle edits must guard the original null vehicle.");

assert.match(update, /\.select\("id"\)\s*\.maybeSingle\(\)/, "Booking edits must verify that a row was actually updated.");
assert.match(update, /if \(!updated\)/, "Booking edits must not show success when the booking changed concurrently.");
assert.match(update, /changed elsewhere or is no longer editable/);
assert.match(app,/function yesbossCanEditBookingStatus\(status\)/,"Booking edit permissions must be based on the current lifecycle status.");
assert.match(app,/Only pending, assigned or rejected bookings can be edited/,"In-progress and terminal bookings must not be edited through the office form.");
assert.match(app,/Editing is locked for this booking status/,"Booking details must explain when editing is locked.");

assert.match(update,/requiredVehicleType !== \(oldRequiredVehicleType \|\| "Sedan"\)/,"In-progress trips must not change vehicle class.");
assert.match(update,/bookingDate !== oldBookingDate/,"In-progress trips must not change pickup date.");
assert.match(update,/\.eq\("booking_date", oldBookingDate\)/,"Booking edits must guard the original pickup date.");
assert.match(update,/\.eq\("required_vehicle_type", oldRequiredVehicleType \|\| "Sedan"\)/,"Booking edits must guard the original vehicle class.");
assert.match(update,/required_vehicle_type: requiredVehicleType/,"Booking edits must persist the selected vehicle class.");
assert.match(app,/id="editRequiredVehicleType"/,"Booking edit form must expose the required vehicle class.");
assert.match(app,/Passengers:/,"Booking details must display passenger count.");

assert.match(app,/function yesbossVehicleComplianceForBookingDate\(vehicle, bookingDate\)/,"Manual booking assignment must validate vehicle documents on the pickup date.");
const activityStaffGuard = readFileSync(new URL("../supabase/migrations/20261216150000_include_staff_booking_activity.sql", import.meta.url), "utf8");
assert.match(activityStaffGuard,/v_role not in \('admin', 'manager', 'staff'\)/,"Staff-created and staff-edited bookings must be recorded in the booking activity log.");
const bookingGuard = readFileSync(new URL("../supabase/migrations/20261216120000_enforce_booking_vehicle_compliance.sql", import.meta.url), "utf8");
assert.match(bookingGuard,/before insert on public\.bookings/i,"Database must enforce vehicle assignment on booking creation.");
assert.match(bookingGuard,/before update of assigned_driver, assigned_vehicle_id, booking_date, required_vehicle_type on public\.bookings/i,"Database must enforce vehicle assignment when dispatch-relevant booking fields change.");
assert.match(bookingGuard,/registration_expiry < new\.booking_date/i,"Database must reject vehicles with expired registration on pickup date.");
assert.match(bookingGuard,/insurance_expiry < new\.booking_date/i,"Database must reject vehicles with expired insurance on pickup date.");
assert.match(bookingGuard,/vehicle_type is distinct from new\.required_vehicle_type/i,"Database must reject vehicle class mismatches.");

assert.match(app,/yesbossGetCompliantVehicleForDriver\(driverId, requiredVehicleType, bookingDate\)/,"New bookings must assign only a compliant vehicle for the selected class and date.");
assert.match(app,/assigned_vehicle_id: assignedVehicleId/,"Booking edits must keep assigned vehicle and driver in sync.");
assert.match(app,/if \(oldVehicleId\) updateQuery = updateQuery\.eq\("assigned_vehicle_id", oldVehicleId\)/,"Booking edits must guard against concurrent vehicle reassignment.");
assert.match(app,/passenger_count: passengerCount/,"Create and edit booking flows must persist passenger count.");
assert.match(app,/point_to_point/,"Booking edit must preserve point-to-point trip type.");
const complianceStart=app.indexOf("function yesbossVehicleComplianceForBookingDate(");
const complianceEnd=app.indexOf("\n\nasync function yesbossGetCompliantVehicleForDriver",complianceStart);
assert.ok(complianceStart>=0&&complianceEnd>complianceStart,"Vehicle compliance helper must be testable.");
const compliance=new Function(app.slice(app.indexOf("function yesbossValidCalendarDate("),complianceEnd)+"; return yesbossVehicleComplianceForBookingDate;")();
assert.deepEqual(compliance({registration_expiry:"2026-12-20",insurance_expiry:"2026-12-30"},"2026-12-20"),[]);
assert.match(compliance({registration_expiry:"2026-12-19",insurance_expiry:"2026-12-30"},"2026-12-20").join(" "),/Registration expires before/);
assert.match(compliance({registration_expiry:null,insurance_expiry:"2026-12-30"},"2026-12-20").join(" "),/Registration expiry is missing or invalid/);


console.log("YESBOSS booking lifecycle concurrency and persisted-update checks passed.");

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const appSource = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const start = appSource.indexOf("function yesbossDubaiPickupTimestamp(");
const end = appSource.indexOf("function filterDailySchedule(", start);
assert.notEqual(start, -1, "Dubai pickup timestamp helper must exist.");
assert.ok(end > start, "Dispatch health helper boundary must exist.");

const helpers = new Function(
  appSource.slice(start, end) +
  "; return { yesbossDubaiPickupTimestamp, getYesbossDispatchHealth, filterYesbossDispatchBookings };"
)();

const now = new Date("2026-12-14T10:00:00+04:00");
const bookings = [
  { id: "late", booking_date: "2026-12-14", pickup_time: "09:30", status: "assigned", assigned_driver: "d1", assigned_vehicle_id: "v1" },
  { id: "soon", booking_date: "2026-12-14", pickup_time: "10:30", status: "pending", assigned_driver: null, assigned_vehicle_id: null },
  { id: "later", booking_date: "2026-12-14", pickup_time: "12:00", status: "assigned", assigned_driver: "d2", assigned_vehicle_id: "v2" },
  { id: "done", booking_date: "2026-12-14", pickup_time: "08:00", status: "completed", assigned_driver: "d3", assigned_vehicle_id: "v3" },
  { id: "cancelled", booking_date: "2026-12-14", pickup_time: "08:00", status: "cancelled", assigned_driver: null, assigned_vehicle_id: null }
];

const health = helpers.getYesbossDispatchHealth(bookings, now);
assert.deepEqual(health, {
  total: 5, active: 3, unassigned: 1, missingVehicle: 1,
  overdue: 1, dueSoon: 1, assigned: 2
});
assert.deepEqual(helpers.filterYesbossDispatchBookings(bookings, "unassigned", now).map(x => x.id), ["soon"]);
assert.deepEqual(helpers.filterYesbossDispatchBookings(bookings, "missing-vehicle", now).map(x => x.id), ["soon"]);
assert.deepEqual(helpers.filterYesbossDispatchBookings(bookings, "at-risk", now).map(x => x.id), ["late"]);
assert.equal(helpers.yesbossDubaiPickupTimestamp({ booking_date: "2026-12-14", pickup_time: "10:00" }), now.getTime());

console.log("YESBOSS dispatch health tests passed.");

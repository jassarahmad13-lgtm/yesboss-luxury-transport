import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const start = source.indexOf("async function suggestAndAssignDriver(bookingId)");
const end = source.indexOf("async function loadDailySchedule()", start);
assert.notEqual(start, -1, "Smart dispatch function must exist.");
assert.ok(end > start, "Smart dispatch function boundary must exist.");
const dispatch = source.slice(start, end);

assert.match(dispatch, /\.eq\("id",booking\.id\)\.is\("assigned_driver",null\)/, "Assignment must use a compare-and-set guard.");
assert.match(dispatch, /\.not\("status","in",'\("completed","cancelled"\)'\)/, "Closed bookings must never be assigned.");
assert.match(dispatch, /\.select\("id,assigned_driver,assigned_vehicle_id"\)\s*\.maybeSingle\(\)/, "Assignment must return the committed row.");
assert.match(dispatch, /if\(!assignedRow\s*\|\|\s*assignedRow\.assigned_driver!==best\.driver\.id\s*\|\|\s*assignedRow\.assigned_vehicle_id!==best\.vehicle\.id\)/, "A lost race must be reported as a conflict, not success.");
assert.match(dispatch, /Another dispatcher changed this booking first/, "Concurrent assignment conflicts must prompt a board refresh.");

console.log("YESBOSS smart dispatch concurrency checks passed.");

assert.ok(source.includes("function yesbossDispatchTimeConflict(candidateBookings, driverId, vehicleId, currentBookingId, minimumGapMinutes = 60)"), "Dispatch must enforce a conservative minimum time gap.");
assert.ok(dispatch.includes("yesbossDispatchTimeConflict(dayBookings, driver.id, vehicle.id, booking.id, 60)"), "Driver and vehicle time-window checks must be used.");
assert.ok(dispatch.includes("vehicle_id"), "Dispatch must support the vehicle linked from the driver profile.");
assert.ok(dispatch.includes("vehicles.find(v=>v.driver_id===driver.id || (driver.vehicle_id && v.id===driver.vehicle_id))"), "Vehicle lookup must support both fleet ownership and profile assignment.");

console.log("YESBOSS dispatch time-window and vehicle-link checks passed.");
const helperStart = source.indexOf("function yesbossDispatchTimeConflict(");
const helperEnd = source.indexOf("async function suggestAndAssignDriver(", helperStart);
assert.notEqual(helperStart, -1, "Dispatch time-conflict helper must exist.");
assert.ok(helperEnd > helperStart, "Dispatch time-conflict helper boundary must exist.");
const timeConflict = new Function(source.slice(helperStart, helperEnd) + "; return yesbossDispatchTimeConflict;")();
const sampleDay = [
  { id: "target", pickup_time: "10:00", status: "pending" },
  { id: "nearby", assigned_driver: "driver-1", assigned_vehicle_id: "vehicle-1", pickup_time: "10:45", status: "assigned" },
  { id: "far", assigned_driver: "driver-2", assigned_vehicle_id: "vehicle-2", pickup_time: "12:00", status: "assigned" }
];
assert.equal(timeConflict(sampleDay, "driver-1", "vehicle-9", "target", 60), true, "A driver trip inside the safety gap must block assignment.");
assert.equal(timeConflict(sampleDay, "driver-9", "vehicle-1", "target", 60), true, "A vehicle trip inside the safety gap must block assignment.");
assert.equal(timeConflict(sampleDay, "driver-2", "vehicle-9", "target", 60), false, "A different driver and vehicle outside the gap must remain eligible.");
assert.equal(timeConflict(sampleDay, "driver-9", "vehicle-9", "missing-target", 60), true, "Unknown target time must fail closed.");
const crossMidnight = [
  {id:"target",booking_date:"2026-12-14",pickup_time:"00:15",status:"pending"},
  {id:"previous-day",booking_date:"2026-12-13",pickup_time:"23:45",assigned_driver:"driver-1",status:"assigned"},
  {id:"exact-gap",booking_date:"2026-12-13",pickup_time:"23:15",assigned_driver:"driver-2",status:"assigned"}
];
assert.equal(timeConflict(crossMidnight,"driver-1","vehicle-9","target",60),true,"Previous-day trips within 60 minutes must block assignment.");
assert.equal(timeConflict(crossMidnight,"driver-2","vehicle-9","target",60),false,"A trip exactly 60 minutes away must not be blocked by a strict less-than gap.");
assert.match(dispatch,/gte\("booking_date",dateOnly\(previousDay\)\)\.lte\("booking_date",dateOnly\(nextDay\)\)/,"Manual dispatch must load bookings from adjacent days to detect midnight conflicts.");
assert.match(dispatch,/dayBookings\.filter\(b=>b\.booking_date===booking\.booking_date && b\.assigned_driver===driver\.id\)/,"Daily workload fairness must count only the target booking date.");
assert.match(dispatch,/complianceBlocked\.slice\(0,3\).*x\.reasons\.join\(" \+ "\)/,"Compliance alerts must not label missing documents as expired.");


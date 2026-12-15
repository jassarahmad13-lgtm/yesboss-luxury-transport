import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const appPath = new URL("../public/app.js", import.meta.url);
const appSource = readFileSync(appPath, "utf8");
const start = appSource.indexOf("function bulkFindValue(");
const end = appSource.indexOf("async function previewBulkBookings(", start);

assert.notEqual(start, -1, "Bulk booking parser must exist.");
assert.ok(end > start, "Bulk booking parser boundary must exist.");

const parserFactory = new Function(
  "activeDrivers",
  appSource.slice(start, end) +
    "; return { bulkFindValue, bulkNormalizeDate, bulkNormalizeTime, parseOneBulkBooking };"
);

const parser = parserFactory([
  { id: "driver-001", full_name: "Test Driver", driver_id: "DRV-001" }
]);

const arrival = parser.parseOneBulkBooking([
  "Customer: IZOITKO KRISTINA",
  "From: DWC",
  "To: Voco Dubai The Palm",
  "Flight: DP 793",
  "Transfer: Arrival",
  "Pickup time: 5:35 PM",
  "Date: 13-DEC-2026 (SUN)",
  "Reference: Alkhalidia"
].join("\n"));

assert.equal(arrival.guest_name, "IZOITKO KRISTINA");
assert.equal(arrival.pickup_location, "DWC");
assert.equal(arrival.dropoff_location, "Voco Dubai The Palm");
assert.equal(arrival.flight_number, "DP 793");
assert.equal(arrival.trip_type, "arrival");
assert.equal(arrival.booking_date, "2026-12-13");
assert.equal(arrival.pickup_time, "17:35");
assert.equal(arrival.source_reference, "Alkhalidia");
assert.deepEqual(arrival._errors, []);

const departure = parser.parseOneBulkBooking([
  "Customer: Another Guest",
  "Phone: +971501234567",
  "From: DXB Terminal 3",
  "To: Downtown Dubai",
  "Transfer: Departure",
  "Pickup time: 06:45 AM",
  "Date: 14/12/2026",
  "Vehicle Type: SUV",
  "Driver: Test Driver"
].join("\n"));

assert.equal(departure.trip_type, "departure");
assert.equal(departure.booking_date, "2026-12-14");
assert.equal(departure.pickup_time, "06:45");
assert.equal(departure.required_vehicle_type, "SUV");
assert.equal(departure.guest_phone, "+971501234567");
assert.equal(departure.assigned_driver, "driver-001");
assert.deepEqual(departure._errors, []);
const tooManyPassengers = parser.parseOneBulkBooking([
  "Customer: Group Guest","From: DXB","To: Marina","Transfer: Arrival",
  "Pickup time: 09:00","Date: 13/12/2026","Passengers: 75"
].join("\n"));
assert.ok(tooManyPassengers._errors.includes("Passenger count must be 1–50."));

const invalid = parser.parseOneBulkBooking("Customer: Incomplete");
assert.ok(invalid._errors.length >= 5, "Incomplete bookings must be blocked for review.");

assert.equal(parser.bulkNormalizeDate("2026-12-14"), "2026-12-14");
assert.equal(parser.bulkNormalizeTime("12:00 AM"), "00:00");
assert.equal(parser.bulkNormalizeTime("12:00 PM"), "12:00");
assert.equal(parser.bulkNormalizeTime("5.35 PM"), "17:35");
assert.equal(parser.bulkNormalizeDate("13/12/26"), "2026-12-13");
assert.equal(parser.bulkNormalizeDate("29/02/2028"), "2028-02-29");
assert.equal(parser.bulkNormalizeDate("29/02/2027"), "");
assert.equal(parser.bulkNormalizeDate("31/04/2027"), "");
assert.equal(parser.bulkNormalizeDate("2027-13-01"), "");

console.log("YESBOSS WhatsApp booking parser tests passed.");

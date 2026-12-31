import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const start = source.indexOf("function yesbossChunkBookings(");
const end = source.indexOf("async function importBulkBookings()", start);
assert.notEqual(start, -1, "Large booking batch helper must exist.");
assert.ok(end > start, "Batch helper boundary must exist.");
const chunkBookings = new Function(source.slice(start, end) + "; return yesbossChunkBookings;")();

assert.deepEqual(chunkBookings([]), []);
assert.deepEqual(chunkBookings(Array.from({length: 1}, (_, i) => i)).map(x => x.length), [1]);
assert.deepEqual(chunkBookings(Array.from({length: 100}, (_, i) => i)).map(x => x.length), [100]);
assert.deepEqual(chunkBookings(Array.from({length: 101}, (_, i) => i)).map(x => x.length), [100, 1]);
assert.deepEqual(chunkBookings(Array.from({length: 250}, (_, i) => i)).map(x => x.length), [100, 100, 50]);
assert.deepEqual(chunkBookings(Array.from({length: 1000}, (_, i) => i)).map(x => x.length), [100,100,100,100,100,100,100,100,100,100]);
assert.deepEqual(chunkBookings(Array.from({length: 10001}, (_, i) => i)).map(x => x.length).slice(-1), [1]);
assert.throws(() => chunkBookings("not-an-array"), /array/i);
assert.throws(() => chunkBookings([], 0), /between 1 and 100/i);
assert.throws(() => chunkBookings([], 101), /between 1 and 100/i);

const validateStart = source.indexOf("function yesbossValidateBulkImportResults(");
const validateEnd = source.indexOf("function yesbossChunkBookings(", validateStart);
assert.notEqual(validateStart, -1, "Bulk RPC result validator must exist.");
assert.ok(validateEnd > validateStart, "Bulk RPC result validator boundary must exist.");
const validateResults = new Function(source.slice(validateStart, validateEnd) + "; return yesbossValidateBulkImportResults;")();
assert.deepEqual(validateResults([
  {status:"assigned",booking_reference:"YESBOSS-20261220-ABCDE"},
  {status:"pending",booking_reference:"YESBOSS-20261220-BCDEF"},
  {status:"duplicate",booking_reference:"YESBOSS-20261219-ABCDE"}
],3).map(x=>x.status),["assigned","pending","duplicate"]);
assert.throws(()=>validateResults(null,1),/must be an array/i);
assert.throws(()=>validateResults([],1),/response mismatch/i);
assert.throws(()=>validateResults([{status:"unexpected"}],1),/invalid result/i);
assert.throws(()=>validateResults([{status:"assigned"}],1),/no booking reference/i);
assert.throws(()=>validateResults([{status:"pending"},{status:"duplicate",booking_reference:"YESBOSS-1"}],1),/response mismatch/i);

const importStart = source.indexOf("async function importBulkBookings()");
const importEnd = source.indexOf("async function createBooking(event)", importStart);
assert.ok(importEnd > importStart, "Bulk import function boundary must exist.");
const importer = source.slice(importStart, importEnd);
assert.match(importer, /yesbossChunkBookings\(payload, 100\)/, "Imports must be sent in server-safe batches.");
assert.match(importer, /yesbossValidateBulkImportResults\(data, batches\[index\]\.length\)/, "Every RPC response must match its batch before the input can be cleared.");
assert.match(importer, /for \(let index = 0; index < batches.length; index\+\+\)/, "Batches must be processed sequentially to preserve dispatch fairness.");
assert.match(importer, /Batch .* failed after .* booking/, "A partial failure must report the completed count.");
assert.match(importer, /duplicate protection will skip bookings already created/, "Retry guidance must explain duplicate-safe recovery.");

console.log("YESBOSS large bulk import batching checks passed.");

const passengerLimitErrors = source.match(/Passenger count must be 1–20/g) || [];
assert.equal(passengerLimitErrors.length, 2, "WhatsApp parser and editable preview must both enforce the production passenger limit.");
assert.match(source, /passengerCount >= 1 && passengerCount <= 20/);
assert.match(source, /Number\(booking\.passenger_count\) > 20/);
assert.doesNotMatch(source, /passenger_count[^\n]{0,120}(?:<= 50|> 50)/);
console.log("YESBOSS passenger limit matches the production bookings constraint (1–20).");


// Corporate WhatsApp message regression: preserve booking reference, ETA,
// chauffeur identity, company reference and vehicle plate without mislabelling
// the chauffeur's mobile number as the guest's phone.
const parserStart = source.indexOf("function bulkFindValue(");
const parserEnd = source.indexOf("function bulkDuplicateFingerprint(", parserStart);
assert.ok(parserStart >= 0 && parserEnd > parserStart, "WhatsApp parser helpers must be available.");
const parseCorporateBooking = new Function(
  'let activeDrivers = [{id:"driver-1",full_name:"Jasar Ahmad",driver_id:"D-01"}];' +
  source.slice(parserStart, parserEnd) +
  "; return parseOneBulkBooking;"
)();
const corporateSample = `Guest & Flight Information:
Guest Name: ABDRAKHMANOVA ASSEL
From: DXB T3
To: W Abu Dhabi Yas Island
Flight: FZ 1240
Transfer Type: Arrival
Flight ETA: 9:45 AM
Booking Ref: /311/
Passengers: 2
Date: 31-DEC-2026 (THU)

Driver & Vehicle Details:
Lexus
Driver Name: Jasar Ahmad
Mobile: +971 56 426 5048
Plate No: L 46523

Reference: Alkhalidia`;
const parsedCorporate = parseCorporateBooking(corporateSample);
assert.equal(parsedCorporate.guest_name, "ABDRAKHMANOVA ASSEL");
assert.equal(parsedCorporate.pickup_location, "DXB T3");
assert.equal(parsedCorporate.dropoff_location, "W Abu Dhabi Yas Island");
assert.equal(parsedCorporate.flight_number, "FZ 1240");
assert.equal(parsedCorporate.trip_type, "arrival");
assert.equal(parsedCorporate.pickup_time, "09:45", "Flight ETA must be used as the pickup time.");
assert.equal(parsedCorporate.booking_date, "2026-12-31");
assert.equal(parsedCorporate.passenger_count, 2);
assert.equal(parsedCorporate.source_reference, "/311/");
assert.equal(parsedCorporate.assigned_driver, "driver-1");
assert.equal(parsedCorporate.guest_phone, "", "Driver mobile must not be saved as the guest phone.");
assert.ok(parsedCorporate.special_instructions.includes("Corporate reference: Alkhalidia"));
assert.ok(parsedCorporate.special_instructions.includes("Vehicle model: Lexus"));
assert.ok(parsedCorporate.special_instructions.includes("Vehicle plate: L 46523"));
assert.deepEqual(parsedCorporate._errors, []);
console.log("YESBOSS corporate WhatsApp message parsing checks passed.");

assert.match(source, /Corporate \/ vehicle details/);
assert.match(source, /yb-bulk-corporate-details/);

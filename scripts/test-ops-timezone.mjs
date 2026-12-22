import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../public/operations.js", import.meta.url), "utf8");
const timeStart = source.indexOf("  function timeOf(b) {");
const timeEnd = source.indexOf("\n  function labelOf(", timeStart);
assert.ok(timeStart >= 0 && timeEnd > timeStart, "Operations booking time helper must exist.");
const timeOf = new Function(source.slice(timeStart, timeEnd) + "; return timeOf;")();
const parsed = timeOf({ booking_date: "2026-12-22", pickup_time: "10:30:00" });
assert.equal(parsed.toISOString(), "2026-12-22T06:30:00.000Z", "Dubai 10:30 must map to 06:30 UTC regardless of device timezone.");
assert.equal(timeOf({ booking_date: "2026-12-22", pickup_time: "10:30" }).toISOString(), "2026-12-22T06:30:00.000Z");
assert.equal(timeOf({ booking_date: "not-a-date", pickup_time: "10:30" }), null);
assert.equal(timeOf({ booking_date: "2026-02-31", pickup_time: "10:30" }), null, "Impossible calendar dates must not roll into the next month.");
assert.equal(timeOf({ booking_date: "2026-12-22", pickup_time: "25:00" }), null);
assert.equal(timeOf({ booking_date: "2026-12-22", pickup_time: "10:75" }), null);

const dueStart = source.indexOf("  function yesbossMaintenanceDue(");
const dueEnd = source.indexOf("\n  function install(", dueStart);
assert.ok(dueStart >= 0 && dueEnd > dueStart, "Maintenance date helper must exist.");
const maintenanceDue = new Function(source.slice(dueStart, dueEnd) + "; return yesbossMaintenanceDue;")();
assert.deepEqual(maintenanceDue("2026-12-22", "2026-12-22"), { status: "due_soon", days: 0 });
assert.deepEqual(maintenanceDue("2027-01-21", "2026-12-22"), { status: "due_soon", days: 30 });
assert.deepEqual(maintenanceDue("2027-01-22", "2026-12-22"), { status: "ok", days: 31 });
assert.equal(maintenanceDue("2026-02-31", "2026-02-01").status, "invalid");
assert.match(source, /new Date\(today\+"T00:00:00\+04:00"\)/, "Fleet expiry windows must use Dubai midnight.");
assert.match(source, /new Date\(v\[field\]\+"T00:00:00\+04:00"\)/, "Registration and insurance expiry dates must use Dubai midnight.");
assert.match(source, /toLocaleString\("en-AE",\{timeZone:"Asia\/Dubai"\}\)/, "Displayed operational times must use Dubai timezone.");
console.log("YESBOSS operations Dubai timezone and maintenance date checks passed.");

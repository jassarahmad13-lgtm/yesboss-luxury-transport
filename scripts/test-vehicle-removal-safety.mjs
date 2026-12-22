import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const root = readFileSync(new URL("../app.js", import.meta.url), "utf8");
assert.equal(root, app, "Root and served app sources must remain identical.");

const start = app.indexOf("async function removeVehicle(");
const end = app.indexOf("\nasync function exportDailySchedule(", start);
assert.ok(start >= 0 && end > start, "Vehicle removal handler must exist.");
const handler = app.slice(start, end);
assert.match(handler, /if \(vehicle\.driver_id\) \{[\s\S]*?\.eq\("assigned_driver", vehicle\.driver_id\)/,
  "Vehicle removal must check bookings by stored driver UUID, even if that driver is inactive.");
assert.doesNotMatch(handler, /activeDrivers\.find\(d => d\.id === vehicle\.driver_id\)/,
  "The active-driver dropdown must not control the vehicle deletion safety check.");
assert.match(handler, /if \(active\.error\)[\s\S]*?vehicle was not removed/,
  "A failed booking safety query must block vehicle deletion.");
assert.match(handler, /if \(\(active\.count \|\| 0\) > 0\)[\s\S]*?vehicle has active bookings/,
  "Any unfinished booking must block vehicle deletion.");

console.log("YESBOSS vehicle deletion booking-safety checks passed.");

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
assert.match(handler, /if \(\(active\.count \|\| 0\) > 0\)[\s\S]*?driver has active bookings/,
  "Any unfinished booking must block vehicle deletion.");

for (const field of ["ownership_type", "owner_name", "registration_expiry", "insurance_expiry",
  "insurance_provider", "fuel_card_reference", "salik_tag_reference"]) {
  assert.ok(app.includes(field), "Vehicle manager must load and save " + field + ".");
}
for (const input of ["vehicleOwnershipType", "vehicleOwnerName", "vehicleRegistrationExpiry",
  "vehicleInsuranceExpiry", "vehicleInsuranceProvider", "vehicleFuelCardReference",
  "vehicleSalikTagReference"]) {
  assert.ok(app.includes('id="' + input + '"'), "Vehicle form must expose " + input + ".");
}
assert.ok(app.includes('replace("_", " ").toUpperCase()') &&
  app.includes("Registration expiry:") && app.includes("Insurance expiry:"),
  "Fleet cards must display ownership and registration/insurance expiry details.");
assert.ok(app.includes('timeZone: "Asia/Dubai"') &&
  app.includes('registrationStatus = v.registration_expiry && v.registration_expiry < todayDubai ? " · EXPIRED"') &&
  app.includes('insuranceStatus = v.insurance_expiry && v.insurance_expiry < todayDubai ? " · EXPIRED"'),
  "Fleet cards must flag expired registration and insurance using the Dubai business date.");
console.log("YESBOSS vehicle deletion booking-safety checks passed.");

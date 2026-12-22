import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const start = source.indexOf("async function createBooking(event)");
const end = source.indexOf("async function refreshDashboard()", start);
assert.ok(start >= 0 && end > start, "Manual booking function boundaries must exist.");
const fn = source.slice(start, end);

assert.match(fn, /currentProfile\?\.is_active !== true/, "Inactive office accounts must be rejected.");
assert.match(fn, /db\.rpc\("yesboss_bulk_create_bookings"/, "Manual bookings must use the guarded dispatch RPC.");
assert.match(fn, /p_bookings:\s*\[bookingPayload\]/, "Manual bookings must use the same server validation as bulk imports.");
assert.match(fn, /p_auto_assign:\s*false/, "A blank driver selection must remain pending rather than silently auto-assign.");
assert.match(fn, /assigned_driver:\s*driverId \|\| null/, "Explicit driver choice must be passed to server validation.");
assert.match(fn, /passenger_count:\s*passengerCount/, "Selected passenger count must be sent to the RPC.");
assert.match(fn, /required_vehicle_type:\s*requiredVehicleType/, "Selected vehicle class must be sent to the RPC.");
assert.match(fn, /special_instructions:\s*specialInstructions \|\| null/, "Optional special instructions must be preserved.");
assert.match(source, /id="requiredVehicleType"[\\s\\S]*?value="SUV"[\\s\\S]*?value="Van"/, "Manual form must offer Sedan, SUV and Van.");
assert.match(source, /id="passengerCount"[^>]*max="20"/, "Manual form must support up to 20 passengers.");
assert.match(fn, /yesbossValidateBulkImportResults\(data, 1\)/, "RPC response must be validated before success is shown.");
assert.match(fn, /result\.status === "duplicate"/, "Duplicate responses must not be reported as successful new bookings.");
assert.match(fn, /loadDailySchedule\(\)/, "Schedule must refresh after successful creation.");
assert.doesNotMatch(fn, /\.from\(["']bookings["']\)\s*\.insert/, "Manual booking must not bypass the guarded RPC with direct table inserts.");

console.log("YESBOSS manual booking guarded dispatch checks passed.");

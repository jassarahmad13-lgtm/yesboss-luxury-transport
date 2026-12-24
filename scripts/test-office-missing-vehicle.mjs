import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

assert.match(app, /Active Bookings Missing Vehicle/);
assert.match(app, /\.not\("assigned_driver",\s*"is",\s*null\)/);
assert.match(app, /\.is\("assigned_vehicle_id",\s*null\)/);
assert.match(app, /\.not\("status",\s*"in",\s*'\("completed","cancelled","rejected"\)'\)/);
assert.match(app, /MISSING VEHICLE/);
assert.match(app, /need vehicle reconciliation/);
assert.match(app, /<th>Vehicle<\/th>/);
assert.match(app, /missing vehicle vehicle not assigned/);
assert.equal(pkg.scripts["test:office-missing-vehicle"], "node scripts/test-office-missing-vehicle.mjs");
assert.match(pkg.scripts["web:check"], /npm run test:office-missing-vehicle/);

console.log("Office missing-vehicle visibility regression checks passed.");

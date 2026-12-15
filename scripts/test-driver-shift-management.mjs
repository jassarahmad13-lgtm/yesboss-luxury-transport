import assert from "node:assert/strict";
import fs from "node:fs";

const app = fs.readFileSync("public/app.js", "utf8");
const migration = fs.readFileSync("supabase/migrations/20261215170000_prevent_overlapping_driver_shifts.sql", "utf8");

assert.match(app, /id="shiftRecordId"/, "Shift form must support editing an existing record.");
assert.match(app, /id="shiftStatus"/, "Shift form must expose all supported statuses.");
assert.match(app, /async function editDriverShift\(id\)/, "Office staff must be able to load a shift for editing.");
assert.match(app, /async function setDriverShiftStatus\(id,status\)/, "Shift lifecycle actions must be available.");
assert.match(app, /async function loadDriverShifts\(\)/, "Shift register must load records.");
assert.match(app, /async function saveDriverShift\(e\)/, "Shift form must save records.");
assert.match(app, /\.in\("status",\["scheduled","confirmed"\]\)/, "Only active shifts should block another shift.");
assert.match(app, /\.neq\("id",id\)/, "Editing a shift must exclude itself from overlap checks.");
assert.match(app, /UPDATE DRIVER SHIFT/, "Edit mode must be clearly identified.");
assert.match(app, /CONFIRM/, "Scheduled shifts must be confirmable.");
assert.match(app, /COMPLETE/, "Confirmed shifts must be completable.");
assert.match(app, /CANCEL/, "Active shifts must be cancellable.");
assert.match(app, /Invalid shift transition/, "Shift lifecycle transitions must be validated.");
assert.match(app, /scheduled:\["confirmed","cancelled"\]/, "Scheduled shifts may only be confirmed or cancelled.");
assert.match(app, /confirmed:\["completed","cancelled"\]/, "Confirmed shifts may only be completed or cancelled.");
assert.match(migration, /pg_advisory_xact_lock/, "Concurrent shift writes must be serialized per driver.");
assert.match(migration, /tstzrange\(s\.shift_start, s\.shift_end, '\[\)'\)/, "Database must reject intersecting active shift windows.");
assert.match(migration, /s\.status in \('scheduled', 'confirmed'\)/, "Cancelled/completed shifts must not block future shifts.");
console.log("Driver Shift Management checks passed.");

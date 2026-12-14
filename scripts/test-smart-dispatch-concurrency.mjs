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

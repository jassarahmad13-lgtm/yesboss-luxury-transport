import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../public/fleet-cost-operations.js", import.meta.url), "utf8");
assert.match(source, /\["admin", "manager"\]/, "Fleet cost workspace must be limited to active Admin/Manager.");
assert.match(source, /fuel_logs/);
assert.match(source, /maintenance_records/);
assert.match(source, /salik_transactions/);
assert.match(source, /created_by:currentUser\.id/);
assert.match(source, /imported_by:currentUser\.id/);
assert.match(source, /source_row:\{\}/, "Manual Salik entries must preserve the source-row shape.");
assert.match(source, /nextDate < serviceDate/, "Next service date must not precede current service date.");
assert.match(source, /amount <= 0/, "Fuel and Salik entries must require positive amounts.");
assert.match(source, /function monthRange\(/);
assert.match(source, /nextMonth \+ "T00:00:00\+04:00"/, "Salik month boundaries must use Dubai local time.");
assert.match(source, /driver_id:vehicle\.driver_id/);
assert.match(source, /new Date\(localDateTime \+ "\+04:00"\)/, "Salik datetime-local values must be interpreted in Dubai timezone.");
assert.match(source, /\.gte\("transaction_at",range\.startTs\)\.lte\("transaction_at",range\.endTs\)/);
assert.match(source, /dueServiceCount = dueResult\.error \? null/);
assert.match(source, /A 500-record display cap was reached/);
assert.doesNotMatch(source, /\.delete\(\)/, "Fleet cost history must not be deleted from this workspace.");
assert.match(source, /if \(saving\)/, "Fleet cost forms must prevent duplicate submits while a save is pending.");
assert.match(source, /submitButtons\.forEach\(button => \{ button\.disabled = true; \}\)/, "All fleet cost submit buttons must be disabled during a save.");
assert.match(source, /finally \{[\s\S]*?saving = false;[\s\S]*?submitButtons\.forEach\(button => \{ button\.disabled = false; \}\)/, "Fleet cost buttons must recover after both success and failure.");
assert.match(source, /catch \(error\) \{[\s\S]*?Could not save /, "Network failures must be shown instead of becoming unhandled rejections.");

assert.match(source, /function countDueServices\\(rows, today\\)/, "Service due count must use the latest maintenance record per vehicle.");
assert.match(source, /order\\("service_date",\\{ascending:false\\}\\)\\.order\\("created_at",\\{ascending:false\\}\\)/, "Maintenance rows must be newest-first before deduplication.");
const dueStart = source.indexOf("  function countDueServices(rows, today)");
const dueEnd = source.indexOf("\\n  function vehicleLabel", dueStart);
const countDueServices = new Function(source.slice(dueStart, dueEnd) + "; return countDueServices;")();
assert.equal(countDueServices([
  {vehicle_id:"A",service_date:"2026-12-01",next_service_date:"2026-12-10"},
  {vehicle_id:"A",service_date:"2026-11-01",next_service_date:"2026-11-10"},
  {vehicle_id:"B",service_date:"2026-12-02",next_service_date:"2026-12-20"},
  {vehicle_id:"C",service_date:"2026-12-03",next_service_date:null},
  {vehicle_id:"C",service_date:"2026-10-03",next_service_date:"2026-10-20"}
],"2026-12-24"),1,"Only the latest service record for each vehicle may determine due status.");

const start = source.indexOf("  function validDate(value)");
const end = source.indexOf("\n  function vehicleLabel", start);
const helper = new Function(source.slice(start, end) + "; return validDate;")();
assert.equal(helper("2028-02-29"), true);
assert.equal(helper("2027-02-29"), false);
assert.equal(helper("2026-13-01"), false);

console.log("YESBOSS fleet fuel, maintenance, Salik and date-safety checks passed.");

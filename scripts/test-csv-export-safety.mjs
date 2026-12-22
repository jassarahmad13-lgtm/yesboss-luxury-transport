import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const root = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const published = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
assert.equal(root, published, "Root and published app entrypoints must remain identical.");

const start = root.indexOf("function yesbossCsvCell(value) {");
assert.notEqual(start, -1, "Shared CSV cell encoder must exist.");
const end = root.indexOf("\n}\n", start) + 2;
assert.ok(end > start, "CSV cell encoder must have a complete function body.");
const csvCell = vm.runInNewContext("(" + root.slice(start, end) + ")");
assert.equal(csvCell("=1+1"), "\"'=1+1\"");
assert.equal(csvCell("  @SUM(A1:A2)"), "\"'  @SUM(A1:A2)\"");
assert.equal(csvCell("+cmd"), "\"'+cmd\"");
assert.equal(csvCell("-cmd"), "\"'-cmd\"");
assert.equal(csvCell("Guest, \"VIP\""), "\"Guest, \"\"VIP\"\"\"");
assert.equal(csvCell("AED 125.50"), "\"AED 125.50\"");

assert.equal(root.split("row.map(yesbossCsvCell)").length - 1, 3,
  "Daily schedule, business report and finance CSV exports must use the safe encoder.");
assert.ok(root.includes('b.assigned_driver ? (yesbossReportDriverLabels.get(b.assigned_driver) || "Assigned")'),
  "Daily schedule export must use the loaded driver-label map, not an undefined variable.");
console.log("YESBOSS CSV export safety contract passed.");

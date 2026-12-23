import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../public/finance-operations.js", import.meta.url), "utf8");
assert.match(source, /const PAGE_SIZE = 500/);
assert.match(source, /const MAX_ROWS = 10000/);
assert.match(source, /\.range\(offset, Math\.min\(offset \+ PAGE_SIZE - 1, MAX_ROWS - 1\)\)/);
assert.match(source, /\.range\(MAX_ROWS, MAX_ROWS\)/, "The page cap must be disclosed with a one-row probe.");
assert.match(source, /\["admin", "manager"\]/, "Finance snapshots must be role restricted.");
assert.match(source, /currentProfile\.is_active !== true/, "Inactive profiles must not see financial data.");
assert.match(source, /source totals are kept separate to avoid double-counting/i);
assert.match(source, /No records were changed/);
assert.match(source, /driver_payroll/);
assert.match(source, /platform_trip_transactions/);
assert.match(source, /manualFuel/);
assert.match(source, /importedFuel/);
assert.match(source, /platformRevenue/);
assert.doesNotMatch(source, /Fuel is displayed as a combined figure/, "Fuel source totals must not be combined where duplicates may exist.");
assert.match(source, /staff_payroll/);
assert.match(source, /salik_transactions/);
assert.match(source, /invoices/);
assert.match(source, /Unavailable: /, "A missing source must be shown as unavailable, not as zero.");

const helpersStart = source.indexOf("  function monthBounds(");
const helpersEnd = source.indexOf("\n\n  function summarize(", helpersStart);
assert.ok(helpersStart >= 0 && helpersEnd > helpersStart);
const helpers = new Function(source.slice(helpersStart, helpersEnd) + "; return monthBounds;")();
assert.deepEqual(helpers("2028-02-10", "2028-02-28"), {start:"2028-02-01",end:"2028-02-29"});
assert.deepEqual(helpers("2027-02-10", "2027-02-28"), {start:"2027-02-01",end:"2027-02-28"});
assert.equal(helpers("2026-13-10", "2026-13-11"), null);
assert.equal(helpers("2026-02-30", "2026-03-01"), null, "Impossible calendar dates must be rejected.");
assert.equal(helpers("2026-12-20", "2026-12-19"), null);

console.log("YESBOSS finance operations snapshot contract checks passed.");

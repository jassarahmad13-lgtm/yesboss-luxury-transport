import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const served = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const root = readFileSync(new URL("../app.js", import.meta.url), "utf8");
assert.equal(root, served, "Root and served app sources must remain identical.");

const resetStart = served.indexOf("function resetExpenseForm()");
const saveStart = served.indexOf("async function saveExpense(", resetStart);
const editStart = served.indexOf("\nasync function editExpense(", saveStart);
assert.ok(resetStart >= 0 && saveStart > resetStart && editStart > saveStart,
  "Expense reset and save handlers must exist.");
const reset = served.slice(resetStart, saveStart);
const handler = served.slice(saveStart, editStart);

assert.match(reset, /timeZone: "Asia\/Dubai"/,
  "New expense date must use Dubai business timezone, not the phone timezone.");
assert.match(reset, /part\("year"\)[\s\S]*?part\("month"\)[\s\S]*?part\("day"\)/,
  "Dubai date must be assembled as YYYY-MM-DD.");
assert.ok(handler.includes(String.raw`const dateParts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(expenseDate);`),
  "Expense date must use strict YYYY-MM-DD validation.");
assert.match(handler, /amount > 9999999999\.99/, "Amount must fit numeric(12,2).");
assert.match(handler, /Math\.abs\(amount \* 100 - Math\.round\(amount \* 100\)\)/,
  "Expense amounts with more than two decimal places must be rejected.");
assert.match(handler, /date\.getUTCFullYear\(\)[\s\S]*?date\.getUTCMonth\(\)[\s\S]*?date\.getUTCDate\(\)/,
  "Impossible calendar dates must be rejected.");
assert.match(handler, /!description \|\| !category \|\| !paymentMethod/,
  "Description, category and payment method are required.");
assert.match(handler, /catch \(error\)[\s\S]*?Unexpected expense save error/,
  "Unexpected save failures must be surfaced to the office user.");
assert.match(handler, /finally \{[\s\S]*?button\.disabled = false/,
  "Save button must be re-enabled after success or failure.");

const loadStart = served.indexOf("async function loadFinanceExpenses()");
const loadEnd = served.indexOf("\nasync function saveExpense(", loadStart);
assert.ok(loadStart >= 0 && loadEnd > loadStart, "Finance list loader must exist.");
const loader = served.slice(loadStart, loadEnd);
assert.ok(loader.includes("try {") && loader.includes("Promise.all([") &&
  loader.includes("} catch (error) {") && loader.includes("Could not load finance records:"),
  "Finance list network failures must be caught and shown.");
const deleteStart = served.indexOf("async function deleteExpense(");
const deleteEnd = served.indexOf("\nfunction exportFinanceExpenses(", deleteStart);
const deleteHandler = served.slice(deleteStart, deleteEnd);
assert.ok(deleteHandler.includes("try {") && deleteHandler.includes(".delete()") &&
  deleteHandler.includes("} catch (error) {"),
  "Expense deletion network failures must be caught.");

assert.ok(served.includes("let yesbossFinanceExpenseLoadedRange = null;"),
  "Finance export must track the loaded date range.");
assert.ok(served.includes("yesbossFinanceExpenseLoadedRange = { start, end };"),
  "Successful finance loads must record the selected date range.");
const exportStart = served.indexOf("function exportFinanceExpenses()");
const exportEnd = served.indexOf("\n/* YESBOSS daily dispatch schedule */", exportStart);
const exportHandler = served.slice(exportStart, exportEnd);
assert.ok(exportHandler.includes("yesbossFinanceExpenseLoadedRange.start !== start") &&
  exportHandler.includes("yesbossFinanceExpenseLoadedRange.end !== end") &&
  exportHandler.includes("Apply the date range and load expenses before exporting."),
  "Expense CSV export must not export stale results for a changed date range.");
assert.ok(exportHandler.includes('"Vehicle","Driver"') &&
  exportHandler.includes('vehicleLabels.get(item.vehicle_id)') &&
  exportHandler.includes('driverLabels.get(item.driver_id)'),
  "Expense CSV must export readable vehicle and driver names instead of only UUIDs.");
console.log("YESBOSS finance expense validation checks passed.");

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const served = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const root = readFileSync(new URL("../app.js", import.meta.url), "utf8");
assert.equal(root, served, "Root and served app sources must remain identical.");

const start = served.indexOf("async function saveExpense(");
const end = served.indexOf("\nasync function editExpense(", start);
assert.ok(start >= 0 && end > start, "Expense save handler must exist.");
const handler = served.slice(start, end);
assert.match(handler, /amount > 9999999999\.99/, "Amount must fit numeric(12,2).");
assert.match(handler, /Math\.abs\(amount \* 100 - Math\.round\(amount \* 100\)\)/,
  "Expense amounts with more than two decimal places must be rejected.");
assert.match(handler, /dateParts = \/\^\\\\d\{4\}/,
  "Expense date must use strict YYYY-MM-DD validation.");
assert.match(handler, /date\.getUTCFullYear\(\)[\s\S]*?date\.getUTCMonth\(\)[\s\S]*?date\.getUTCDate\(\)/,
  "Impossible calendar dates must be rejected.");
assert.match(handler, /!description \|\| !category \|\| !paymentMethod/,
  "Description, category and payment method are required.");
assert.match(handler, /catch \(error\)[\s\S]*?Unexpected expense save error/,
  "Unexpected save failures must be surfaced to the office user.");
assert.match(handler, /finally \{[\s\S]*?button\.disabled = false/,
  "Save button must be re-enabled after success or failure.");

console.log("YESBOSS finance expense validation checks passed.");

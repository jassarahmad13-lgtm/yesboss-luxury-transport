import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../public/customer-crm.js", import.meta.url), "utf8");
assert.match(source, /\["admin", "manager"\]/, "CRM must be limited to Admin and Manager.");
assert.match(source, /currentProfile\?\.is_active === true/, "Inactive profiles must not access CRM.");
assert.match(source, /\.eq\("customer_id", row\.id\)/, "Booking history must be scoped to the selected CRM customer.");
assert.match(source, /Booking history will be preserved/, "Archiving must preserve booking history.");
assert.match(source, /MAX_CUSTOMERS = 5000/);
assert.match(source, /\.range\(MAX_CUSTOMERS, MAX_CUSTOMERS\)/, "Customer paging must disclose the safety cap.");
assert.match(source, /function csvCell\(/);
assert.match(source, /if \(\/\^\[\\s\\u0000-\\u001f\]\*\[=\+@-\]\/\.test\(text\)\)/, "CSV export must neutralize formula-leading values.");
assert.match(source, /insert\(payload\)\.select\("id"\)/, "Create must confirm the inserted customer row.");
assert.match(source, /update\(payload\)\.eq\("id", id\)\.select\("id"\)/, "Update must confirm the target customer row.");
assert.match(source, /\.update\(\{ status: next[\s\S]*?\.select\("id"\)\.maybeSingle\(\)/, "Archive and restore must confirm the database update.");
assert.doesNotMatch(source, /\.delete\(\)/, "CRM must archive records rather than deleting booking-linked customers.");

console.log("YESBOSS customer CRM access, history, paging, archive and CSV safety checks passed.");

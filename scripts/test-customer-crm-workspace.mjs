import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../public/customer-crm.js", import.meta.url), "utf8");
assert.match(source, /\["admin", "manager"\]/, "CRM and application review must be limited to active office managers.");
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

assert.match(source, /customer_corporate_account_requests/, "Office CRM must load corporate account applications.");
assert.match(source, /function loadCorporateRequests\(/, "Office CRM must provide a corporate application inbox.");
assert.match(source, /function onCorporateAction\(/, "Office CRM must process application review actions.");
assert.match(source, /reviewed_by:currentUser\.id/, "Corporate application reviews must record the reviewing staff member.");
assert.match(source, /reviewed_at:new Date\(\)\.toISOString\(\)/, "Corporate application reviews must record a review timestamp.");
assert.match(source, /\.eq\("status",filter\)/, "Office must be able to filter corporate application status.");

// Corporate review concurrency: prevent stale office tabs and double-clicks from overwriting a newer decision.

assert.ok(source.includes('data-current-status="'),
  "Corporate review rows must retain the status that was loaded for optimistic concurrency.");
assert.match(source, /esc\(row\.status\|\|"pending"\)/,
  "Corporate review row status must be safely escaped before rendering.");
assert.match(source, /\.eq\("id",id\)\.eq\("status",currentStatus\)/,
  "Corporate review must refuse to overwrite a status changed by another office user.");
assert.match(source, /rowButtons\.forEach\(actionButton=>\{actionButton\.disabled=true/,
  "All actions for one corporate application must lock while a review update is pending.");
assert.match(source, /actionButton\.removeAttribute\("aria-busy"\)/,
  "Corporate review actions must restore their accessible pending state after an update failure.");

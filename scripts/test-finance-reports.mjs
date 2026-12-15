import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const report = readFileSync(new URL("../public/finance-reports.js", import.meta.url), "utf8");
const finance = readFileSync(new URL("../public/finance.js", import.meta.url), "utf8");
const index = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
const sw = readFileSync(new URL("../public/service-worker.js", import.meta.url), "utf8");
for (const token of ["loadFinanceReports","Receivables Ageing","VAT on invoices","Driver payroll outstanding","Staff payroll outstanding","Management report only"]) {
  assert.ok(report.includes(token), "Finance reports must include " + token);
}
assert.ok(finance.includes("loadFinanceReports(start,end)"), "Ledger must refresh reports for the selected period.");
assert.ok(index.includes("/finance-reports.js"), "Finance reports module must be loaded.");
assert.ok(sw.includes('"/finance-reports.js"'), "Finance reports module must be cached for offline use.");
assert.ok(sw.includes("yesboss-shell-v55-fleet-compliance"), "New report assets must invalidate the old shell cache.");
console.log("Finance & Accounts report checks passed.");

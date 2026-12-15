import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const report = readFileSync(new URL("../public/finance-reports.js", import.meta.url), "utf8");
const monthStart=report.indexOf("function yesbossReportMonthEnd(");
const monthEnd=report.indexOf("\nfunction yesbossReportDaysBetween",monthStart);
assert.ok(monthStart>=0&&monthEnd>monthStart,"Payroll month-end helper must exist.");
const monthEndHelper=new Function(report.slice(monthStart,monthEnd)+"; return yesbossReportMonthEnd;")();
assert.equal(monthEndHelper("2028-02-15"),"2028-02-29","Leap-year February must use its real final day.");
assert.equal(monthEndHelper("2027-02-15"),"2027-02-28","Non-leap February must use its real final day.");
assert.equal(monthEndHelper("2026-12-15"),"2026-12-31");
assert.match(report,/staff_payroll[\s\S]*\.gte\("pay_period",payrollStart\)\.lte\("pay_period",payrollEnd\)/,"Staff payroll reports must use valid month boundaries.");

const finance = readFileSync(new URL("../public/finance.js", import.meta.url), "utf8");
const index = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
const sw = readFileSync(new URL("../public/service-worker.js", import.meta.url), "utf8");
for (const token of ["loadFinanceReports","Receivables Ageing","VAT on invoices","Driver payroll outstanding","Staff payroll outstanding","Management report only"]) {
  assert.ok(report.includes(token), "Finance reports must include " + token);
}
assert.ok(finance.includes("loadFinanceReports(start,end)"), "Ledger must refresh reports for the selected period.");
assert.ok(index.includes("/finance-reports.js"), "Finance reports module must be loaded.");
assert.ok(sw.includes('"/finance-reports.js"'), "Finance reports module must be cached for offline use.");
assert.ok(sw.includes("yesboss-shell-v67-maintenance-delete-verification"), "Updated app shell must invalidate the previous cache after asset changes.");
console.log("Finance & Accounts report checks passed.");

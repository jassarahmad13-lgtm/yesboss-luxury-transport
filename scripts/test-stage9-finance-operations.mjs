import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const finance = readFileSync(new URL("../public/finance.js", import.meta.url), "utf8");
const reports = readFileSync(new URL("../public/finance-reports.js", import.meta.url), "utf8");
const index = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
const sw = readFileSync(new URL("../public/service-worker.js", import.meta.url), "utf8");
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

const financeHelperStart = finance.indexOf("async function yesbossFetchFinancePages(");
const financeHelperEnd = finance.indexOf("\nasync function loadFinanceLedger()", financeHelperStart);
assert.ok(financeHelperStart >= 0 && financeHelperEnd > financeHelperStart, "Ledger paging helper must exist.");
const fetchLedgerPages = new Function(finance.slice(financeHelperStart, financeHelperEnd) + "; return yesbossFetchFinancePages;")();

const reportHelperStart = reports.indexOf("async function yesbossFetchFinanceReportPages(");
const reportHelperEnd = reports.indexOf("\nasync function loadFinanceReports(", reportHelperStart);
assert.ok(reportHelperStart >= 0 && reportHelperEnd > reportHelperStart, "Accounting report paging helper must exist.");
const reportHelpers = new Function(reports.slice(reportHelperStart, reportHelperEnd) + "; return { yesbossFetchFinanceReportPages, yesbossReportNumber };")();
const fetchReportPages = reportHelpers.yesbossFetchFinanceReportPages;

for (const fetchPages of [fetchLedgerPages, fetchReportPages]) {
  const source = Array.from({length:2505}, (_,i)=>({id:i}));
  const calls = [];
  const result = await fetchPages(async (from,to) => {
    calls.push([from,to]);
    return {data:source.slice(from,to+1),error:null};
  });
  assert.equal(result.data.length,2505,"Paged finance queries must retrieve all rows beyond the API default.");
  assert.equal(result.truncated,false);
  assert.deepEqual(calls,[[0,999],[1000,1999],[2000,2999]]);
  const capped = await fetchPages(async (from,to) => ({
    data:Array.from({length:6},(_,i)=>({id:from+i})).slice(0,to-from+1),
    error:null
  }),5,2);
  assert.equal(capped.data.length,5);
  assert.equal(capped.truncated,true,"A one-row probe must disclose data beyond the safety cap.");
  const failed = await fetchPages(async () => ({data:null,error:{message:"permission denied"}}));
  assert.equal(failed.data,null);
  assert.equal(failed.error.message,"permission denied");
}

assert.equal(reportHelpers.yesbossReportNumber("1,234.50"),1234.5);
assert.equal(reportHelpers.yesbossReportNumber("AED 1,234.50"),1234.5);
assert.equal(reportHelpers.yesbossReportNumber("(AED 45.25)"),-45.25);
assert.equal(reportHelpers.yesbossReportNumber("invalid"),0);

assert.match(finance,/yesbossFetchFinancePages\(\(from,to\)=>db\.from\("finance_transactions"\)/);
for (const table of ["fuel_logs","fuel_transactions","maintenance_records","expenses","platform_trip_transactions","salik_transactions","vehicles","profiles"]) {
  assert.ok(finance.includes('yesbossFetchFinancePages((from,to)=>db.from("' + table + '")'),"Finance ledger must page "+table);
}
assert.match(finance,/truncatedSources\.length/,"Ledger must disclose when the safety cap is reached.");
assert.match(reports,/yesbossFetchFinanceReportPages\(\(from,to\)=>db\.from\("invoices"\)/);
for (const table of ["driver_payroll","staff_payroll","finance_transactions","expenses"]) {
  assert.ok(reports.includes('yesbossFetchFinanceReportPages((from,to)=>db.from("' + table + '")'),"Finance report must page "+table);
}
assert.doesNotMatch(reports,/\.limit\((2000|5000)\)/,"Reports must not silently truncate at fixed row limits.");
assert.match(reports,/Recorded finance-entry income/);
assert.match(reports,/Recorded finance-entry outflow/);
assert.match(reports,/Recorded finance-entry refunds/);
assert.match(reports,/const openInv=inv\.filter\(x=>!\["paid","void","cancelled","refunded"\]\.includes\(String\(x\.status\|\|""\)\.toLowerCase\(\)\)\)/,"Receivables must include unpaid overdue states beyond draft/sent.");
assert.match(reports,/yesbossReportNumber\(document\.getElementById\("ledgerIncome"\)/);
assert.match(finance,/Paid amount cannot exceed net salary/);
assert.match(finance,/yesboss_save_driver_payroll/);
assert.match(finance,/async function saveStaffPayroll\(/);
assert.match(finance,/amount_paid:paid/);
assert.match(finance,/function exportDriverPayroll\(/);
assert.match(index,/finance-reports\.js/);
assert.match(sw,/finance-reports\.js/);
assert.match(pkg.scripts["web:check"],/test-stage9-finance-operations\.mjs/);
console.log("YESBOSS Stage 9 finance paging, caps, accounting summaries, AED parsing and payroll guard tests passed.");

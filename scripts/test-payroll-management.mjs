import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../public/payroll-management.js", import.meta.url), "utf8");
assert.match(source, /\["admin", "manager"\]/, "Payroll workspace must be limited to active Admin/Manager.");
assert.match(source, /kind === "driver" && !isAdmin\(\)/, "Driver payroll must remain Admin-only.");
assert.match(source, /row\.created_by !== currentUser\?\.id/, "Driver payroll edits must respect creator-scoped RLS.");
assert.match(source, /Creator-only edit/, "Other admins must not be offered a blocked edit action.");
assert.match(source, /staff_payroll/);
assert.match(source, /driver_payroll/);
assert.match(source, /paid <= net/, "Paid amounts must not exceed net payable.");
assert.match(source, /paid > net/, "Client must reject overpayment.");
assert.match(source, /net_payable: net/);
assert.match(source, /onConflict: conflict/, "Monthly payroll must upsert against the unique person/pay-period key.");
assert.match(source, /\.eq\("pay_period", period\)/);
assert.match(source, /\.eq\("pay_period", period\)/, "Payroll is loaded by the selected monthly pay period.");
assert.match(source, /^[\s\S]*\.upsert\(payload/);
assert.match(source, /exportCSV/);
assert.doesNotMatch(source, /\.delete\(\)/, "Payroll history must not be deleted.");

const helperStart = source.indexOf("  function netPayable(kind)");
const helperEnd = source.indexOf("\n\n  function ensurePanel", helperStart);
assert.ok(helperStart >= 0 && helperEnd > helperStart);
const helper = new Function("amount", source.slice(helperStart, helperEnd) + "; return netPayable;")((id) => ({driverBasic:3000,driverCommission:500,driverBonus:100,driverDeductions:200,driverAdvances:100,staffBasic:2500,staffBonus:50,staffDeductions:100,staffAdvances:50}[id] ?? 0));
assert.equal(helper("driver"), 3300);
assert.equal(helper("staff"), 2400);

console.log("YESBOSS payroll role, salary calculation, payment cap and export checks passed.");

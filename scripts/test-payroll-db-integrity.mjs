import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(new URL("../supabase/migrations/20261224110000_yesboss_payroll_net_payable_integrity.sql", import.meta.url), "utf8");
const source = readFileSync(new URL("../public/payroll-management.js", import.meta.url), "utf8");

assert.match(migration, /driver_payroll_net_payable_matches_components/);
assert.match(migration, /basic_salary \+ trip_commission \+ bonus - deductions - advances/);
assert.match(migration, /staff_payroll_net_payable_matches_components/);
assert.match(migration, /basic_salary \+ bonus - deductions - advances/);
assert.match(source, /return Math\.round\(\(basic \+ bonus \+ commission - deductions - advances\) \* 100\) \/ 100/);
assert.match(source, /net_payable: net/);

const start = source.indexOf("  function netPayable(kind)");
const end = source.indexOf("\n\n  function ensurePanel", start);
assert.ok(start >= 0 && end > start, "Payroll calculator must exist.");
const calculate = new Function("amount", source.slice(start, end) + "; return netPayable;")((id) => ({
  driverBasic: 3000, driverCommission: 500, driverBonus: 100,
  driverDeductions: 200, driverAdvances: 100,
  staffBasic: 2500, staffBonus: 50, staffDeductions: 100, staffAdvances: 50
}[id] ?? 0));
assert.equal(calculate("driver"), 3300);
assert.equal(calculate("staff"), 2400);
assert.equal(calculate("driver") > 3300, false);
console.log("YESBOSS payroll database arithmetic integrity checks passed.");

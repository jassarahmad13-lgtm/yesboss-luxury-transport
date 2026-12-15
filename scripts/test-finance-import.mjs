import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../public/finance.js", import.meta.url), "utf8");
const helpersStart = source.indexOf("function yesbossAssertAED(rows, statementName) {");
const amountStart = source.indexOf("function yesbossAmount(value) {");
const amountEnd = source.indexOf("\nfunction yesbossStableRef", helpersStart);
assert.notEqual(helpersStart, -1, "Finance import guards must exist.");
assert.notEqual(amountStart, -1, "Finance amount/date helpers must exist.");
assert.ok(amountEnd > amountStart, "Finance helper boundary must exist.");
const helpers = new Function("window", source.slice(helpersStart, amountEnd) +
  "; return { yesbossAmount, yesbossDate, yesbossDubaiDate, yesbossDubaiDateTime, yesbossAssertAED };")({XLSX:null});

assert.equal(helpers.yesbossAmount(1234.5), 1234.5);
assert.equal(helpers.yesbossAmount("AED 1,234.50"), 1234.5);
assert.equal(helpers.yesbossAmount("(AED 1,234.50)"), 1234.5);
assert.equal(helpers.yesbossAmount("-45.25"), 45.25);
assert.equal(helpers.yesbossAmount("not a number"), 0);

const dmy = helpers.yesbossDate("14/12/2026");
assert.ok(dmy, "DD/MM/YYYY statement dates must parse.");
assert.equal(helpers.yesbossDubaiDate(dmy), "2026-12-14");
const timed = helpers.yesbossDate("14/12/2026", "11:30 PM");
assert.ok(timed, "Dubai local statement time must parse.");
assert.equal(new Date(timed).toISOString(), "2026-12-14T19:30:00.000Z");
assert.equal(helpers.yesbossDubaiDate(timed), "2026-12-14");
assert.match(helpers.yesbossDubaiDateTime(timed), /14 Dec 2026/);
assert.equal(helpers.yesbossDate("31/02/2026"), null, "Impossible calendar dates must be rejected.");
assert.equal(helpers.yesbossDubaiDate("2026-12-14T21:30:00.000Z"), "2026-12-15",
  "UTC timestamps must be grouped by the Dubai calendar date.");


assert.doesNotThrow(() => helpers.yesbossAssertAED([{Currency:"AED"},{currency:"د.إ"}],"Test"));
assert.throws(() => helpers.yesbossAssertAED([{Currency:"USD"}],"Test"), /non-AED currency/);
assert.doesNotThrow(() => helpers.yesbossAssertAED([{Amount:12}],"Test"), "Statements without a currency column default to UAE AED.");

const numericHelpers = new Function("window", source.slice(helpersStart, amountEnd) +
  "; return { yesbossDate, yesbossDubaiDate };")({
    XLSX:{SSF:{parse_date_code:()=>({y:2026,m:12,d:14,H:0,M:0,S:0})}}
  });
const midnightSerial = numericHelpers.yesbossDate(46000);
assert.equal(numericHelpers.yesbossDubaiDate(midnightSerial), "2026-12-14",
  "Excel midnight serials must retain the correct Dubai calendar day.");

const headerStart=source.indexOf("function yesbossHeaderKey(");
const headerEnd=source.indexOf("\nfunction yesbossCell",headerStart);
const headerKey=new Function(source.slice(headerStart,headerEnd)+"; return yesbossHeaderKey;")();
const statementStart=source.indexOf("function yesbossStatementRowsFromWorkbook(");
const statementEnd=source.indexOf("\nasync function yesbossReadStatement",statementStart);
assert.ok(statementStart>=0&&statementEnd>statementStart,"Multi-sheet finance statement reader must exist.");
const readWorkbook=new Function("yesbossHeaderKey",source.slice(statementStart,statementEnd)+"; return yesbossStatementRowsFromWorkbook;")(headerKey);
const workbook={SheetNames:["Cover","Fuel","Salik"],Sheets:{
  Cover:{matrix:[["Monthly statement"],["Generated for YESBOSS"]],rows:[]},
  Fuel:{matrix:[["Fuel Provider"],["Transaction Date","Total Amount","Plate Number"],["14/12/2026",125,"A123"]],rows:[{"Transaction Date":"14/12/2026","Total Amount":125,"Plate Number":"A123"}]},
  Salik:{matrix:[["Date","Amount","Plate Number"],["15/12/2026",4,"A123"]],rows:[{"Date":"15/12/2026","Amount":4,"Plate Number":"A123"}]}
}};
const statementRows=readWorkbook(workbook,{utils:{sheet_to_json:(sheet,opts)=>opts.header===1?sheet.matrix:sheet.rows}});
assert.equal(statementRows.length,2,"Finance import must combine statement rows from all valid worksheets.");
assert.equal(statementRows[1].Amount,4);
assert.throws(()=>readWorkbook({SheetNames:["Cover"],Sheets:{Cover:{matrix:[["Title"]],rows:[]}}},{utils:{sheet_to_json:(sheet,opts)=>opts.header===1?sheet.matrix:sheet.rows}}),/No transaction rows/);

const payrollMigration=readFileSync(new URL("../supabase/migrations/20261215200000_staff_payroll_payment_cap.sql",import.meta.url),"utf8");
const accessMigration=readFileSync(new URL("../supabase/migrations/20261215210000_restore_finance_fuel_table_access.sql",import.meta.url),"utf8");
assert.match(accessMigration,/grant select, insert, update, delete on table public\.finance_transactions to authenticated/i);
assert.match(accessMigration,/grant select, insert, update, delete on table public\.fuel_logs to authenticated/i);
assert.match(accessMigration,/revoke all privileges on table public\.finance_transactions, public\.fuel_logs from anon/i);
assert.match(accessMigration,/create policy fuel_logs_staff_update[\s\S]*using \(is_staff\(\)\)[\s\S]*with check \(is_staff\(\)\)/i);
assert.match(accessMigration,/create policy fuel_logs_staff_delete[\s\S]*using \(is_staff\(\)\)/i);
assert.match(payrollMigration,/amount_paid <= net_payable/,"Database must prevent staff payroll paid above net payable.");

assert.match(source, /fuelImports.*Promise\.all/);
assert.match(source, /fuel-import-/);
assert.ok(source.includes('db.from("expenses")'));
assert.match(source, /fuelFingerprint/);
assert.match(source, /maintenanceExpenseKeys/);
assert.match(source, /expenseRows/);
assert.match(source, /yesbossDubaiDate\(date\)/);
assert.match(source, /yesbossDubaiDate\(x\.transaction_at\)/);
assert.match(source, /getTime\(\) \+ 86400000/);
assert.match(source, /yesbossDubaiDateTime\(x\.transaction_at\)/);
console.log("YESBOSS finance amount, Dubai date, platform/Salik/fuel ledger tests passed.");

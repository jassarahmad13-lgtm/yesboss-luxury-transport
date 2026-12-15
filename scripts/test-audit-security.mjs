import assert from "node:assert/strict";
import fs from "node:fs";

const audit = fs.readFileSync("public/audit.js","utf8");
const migration = fs.readFileSync("supabase/migrations/20261215230000_extend_company_audit_coverage.sql","utf8");
const index = fs.readFileSync("public/index.html","utf8");

for (const table of ["profiles","driver_device_access","office_access_requests","finance_transactions","fuel_transactions"]) {
  assert.match(migration,new RegExp("on public\\\\."+table,"i"),"Audit trigger must cover "+table+".");
  assert.ok(audit.includes('"'+table+'"'),"Admin audit filter must include "+table+".");
}
assert.match(audit,/function redactAuditObject\(/,"Audit viewer must redact sensitive data.");
assert.match(audit,/password\|secret\|token\|api/,"Audit viewer must redact secrets and tokens.");
assert.match(audit,/function maskPhone\(/,"Audit viewer must mask phone numbers.");
assert.match(audit,/function maskEmail\(/,"Audit viewer must mask email addresses.");
assert.match(audit,/company_audit_log/,"Audit viewer must read the protected audit table.");
assert.match(audit,/role === "admin"/,"Audit viewer must be admin-only.");
assert.match(index,/audit\.js\?/,"Audit viewer script must be loaded.");
assert.match(migration,/company_audit_log_created_at_idx/,"Audit trail must have a time index.");
assert.match(migration,/company_audit_log_table_created_at_idx/,"Audit trail must have a module/time index.");
console.log("YESBOSS audit coverage and redaction checks passed.");

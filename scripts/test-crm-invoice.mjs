import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const finance = readFileSync(new URL("../public/finance.js", import.meta.url), "utf8");

// CRM must remain available to office staff and provide history/export workflows.
for (const marker of [
  'id="customerCRMCard"',
  'Customer CRM & Booking History',
  'id="crmHistoryPanel"',
  "loadCustomerCRM()",
  "exportCustomerCRM()",
  "customer_id"
]) {
  assert.ok(app.includes(marker), `Missing CRM contract: ${marker}`);
}

// Invoice and VAT workflows must remain role-gated and auditable.
for (const marker of [
  "function isYesbossInvoiceManager()",
  "async function loadCompanyBillingSettings()",
  "async function saveCompanyBillingSettings(event)",
  "async function loadInvoices()",
  "async function saveYesbossInvoice(event)",
  "async function updateInvoiceStatus(id,status)",
  "async function loadInvoiceAuditHistory(invoiceId)",
  "function printYesbossInvoice(id)",
  "function exportInvoices()",
  "invoiceVatRate",
  "invoiceVatAmount",
  "invoiceTotal"
]) {
  assert.ok(finance.includes(marker), `Missing invoice/VAT contract: ${marker}`);
}

assert.match(finance, /currentProfile\?\.role|currentProfile\.role/);
assert.ok(finance.includes("loadInvoiceAuditHistory"), "Invoice audit history must remain available.");
 
// Finance totals must include operational fuel and maintenance records, not only manual ledger rows.
for (const marker of [
  'db.from("fuel_logs").select',
  'db.from("maintenance_records").select',
  'category:"Fuel"',
  'category:"Vehicle maintenance"',
  '["bill","driver_payout","other","expense"]',
  "Do not enter the same fuel or maintenance payment again as a manual finance entry",
  "Promise.all([loadFleetCostLogs(),loadFinanceLedger(),loadFleetCompliance(),loadFleetPerformance()])"
]) {
  assert.ok((marker.startsWith("Do not enter") ? app : finance).includes(marker), `Finance ledger is missing operational cost integration: ${marker}`);
}
console.log("YESBOSS CRM and invoice/VAT contract tests passed.");

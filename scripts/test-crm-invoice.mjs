import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const finance = readFileSync(new URL("../public/finance.js", import.meta.url), "utf8");
const customer = readFileSync(new URL("../public/customer.js", import.meta.url), "utf8");
const reports = readFileSync(new URL("../public/finance-reports.js", import.meta.url), "utf8");
const crmIntegrity = readFileSync(new URL("../supabase/migrations/20261215220000_crm_request_and_invoice_ledger_integrity.sql", import.meta.url), "utf8");
const crmBookingLink = readFileSync(new URL("../supabase/migrations/20261216090000_link_customer_request_bookings_to_crm.sql", import.meta.url), "utf8");
const crmPhoneGuard = readFileSync(new URL("../supabase/migrations/20261216100000_guard_empty_phone_crm_match.sql", import.meta.url), "utf8");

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


const businessBoundsStart=app.indexOf("function yesbossBusinessPayrollBounds(");
const businessBoundsEnd=app.indexOf("\n\nasync function showDashboard",businessBoundsStart);
assert.ok(businessBoundsStart>=0&&businessBoundsEnd>businessBoundsStart,"Business report payroll date helper must exist.");
const businessBounds=new Function(app.slice(businessBoundsStart,businessBoundsEnd)+"; return yesbossBusinessPayrollBounds;")();
assert.deepEqual(businessBounds("2028-02-15","2028-02-20"),{start:"2028-02-01",end:"2028-02-29"});
assert.deepEqual(businessBounds("2026-12-15","2027-02-05"),{start:"2026-12-01",end:"2027-02-28"});
assert.equal(businessBounds("2028-13-01","2028-13-02"),null);
assert.match(app,/function yesbossOfficeDubaiDate\(\)/,"Office dashboards must use Dubai local dates.");
assert.match(app,/const today = yesbossOfficeDubaiDate\(\)/,"Today's booking counts must use Dubai time.");
assert.match(app,/\.gte\("pay_period", payrollBounds\.start\)\.lte\("pay_period", payrollBounds\.end\)/,"Driver payroll reports must include the full pay months touched by the selected range.");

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

assert.match(customer,/function yesbossCustomerDubaiToday\(\)/,"Customer booking dates must use Dubai local time.");
const customerTracking = readFileSync(new URL("../supabase/migrations/20261216130000_customer_booking_tracking_rpc.sql", import.meta.url), "utf8");
assert.match(customer,/db\.rpc\("yesboss_get_my_customer_bookings"\)/,"Customer portal must read operational booking status through a safe RPC.");
assert.match(customer,/linked_booking_id/,"Customer request history must link to its created booking.");
assert.match(customerTracking,/r\.customer_user_id = auth\.uid\(\)/,"Customer tracking must be scoped to the signed-in customer's own requests.");
assert.match(customerTracking,/booking_reference/,"Customer tracking must return the booking reference.");
const customerFunctionHardening = readFileSync(new URL("../supabase/migrations/20261216140000_harden_customer_rpc_search_path.sql", import.meta.url), "utf8");
assert.match(customerFunctionHardening,/yesboss_convert_customer_request_to_booking\(uuid\) set search_path to ''/i,"Security-definer conversion RPC must use an empty search path.");
assert.match(customerFunctionHardening,/yesboss_review_customer_booking_request\(uuid,text\) set search_path to ''/i,"Security-definer review RPC must use an empty search path.");

assert.doesNotMatch(customerTracking,/guest_phone|special_instructions|assigned_driver|assigned_by/,"Customer tracking must not expose private guest or internal dispatch fields.");

assert.match(customer,/Passenger count must be a whole number from 1 to 20/,"Customer ride requests must validate passenger bounds.");
assert.match(customer,/Choose a future pickup date and time in Dubai/,"Past pickup times must be rejected in Dubai time.");
assert.match(customer,/already have an active request for this same journey and time/,"Duplicate ride requests need a clear message.");
assert.doesNotMatch(customer,/\.eq\("guest_name",customer\.full_name\)/,"CRM history must not attach unrelated bookings by name alone.");
assert.match(customer,/samePhoneProfiles\.length === 1/,"Legacy phone matching must be disabled for shared CRM phone numbers.");
assert.match(customer,/Booking history could not be loaded/,"CRM must disclose booking-history query failures.");
assert.match(crmIntegrity,/customer_booking_requests_active_duplicate_key/,"Database must block duplicate active ride requests.");
assert.match(crmIntegrity,/yesboss_record_invoice_payment/,"Paid invoices must be posted to the cash ledger.");
assert.match(crmIntegrity,/finance_transactions_invoice_payment_ref_key/,"Invoice ledger posting must be idempotent.");
assert.match(crmBookingLink,/regexp_replace\(coalesce\(c\.phone/,"Customer request conversion must compare normalized phone numbers.");
assert.match(crmBookingLink,/if customer_match_count <> 1 then\s+matched_customer_id := null;/,"Customer request conversion must refuse ambiguous or missing CRM matches.");
assert.match(crmBookingLink,/customer_id/,"Converted bookings must retain a safe CRM customer link when uniquely matched.");
assert.ok(crmPhoneGuard.includes("between 5 and 30"),"CRM phone auto-linking must reject empty or malformed digit-only phone values.");
const requestWorkflow = readFileSync(new URL("../supabase/migrations/20261216110000_secure_customer_request_status_workflow.sql", import.meta.url), "utf8");
assert.match(customer,/db\.rpc\("yesboss_review_customer_booking_request"/,"Office request status changes must use the guarded database workflow.");
assert.match(customer,/function yesbossCustomerRequestStatusOptions\(item\)/,"Office UI must show only valid request status transitions.");
assert.match(customer,/item\.linked_booking_id \? \[item\.status\]/,"Converted requests must have their status selector locked to the linked booking state.");

assert.doesNotMatch(customer,/from\("customer_booking_requests"\)\s*\.update\(/,"The browser must not directly update customer request state.");
assert.match(requestWorkflow,/revoke update on table public\.customer_booking_requests from authenticated/i,"Direct authenticated table updates must be revoked.");
assert.match(requestWorkflow,/security definer/i,"Request review must be performed by a guarded database function.");
assert.match(requestWorkflow,/pending.*contacted.*confirmed/s,"Request state transitions must be explicitly constrained.");
assert.match(requestWorkflow,/linked_booking_id is not null/i,"A request already converted to a booking must not be changed independently.");

assert.match(crmBookingLink,/customer_match_count integer := 0/,"CRM match count must default safely when no customer exists.");
assert.match(reports,/Paid invoice receipts appear in ledger cash income/,"Finance reports must explain invoice-to-ledger reconciliation.");
console.log("YESBOSS CRM, customer request and invoice/VAT integration tests passed.");

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../public/invoice-management.js", import.meta.url), "utf8");
assert.match(source, /\["admin", "manager"\]/, "Invoice register must be limited to Admin and Manager.");
assert.match(source, /isAdmin\(\)/, "Company billing identity must be Admin-editable only.");
assert.match(source, /supplier_legal_name:/, "Supplier details must be snapshotted onto each invoice.");
assert.match(source, /vat_amount: totals\.vat, total_amount: totals\.total/);
assert.match(source, /status: "draft"/, "New invoices must begin as drafts.");
assert.match(source, /\.eq\("status", "draft"\)/, "Only drafts may be edited.");
assert.match(source, /row\.status === "draft"/, "Only draft invoices may be edited or issued.");
assert.match(source, /row\.status === "sent"/, "Only sent invoices may be marked paid.");
assert.match(source, /invoice_number: panel\.querySelector\("#invoiceNumber"\)\.value\.trim\(\)/, "Saved invoice number must match the number displayed in the form.");
assert.match(source, /\.eq\("status", row\.status\)\.select\("id,status"\)/, "Status transitions must use a compare-and-set guard.");
assert.match(source, /invoice_events/, "Invoice audit history must be available.");
assert.match(source, /db\.from\("bookings"\)/, "Invoice form must load existing bookings.");
assert.match(source, /booking_id: panel\.querySelector\("#invoiceBooking"\)\.value \|\| null/, "Invoice must preserve the related booking reference.");
assert.match(source, /function fillBooking\(/, "Selecting a booking must prefill guest details.");
assert.match(source, /payload\.payment_method = panel\.querySelector\("#invoiceSettlementMethod"\)\.value/);
assert.match(source, /transition\(row, "paid"\)/, "The paid status transition must be wired to the settlement workflow.");
assert.match(source, /MAX_INVOICES = 5000/);
assert.match(source, /\.range\(MAX_INVOICES, MAX_INVOICES\)/);
assert.match(source, /function csvCell\(/);
assert.match(source, /if \(\/\^\[\\s\\u0000-\\u001f\]\*\[=\+@-\]\/\.test\(text\)\)/);
assert.doesNotMatch(source, /\.delete\(\)/, "Invoices must be voided, never deleted.");

console.log("YESBOSS invoice VAT, lifecycle, payment, audit and CSV safety checks passed.");

assert.match(source,/gross_subtotal: totals\.grossSubtotal/,"Invoice must preserve fare before discount.");
assert.match(source,/discount_code: panel\.querySelector\("#invoicePromoCode"\)/,"Invoice must store the verified promo code.");
assert.match(source,/yesboss_preview_customer_promo_discount/,"Invoice form must preview only office-approved promo applications.");
assert.match(source,/promoPreviewKey !== expectedPromoKey/,"Invoice must re-verify a promo after booking or fare changes.");
assert.match(source,/invoiceDiscountAmount/,"Invoice totals must show the promo discount separately.");
assert.match(source,/gross_subtotal,discount_code,discount_amount/,"Invoice register must load promo discount fields.");
console.log("YESBOSS invoice promo discount checks passed.");

assert.match(source,/yesboss_preview_customer_promo_discount/,"Invoice form must verify an approved promo against its linked booking.");
assert.match(source,/gross_subtotal: totals\.grossSubtotal/,"Invoice must preserve gross fare separately from the discounted subtotal.");
assert.match(source,/discount_code: panel\.querySelector\("#invoicePromoCode"\)/,"Invoice must store the approved promo code.");
assert.match(source,/promoPreviewKey !== expectedPromoKey/,"Invoice must re-verify promo after fare or booking edits.");
const promoLinkMigration = readFileSync(new URL("../supabase/migrations/20261225232000_customer_promo_invoice_trigger_fix.sql", import.meta.url), "utf8");
assert.ok(promoLinkMigration.includes("create trigger invoices_link_customer_promo_application"), "Database must link approved promo application to its invoice.");
console.log("YESBOSS approved invoice promo workflow checks passed.");

const triggerPrivilegeMigration = readFileSync(new URL("../supabase/migrations/20261226032200_lock_down_invoice_promo_trigger_functions.sql", import.meta.url), "utf8");
assert.match(triggerPrivilegeMigration, /revoke all on function public\.yesboss_apply_invoice_promo_discount\(\) from public, anon, authenticated/i,
  "Invoice discount trigger helper must not be callable directly through the client API.");
assert.match(triggerPrivilegeMigration, /revoke all on function public\.yesboss_link_invoice_promo_application\(\) from public, anon, authenticated/i,
  "Invoice promo-link trigger helper must not be callable directly through the client API.");
console.log("YESBOSS invoice promo trigger RPC privilege checks passed.");

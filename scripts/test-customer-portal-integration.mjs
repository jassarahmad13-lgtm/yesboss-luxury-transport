import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const customer = readFileSync(new URL("../public/customer.js", import.meta.url), "utf8");
const crm = readFileSync(new URL("../public/customer-crm.js", import.meta.url), "utf8");
const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");

assert.match(app, /if\s*\(role\s*===\s*["']customer["']\)[\s\S]*?showCustomerDashboard\(profile\)/,
  "Authenticated customer role must route to its portal.");
assert.match(customer, /async function showCustomerDashboard\(profile\)/,
  "Customer dashboard implementation must exist.");
assert.match(html, /app\.js[^>]*defer[^>]*>[\s\S]*customer\.js[^>]*defer/,
  "Customer portal must load after app.js so shared auth globals are initialized first.");
for (const globalName of ["appHeader", "escapeText", "logoutUser", "currentUser", "currentProfile", "db"]) {
  assert.ok(app.includes(globalName), "Main app must provide shared global " + globalName + ".");
}
for (const rpc of ["yesboss_get_my_customer_bookings", "yesboss_review_customer_booking_request", "yesboss_convert_customer_request_to_booking"]) {
  assert.ok(customer.includes(rpc), "Customer module must retain expected RPC " + rpc + ".");
}
assert.match(customer, /\.eq\(["']customer_user_id["'],\s*currentUser\.id\)/,
  "Customer request history must be scoped to the authenticated user.");
assert.match(customer, /currentProfile\?\.role[\s\S]*?["']customer["']/,
  "Ride requests must be guarded by the customer role.");
const liveLocationMigration = readFileSync(new URL("../supabase/migrations/20261224020000_yesboss_customer_live_location_in_own_booking_progress.sql", import.meta.url), "utf8");
assert.match(liveLocationMigration, /SECURITY DEFINER/i, "Customer live location must be returned through a guarded server-side function.");
assert.match(liveLocationMigration, /p\.role = 'customer'[\s\S]*?p\.is_active = true/i, "Only active customer accounts may retrieve live location.");
assert.match(liveLocationMigration, /r\.customer_user_id = v_user_id[\s\S]*?r\.linked_booking_id IS NOT NULL/i, "Customer location must be scoped to the customer's own linked booking.");
assert.match(liveLocationMigration, /l\.sharing_active = true[\s\S]*?l\.recorded_at >= now\(\) - interval '15 minutes'/i, "Only fresh, actively shared driver locations may be returned.");
assert.match(liveLocationMigration, /l\.driver_user_id = b\.assigned_driver/i, "Location must belong to the driver assigned to that booking.");
assert.match(liveLocationMigration, /b\.status IN \('accepted','arrived','guest_received'\)/i, "Customer live location must only appear during an active trip.");
assert.match(liveLocationMigration, /REVOKE ALL ON FUNCTION public\.yesboss_get_my_customer_bookings\(\) FROM PUBLIC/i, "Public users must not execute the customer progress RPC.");
assert.match(liveLocationMigration, /REVOKE ALL ON FUNCTION public\.yesboss_get_my_customer_bookings\(\) FROM anon/i, "Anonymous users must not execute the customer progress RPC.");
assert.match(liveLocationMigration, /GRANT EXECUTE ON FUNCTION public\.yesboss_get_my_customer_bookings\(\) TO authenticated/i, "Only authenticated users receive execute permission, with customer role verified inside the function.");
assert.match(customer, /live_latitude[\s\S]*?live_longitude[\s\S]*?live_recorded_at/, "Customer portal must consume the scoped live-location fields.");
assert.match(customer, /VIEW DRIVER ROUTE \+ ETA IN MAPS/, "Customer journey must expose a route/ETA map link only when a fresh location exists.");
assert.match(customer, /window\.setInterval\(refreshCustomerIfVisible, 30000\)/, "Customer journey must refresh location and trip progress every 30 seconds.");
assert.match(customer, /document\.hidden/, "Customer auto-refresh must pause in the background.");
assert.ok(customer.includes('id="customerRideService"') && customer.includes('item_type === "service"'), "Customer booking service type selector must load company-managed service types.");
assert.match(customer,/item_type === "service"/,"Customer booking must render company-managed service type options.");
assert.match(customer, /customerRideReturnDate[\s\S]*?customerRideReturnTime/, "Customer booking must capture optional return journey details.");
assert.match(customer, /customerRideHours[\s\S]*?Requested chauffeur duration/, "Hourly bookings must capture the requested duration.");
assert.match(customer, /customerRideFlight[\s\S]*?Flight number:/, "Airport bookings must capture flight details.");
assert.match(customer, /customerRideStops[\s\S]*?Additional stops:/, "Multi-stop bookings must capture stop details.");
assert.match(customer, /Return date cannot be earlier than the pickup date/, "Return date validation must reject earlier dates.");
assert.ok(customer.includes('data-trip-filter="upcoming"') && customer.includes('data-trip-filter="active"') && customer.includes('data-trip-filter="past"'), "Customer trips must be filterable by upcoming, active and past journeys.");
assert.match(customer, /data-trip-category=/, "Each customer journey card must carry its derived category.");
assert.match(customer, /yesbossCustomerDubaiToday\(\)/, "Customer trip date grouping must use Dubai local date.");
assert.match(customer, /customer-trip-filter-empty/, "Customer trip filters must show a clear empty state.");
assert.match(customer,/yesboss_customer_portal_invoices/,"Customer billing must use the guarded invoice RPC.");
assert.match(customer,/yesboss_customer_support_contact/,"Customer support must use the guarded contact RPC.");
assert.match(customer,/PRINT \/ SAVE RECEIPT/,"Paid invoices must offer a printable payment receipt.");
assert.match(customer,/Payment has not been recorded as received/,"Unpaid invoices must not be presented as receipts.");
assert.match(customer,/data-customer-view="billing"/,"Customer dashboard must expose Billing.");
assert.match(customer,/data-customer-view="support"/,"Customer dashboard must expose Support.");
assert.ok(customer.includes("YESBOSS Service Packages") && customer.includes('id="ybCustomerPackageOptions"'), "Customer booking must render the company-managed service package selector.");
assert.ok(customer.includes('item_type === "package"') && customer.includes("yesboss_service_catalog"), "Customer booking must load company-managed packages from the catalogue.");
assert.ok(customer.includes("YESBOSS service package:") && customer.includes("selectedPackageRow?.name"),"Selected service package must be included in the office-visible ride request notes.");
assert.ok(customer.includes('input[name="customerRideExtra"]:checked') && customer.includes('"Requested extras: "'),"Selected ride extras must be included in the office-visible ride request notes.");
assert.match(customer,/preferred model is subject to fleet availability[\s\S]*?confirm the vehicle and final fare/,"The customer UI must keep vehicle selection subject to fleet availability and office confirmation.");
assert.match(customer,/yesboss_service_catalog/,"Customer package selection must load the company-managed service catalogue.");
assert.match(customer,/loadYesbossCustomerServiceCatalog/,"Customer booking must render company-managed packages and extras.");
assert.match(customer,/Price on request/,"Packages without a company-set price must be clearly quote-only.");
assert.match(customer,/Package price:/,"The selected package and its company-set price or quote status must be recorded in the request.");
assert.match(customer,/ybCustomerPriceSummary/,"Customer booking must show a company-priced estimate or quote-required state.");
assert.match(customer,/updateYesbossCustomerPriceSummary/,"Customer estimate must update when the service, package or extras change.");

assert.match(customer,/const multiplier=hourly&&item\.row===service&&validDuration\?duration:1/,
  "Hourly chauffeur estimates must multiply the company hourly rate by the selected duration.");
assert.match(customer,/yb-price-breakdown[\s\S]*?yb-price-total/,
  "Customer fare estimates must show a clear line-item breakdown and total.");
assert.match(customer,/Return journey requested[\s\S]*?return fare is not included in this estimate/,
  "Return-trip pricing must be disclosed separately rather than misleadingly included in a one-way estimate.");
assert.match(customer,/customerRideHours[\s\S]*?addEventListener\("change",updateYesbossCustomerPriceSummary\)/,
  "Hourly fare estimates must refresh when the customer changes the duration.");
assert.match(customer,/customerRideReturnDate[\s\S]*?addEventListener\("change",updateYesbossCustomerPriceSummary\)/,
  "Return fare disclosure must refresh when the customer adds or removes a return date.");

assert.match(customer,/Booking Services, Packages & Pricing/,"Office must have a company service catalogue and pricing manager.");
assert.ok(customer.includes("function yesbossRenderCustomerRequestServiceSummary") && customer.includes('["Requested extras:","Optional extras"]') && customer.includes('["Package price:","Package price"]'),"Office request inbox must show a structured package, price and extras breakdown.");
assert.ok(app.includes("function renderYesbossBookingServiceDetails") && app.includes("Optional extras") && app.includes("Selected package"),"Operational booking details must display the service package and optional extras.");
assert.match(app,/renderYesbossBookingServiceDetails\(booking\.special_instructions\)/,"Office and driver booking cards must show the customer request service details copied into the booking.");
assert.match(customer,/saveYesbossCatalogItem/,"Office must be able to add and edit service packages and extras.");
assert.match(customer,/price_mode:mode,price_amount:mode==="fixed"\?amount:null/,"Company pricing must support fixed prices or no price.");



console.log("YESBOSS customer portal integration checks passed.");

const operations = readFileSync(new URL("../public/operations.js", import.meta.url), "utf8");
const audit = readFileSync(new URL("../public/audit.js", import.meta.url), "utf8");
for (const htmlFile of ["../index.html", "../public/index.html"]) {
  const entry = readFileSync(new URL(htmlFile, import.meta.url), "utf8");
  assert.match(entry, /customer\.js[^>]*defer[^>]*>[\s\S]*operations\.js[^>]*defer[^>]*>[\s\S]*audit\.js[^>]*defer/,
    "Both web entrypoints must load customer, operations, then audit modules.");
}
assert.match(operations, /function\s+isYesbossOffice|isYesbossOffice\(\)/,
  "Operations dashboard must enforce office access.");
assert.match(operations, /db\.from\(["']maintenance_records["']\)/,
  "Operations dashboard must read existing maintenance records.");
assert.match(audit, /function isAdmin\(\)[\s\S]*?currentProfile\.role === ["']admin["']/,
  "Audit UI must be restricted to active administrators.");
assert.match(audit, /company_audit_log/,
  "Audit UI must read the existing audit log.");
assert.match(audit, /redactAuditObject|maskPhone|maskEmail/,
  "Audit details must redact sensitive fields before display.");
console.log("YESBOSS customer, operations and audit integration checks passed.");

const photoUploadStart = app.indexOf("async function uploadBookingPhoto(bookingId) {");
const photoUploadEnd = app.indexOf("\nasync function loadBookingPhotoGallery", photoUploadStart);
assert.ok(photoUploadEnd > photoUploadStart, "Booking photo upload handler must exist.");
const photoUpload = app.slice(photoUploadStart, photoUploadEnd);
assert.match(photoUpload, /if\s*\(recordError\)[\s\S]*?db\.storage[\s\S]*?\.remove\(\[filePath\]\)/,
  "If the booking photo metadata insert fails, remove the uploaded storage object.");
assert.match(photoUpload, /cleanupError[\s\S]*?Temporary file cleanup also failed/,
  "Report cleanup failures rather than silently leaving an orphaned file.");
console.log("YESBOSS booking photo orphan-cleanup checks passed.");

assert.match(customer, /let yesbossCustomerRequestLoadVersion = 0/, "Customer history loads must have a monotonic request version.");
assert.match(customer, /loadVersion !== yesbossCustomerRequestLoadVersion/, "Stale history responses must not overwrite a newer customer view.");
assert.match(customer, /\.order\("created_at", \{ ascending: false \}\)\.limit\(100\)/, "Customer history must have a bounded page size.");

assert.match(customer, /loadVersion === yesbossCustomerRequestLoadVersion && target\.isConnected/, "Stale failures must not replace the latest customer history state.");

const rootCustomer = readFileSync(new URL("../customer.js", import.meta.url), "utf8");

assert.equal(rootCustomer, customer, "Root and served customer modules must stay in sync.");
assert.equal(readFileSync(new URL("../brand-theme.css", import.meta.url), "utf8"),
  readFileSync(new URL("../public/brand-theme.css", import.meta.url), "utf8"),
  "Root and served customer styles must stay in sync.");
assert.match(customer, /data-customer-view="reviews"/, "Customer dashboard must expose Reviews & Ratings.");
assert.match(customer, /data-customer-view="packages"/, "Customer dashboard must expose the dedicated packages category.");
assert.match(customer, /data-customer-view="saved"/, "Customer dashboard must expose Saved Places as a category.");
assert.match(customer, /data-customer-view="preferences"/, "Customer dashboard must expose Ride Preferences as a category.");
assert.match(customer, /async function loadCustomerReviews\(\)/, "Customer must be able to load completed journeys for review.");
assert.match(customer, /yesboss_customer_reviewable_trips/, "Reviews must be loaded through the ownership-checked RPC.");
assert.match(customer, /yesboss_submit_customer_review/, "Customer rating must be submitted through the guarded RPC.");
assert.match(customer, /data-review-rating=/, "Customer review form must offer a star rating.");
assert.match(customer, /data-review-text=/, "Customer review form must support optional written feedback.");
assert.match(customer, /customerViewPanel/, "Opening a category must activate its dedicated visual panel.");
const reviewsMigration = readFileSync(new URL("../supabase/migrations/20261225213000_customer_booking_reviews_and_ratings.sql", import.meta.url), "utf8");
assert.match(reviewsMigration, /unique \(booking_id\)/i, "A completed booking may only receive one customer review.");
assert.match(reviewsMigration, /b\.status = 'completed'/i, "Only completed bookings may be reviewed.");
assert.match(reviewsMigration, /cbr\.customer_user_id = v_user_id/i, "Review RPC must verify that the booking belongs to the customer.");
assert.match(reviewsMigration, /p\.role = 'customer'[\s\S]*?p\.is_active is true/i, "Only active customer accounts may submit reviews.");
assert.match(reviewsMigration, /REVOKE ALL ON FUNCTION public\.yesboss_submit_customer_review[\s\S]*?FROM public, anon/i, "Anonymous and public roles must not submit customer reviews.");
assert.match(reviewsMigration, /GRANT EXECUTE ON FUNCTION public\.yesboss_submit_customer_review[\s\S]*?TO authenticated/i, "Only authenticated users may invoke the review RPC.");

assert.match(customer, /let yesbossOfficeCustomerRequestLoadVersion = 0/,
  "Office customer-request refreshes must use a monotonic request version.");
assert.match(customer, /requestVersion !== yesbossOfficeCustomerRequestLoadVersion/,
  "Older office customer-request responses must not overwrite newer refreshes.");
assert.match(customer, /!target\.isConnected \|\| !message\.isConnected/,
  "Office customer-request loads must ignore removed dashboard views.");
assert.match(customer, /Could not load customer requests\. Please retry\./,
  "Office customer-request load failures must provide a recoverable message.");
assert.match(customer, /Could not save request status\. Check your connection and retry\./,
  "Office request status network failures must be handled without an unhandled rejection.");
assert.match(customer, /Could not create booking:/,
  "Customer-request conversion failures must be handled and leave retry available.");
console.log("YESBOSS office customer-request race and recovery checks passed.");

assert.match(customer, /let yesbossCRMCustomerLoadVersion = 0/,
  "Customer CRM refreshes must use a monotonic request version.");
assert.match(customer, /requestVersion !== yesbossCRMCustomerLoadVersion/,
  "Older CRM customer or booking responses must not overwrite the newest refresh.");
assert.match(customer, /!rows\.isConnected \|\| !message\.isConnected/,
  "CRM loads must ignore responses after the CRM view is removed.");
assert.match(customer, /Could not load customer CRM\. Please retry\./,
  "CRM network failures must render a recoverable message.");
console.log("YESBOSS customer CRM refresh race and recovery checks passed.");

assert.match(customer, /let yesbossCRMSaveInProgress = false/,
  "CRM customer saves must prevent duplicate in-flight submissions.");
assert.match(customer, /finally \{[\s\S]*?yesbossCRMSaveInProgress = false/,
  "CRM save controls must recover after success or network failure.");
assert.match(customer, /Customer save failed\. Check your connection and retry\./,
  "CRM save network failures must show a recoverable message.");
assert.match(customer, /let yesbossCRMHistoryLoadVersion = 0/,
  "CRM booking-history requests must use a monotonic request version.");
assert.match(customer, /requestVersion !== yesbossCRMHistoryLoadVersion/,
  "Older CRM history responses must not replace a newer selected customer's history.");
assert.match(customer, /History could not be loaded\. Please retry\./,
  "CRM booking-history failures must show a recoverable message.");
console.log("YESBOSS CRM save and booking-history recovery checks passed.");

assert.match(customer, /const yesbossCRMArchiveInProgress = new Set\(\)/,
  "CRM archive and restore actions must prevent duplicate in-flight updates per customer.");
assert.match(customer, /yesbossCRMArchiveInProgress\.has\(id\)/,
  "Repeated archive clicks must be ignored while the same customer is updating.");
assert.match(customer, /Could not update this customer\. Check your connection and retry\./,
  "CRM archive network failures must show a recoverable message.");
console.log("YESBOSS CRM archive action safety checks passed.");

assert.match(customer, /maps\.google\.com\/maps\?q=/, "Customer journey must display an embedded map when a fresh driver location is available.");
assert.match(customer, /title="Your driver live location"/, "Customer live map must have an accessible title.");

const billingMigration = readFileSync(new URL("../supabase/migrations/20261225154807_customer_billing_and_support_portal.sql", import.meta.url), "utf8");
assert.ok(billingMigration.includes("to_jsonb(p)->>'mobile'"), "Invoice matching must use the actual profiles.mobile column.");

assert.ok(billingMigration.includes("Shared phone numbers are ambiguous"), "Ambiguous CRM phone matches must fail closed.");


const customerPreferencesMigration = readFileSync(new URL("../supabase/migrations/20261225170000_customer_preferences_and_saved_places.sql", import.meta.url), "utf8");
for (const table of ["customer_portal_preferences","customer_saved_places"]) {
  assert.ok(customerPreferencesMigration.includes("create table if not exists public." + table), table + " table must be created.");
  assert.ok(customerPreferencesMigration.includes("alter table public." + table + " enable row level security"), table + " must have RLS enabled.");
}
assert.ok(customerPreferencesMigration.includes("grant select, insert, update, delete on public.customer_portal_preferences, public.customer_saved_places to authenticated"), "Customer-owned tables must only grant authenticated CRUD.");
assert.ok(customerPreferencesMigration.includes("user_id = (select auth.uid())"), "Customer-owned data must be scoped to the signed-in user.");
assert.ok(customerPreferencesMigration.includes("p.role='customer' and p.is_active=true"), "Only active customer profiles may use customer-owned preferences and places.");
assert.match(customer, /customer_portal_preferences/, "Customer portal must load and save preferences.");
assert.match(customer, /customer_saved_places/, "Customer portal must manage saved places.");
assert.match(customer, /saveCustomerPreferences/, "Customer portal must expose preference saving.");
assert.match(customer, /saveCustomerSavedPlace/, "Customer portal must expose saved-place creation.");
assert.match(customer, /handleCustomerSavedPlaceAction/, "Customer portal must expose saved-place use and delete actions.");
assert.match(customer, /data-customer-place-use="pickup"/, "Saved places must be reusable as pickup locations.");
assert.match(customer, /data-customer-place-use="dropoff"/, "Saved places must be reusable as drop-off locations.");
assert.ok(customer.includes("if(bookingPassengers) bookingPassengers.value=String(data?.default_passengers || 1);"), "Saved passenger preference must prefill future ride requests.");
console.log("YESBOSS customer preferences and saved places checks passed.");


const corporateMigration = readFileSync(new URL("../supabase/migrations/20261225173000_customer_corporate_account_requests.sql", import.meta.url), "utf8");
assert.ok(corporateMigration.includes("create table if not exists public.customer_corporate_account_requests"), "Corporate application table must be created.");
assert.ok(corporateMigration.includes("enable row level security"), "Corporate applications must have RLS enabled.");
assert.ok(corporateMigration.includes("customer_user_id=(select auth.uid())"), "Customer can submit only for their own account.");
assert.ok(corporateMigration.includes("status='pending' and reviewed_by is null and reviewed_at is null"), "Customer submissions must start pending and cannot self-approve.");
assert.ok(corporateMigration.includes("public.is_staff()"), "Only staff may review corporate applications.");
assert.ok(corporateMigration.includes("revoke all on public.customer_corporate_account_requests from public, anon"), "Anonymous access must be revoked.");
assert.match(customer, /customer_corporate_account_requests/, "Customer portal must load and submit corporate applications.");
assert.match(customer, /submitCustomerCorporateRequest/, "Corporate application form must be wired.");
assert.match(customer, /loadCustomerCorporateRequests/, "Corporate application history must be shown.");
assert.match(customer, /office approval is required before account activation/i, "Customer must be told that submission is not account activation.");
assert.match(customer, /Corporate booking access is not active yet/i, "An approved application must not be presented as an activated corporate booking account.");
assert.match(customer, /Application approved — setup pending/, "Approved corporate requests must clearly show that company setup remains pending.");
const corporateActivationMigration = readFileSync(new URL("../supabase/migrations/20261231100000_corporate_account_activation_foundation.sql", import.meta.url), "utf8");
const corporateTeamMigration = readFileSync(new URL("../supabase/migrations/20270101090000_corporate_team_management.sql", import.meta.url), "utf8");
assert.match(corporateActivationMigration, /create table if not exists public\.corporate_accounts/i);
assert.match(corporateActivationMigration, /create table if not exists public\.corporate_account_members/i);
assert.match(corporateActivationMigration, /enable row level security/i);
assert.match(corporateActivationMigration, /corporate_accounts_read_member_or_staff[\s\S]*?corporate_account_members m/i);
assert.match(corporateActivationMigration, /corporate_members_read_self_or_staff[\s\S]*?user_id=\(select auth\.uid\(\)\)/i);
assert.match(corporateActivationMigration, /corporate_members_staff_insert[\s\S]*?with check \(public\.is_staff\(\)\)/i);
assert.doesNotMatch(corporateActivationMigration, /invoice|payment_link|payment_method|billing_cycle/i);
assert.match(corporateActivationMigration, /p\.role in \('admin','manager'\) and p\.is_active is true/i);
assert.match(corporateActivationMigration, /language plpgsql\s+security invoker\s+set search_path = ''/i);
assert.doesNotMatch(corporateActivationMigration.slice(0, corporateActivationMigration.indexOf("create or replace function public.yesboss_convert_customer_request_to_booking")), /security definer/i);
assert.match(corporateActivationMigration, /add column if not exists corporate_account_id uuid[\s\S]*?references public\.corporate_accounts/i);
assert.match(corporateActivationMigration, /customer_requests_read_corporate_members/i);
assert.match(corporateActivationMigration, /member_role in \('company_admin','booker'\)/i);
assert.match(corporateActivationMigration, /bookings_read_corporate_members/i);
assert.match(corporateActivationMigration, /req\.corporate_account_id[\s\S]*?corporate_account_id\s*\)/i);
assert.match(corporateActivationMigration, /Only active YESBOSS office staff can convert customer requests/i);

assert.match(corporateActivationMigration, /v_request\.status <> 'approved'/i);
assert.match(corporateActivationMigration, /v_request\.customer_user_id,'company_admin','active'/i);
assert.match(corporateActivationMigration, /revoke all on function public\.yesboss_activate_corporate_account\(uuid\) from public,anon/i);
assert.match(crm, /data-corporate-activate/);
assert.match(crm, /yesboss_activate_corporate_account/);
assert.match(customer, /corporate_account_members/);
assert.match(customer, /Corporate workspace/);
assert.match(customer, /Company booking requests/);
assert.match(customer, /data-corporate-booking-form/);
assert.match(customer, /submitCustomerCorporateBookingRequest/);
assert.match(customer, /corporate_account_id:accountId/);
assert.match(customer, /member_role/);
assert.match(corporateActivationMigration, /customer_requests_read_corporate_members[\s\S]*?a\.status='active'/i);
assert.match(corporateActivationMigration, /member_role in \('company_admin','booker'\)/i);
assert.match(customer, /corporate_accounts\(id,company_name,status,activated_at\)/);
assert.match(customer, /\.eq\("corporate_account_id",account\.id\)/);
assert.match(customer, /Confirmed company journeys/);
assert.match(customer, /yesboss_corporate_team_list/);
assert.match(customer, /yesboss_corporate_team_add/);
assert.match(customer, /yesboss_corporate_team_update_member/);
assert.match(customer, /data-team-add/);
assert.match(customer, /data-team-update/);
assert.match(customer, /At least one active Company Admin must remain/);
assert.match(corporateTeamMigration, /yesboss_corporate_team_list[\s\S]*?security definer[\s\S]*?set search_path = ''/i);
assert.match(corporateTeamMigration, /yesboss_corporate_team_add[\s\S]*?auth\.users[\s\S]*?profile\.role='customer'[\s\S]*?profile\.is_active is true/i);
assert.match(corporateTeamMigration, /yesboss_corporate_team_update_member[\s\S]*?You cannot change your own Company Admin access/i);
assert.match(corporateTeamMigration, /A company must keep at least one active Company Admin/i);
assert.match(corporateTeamMigration, /revoke all on function public\.yesboss_corporate_team_add\(uuid,text,text\) from public,anon/i);
assert.doesNotMatch(corporateTeamMigration, /invoice|payment_link|payment_method|billing_cycle/i);
console.log("YESBOSS corporate account activation, tenant journey overview and membership security checks passed.");

console.log("YESBOSS customer corporate account checks passed.");


const customerChangeMigration = readFileSync(new URL("../supabase/migrations/20261225203000_customer_booking_change_requests.sql", import.meta.url), "utf8");
assert.ok(customerChangeMigration.includes("customer_booking_change_requests"), "Customer booking change request table must exist.");
assert.ok(customerChangeMigration.includes("enable row level security"), "Booking change requests must have RLS enabled.");
const customerChangePolicyFix = readFileSync(new URL("../supabase/migrations/20261225204500_customer_booking_change_request_policy_fix.sql", import.meta.url), "utf8");
assert.ok(customerChangePolicyFix.includes("p.role = 'customer' and p.is_active = true"), "Only active customers may submit booking change requests.");
assert.ok(customerChangePolicyFix.includes("r.linked_booking_id = booking_id"), "Customers may request changes only for their own linked bookings.");
assert.ok(!customerChangePolicyFix.includes("join public.bookings"), "Customer ownership checks must not depend on reading operational bookings directly.");
assert.ok(customerChangeMigration.includes("create unique index if not exists customer_booking_change_requests_one_pending_per_booking"), "Only one pending change request may exist per booking.");
assert.ok(customerChangeMigration.includes("yesboss_review_customer_booking_change_request"), "Office review must use a guarded server-side RPC.");
assert.ok(customerChangeMigration.includes("update public.bookings set status = 'cancelled'"), "Approved cancellation must update the operational booking.");
assert.ok(customerChangeMigration.includes("booking_date = v_request.requested_booking_date"), "Approved reschedule must update the operational pickup date.");
assert.ok(customerChangeMigration.includes("pickup_time = v_request.requested_pickup_time"), "Approved reschedule must update the operational pickup time.");
assert.ok(customerChangeMigration.includes("public.is_staff()"), "Only staff may approve or decline booking change requests.");
assert.match(customer, /customer_booking_change_requests/, "Customer portal must load booking change request history.");
assert.match(customer, /data-customer-change-form/, "Customer portal must provide cancellation and reschedule request forms.");
assert.match(customer, /The YESBOSS office must approve it before the booking changes/, "Customer must be told changes require office approval.");
assert.match(customer, /loadCustomerBookingChangeRequests/, "Office must have a booking change request inbox.");
assert.match(customer, /yesboss_review_customer_booking_change_request/, "Office approval must call the secure review RPC.");
console.log("YESBOSS customer cancellation and reschedule workflow checks passed.");

assert.match(customer, /data-customer-view="airport"/, "Airport Transfer category must open the booking form with the airport service selected.");

assert.match(customer, /ensureYesbossOfficeReviewsManager\(\)/, "Office dashboard must initialize its customer review inbox.");
assert.match(customer, /yesboss_office_customer_reviews/, "Office review inbox must load feedback through the staff-guarded RPC.");
assert.match(customer, /Customer Reviews & Ratings/, "Office users must be able to inspect customer ratings and written feedback.");
const officeReviewsMigration = readFileSync(new URL("../supabase/migrations/20261225220000_office_customer_review_inbox.sql", import.meta.url), "utf8");
assert.match(officeReviewsMigration, /p\.role in \('admin','manager','office'\)[\s\S]*?p\.is_active is true/i, "Only active office roles may read customer reviews.");
assert.match(officeReviewsMigration, /REVOKE ALL ON FUNCTION public\.yesboss_office_customer_reviews\(\) FROM public, anon/i, "Public and anonymous users must not execute the office review RPC.");


assert.ok(customer.includes('data-customer-rebook='), "Completed customer journeys must expose a rebook action.");
assert.ok(customer.includes("function handleCustomerRebook(requestId)"), "Rebooking must prefill a new request from a completed journey.");
assert.ok(customer.includes("window.yesbossCustomerRebookSource = new Map"), "Rebooking must use ownership-filtered customer request history.");
assert.ok(customer.includes("Please choose your new date and time"), "Rebooking must require customer review before a new request.");
assert.ok(customer.includes('data-category-art="plane"'), "Customer category cards must include image artwork.");
assert.ok(customer.includes('data-category-art="billing"'), "Customer categories must have distinct artwork.");
assert.ok(customer.includes("selectedPanel.dataset.customerViewPanel = view"), "Category panels must carry their own visual theme.");
const customerTheme = readFileSync(new URL("../public/brand-theme.css", import.meta.url), "utf8");
assert.ok(customerTheme.includes('data-category-art="plane"]:after'), "Airport category must use dedicated imagery.");
assert.ok(customerTheme.includes('data-customer-view-panel="billing"'), "Billing panel must have a distinct palette.");

const promoMigration = readFileSync(new URL("../supabase/migrations/20261225230000_customer_promo_codes_and_applications.sql", import.meta.url), "utf8");
for (const table of ["customer_promo_codes","customer_promo_applications"]) {
  assert.ok(promoMigration.includes("create table if not exists public." + table), table + " must exist.");
  assert.ok(promoMigration.includes("alter table public." + table + " enable row level security"), table + " must have RLS enabled.");
}
assert.ok(promoMigration.includes("yesboss_validate_customer_promo_code"), "Customer promo validation must be server-side.");
assert.ok(promoMigration.includes("yesboss_apply_customer_promo_code"), "Promo applications must be created through a guarded RPC.");
assert.ok(promoMigration.includes("yesboss_review_customer_promo_application"), "Only office staff may review promo applications.");
assert.ok(promoMigration.includes("public.is_staff()"), "Promo administration must be restricted to active staff.");
assert.match(customer,/validateCustomerPromoCode\(\)/,"Customer must be able to check a promo code.");
assert.match(customer,/yesboss_apply_customer_promo_code/,"Customer promo code must be attached to the saved ride request.");
assert.match(customer,/customer_promo_applications/,"Customer portal must show promo application status.");
assert.match(customer,/function ensureYesbossPromoCodeManager\(\)/,"Office must have a promo code manager.");
assert.match(customer,/yesboss_office_customer_promo_applications/,"Office must be able to review customer promo requests.");
assert.match(customer,/yesboss_review_customer_promo_application/,"Office promo decisions must use a guarded RPC.");
console.log("YESBOSS customer promo code and discount request checks passed.");

const promoInvoiceMigration = readFileSync(new URL("../supabase/migrations/20261225231000_customer_promo_invoice_discount.sql", import.meta.url), "utf8");
const promoTriggerFix = readFileSync(new URL("../supabase/migrations/20261225232000_customer_promo_invoice_trigger_fix.sql", import.meta.url), "utf8");
const promoReceiptMigration = readFileSync(new URL("../supabase/migrations/20261225232500_customer_invoice_promo_receipt_fields.sql", import.meta.url), "utf8");
assert.ok(promoInvoiceMigration.includes("create trigger invoices_apply_customer_promo_discount"), "Approved promo discounts must be calculated by the invoice database trigger.");
assert.ok(promoTriggerFix.includes("create trigger invoices_link_customer_promo_application"), "Applied promo use must be linked to exactly one invoice.");
assert.ok(promoTriggerFix.includes("p_invoice_id uuid"), "Invoice promo preview must support safe draft edits.");
assert.ok(promoReceiptMigration.includes("gross_subtotal numeric") && promoReceiptMigration.includes("discount_code text") && promoReceiptMigration.includes("discount_amount numeric"), "Customer invoice RPC must return a transparent promo discount breakdown.");
assert.match(customer,/Fare before discount/,"Customer receipts must show the fare before promo discount.");
assert.match(customer,/Promo discount · /,"Customer receipts must show the promo discount separately.");
console.log("YESBOSS promo-to-invoice and customer receipt integration checks passed.");

const promoRedemptionSafety = readFileSync(new URL("../supabase/migrations/20261225233000_promo_invoice_redeem_safety.sql", import.meta.url), "utf8");
assert.ok(promoRedemptionSafety.includes("new.status='void'"), "Voiding an invoice must release its approved promo application.");
assert.ok(promoRedemptionSafety.includes("A different promo code is already attached to this invoice"), "An approved promo cannot be switched between codes on the same invoice.");
console.log("YESBOSS promo redemption lifecycle safety checks passed.");

const loyaltyMigration = readFileSync(new URL("../supabase/migrations/20261225240000_customer_loyalty_rewards.sql", import.meta.url), "utf8");
for (const table of ["customer_loyalty_settings","customer_loyalty_ledger","customer_loyalty_redemption_requests"]) {
  assert.ok(loyaltyMigration.includes("create table if not exists public." + table), table + " must exist.");
  assert.ok(loyaltyMigration.includes("alter table public." + table + " enable row level security"), table + " must have RLS enabled.");
}
assert.ok(loyaltyMigration.includes("yesboss_process_customer_loyalty_invoice"), "Paid invoices must create loyalty points through a server-side trigger.");
assert.ok(loyaltyMigration.includes("new.status='void'"), "Voided invoices must reverse earned loyalty points.");
assert.ok(loyaltyMigration.includes("yesboss_customer_loyalty_wallet"), "Customers must have a guarded loyalty wallet RPC.");
assert.ok(loyaltyMigration.includes("yesboss_customer_request_loyalty_redemption"), "Customers must request redemption through a guarded RPC.");
assert.ok(loyaltyMigration.includes("yesboss_review_customer_loyalty_redemption"), "Office staff must approve or decline redemption requests through a guarded RPC.");
assert.ok(loyaltyMigration.includes("on public.customer_loyalty_ledger(source_invoice_id,event_type)"), "Invoice point accrual must be idempotent.");
const loyaltyGuard = readFileSync(new URL("../supabase/migrations/20261225241000_customer_loyalty_pending_request_guard.sql", import.meta.url), "utf8");
assert.ok(loyaltyGuard.includes("where status='pending'"), "Customers must not create concurrent duplicate pending redemptions.");
assert.ok(customer.includes('data-customer-view="rewards"'), "Customer dashboard must expose a dedicated loyalty category.");
assert.ok(customer.includes('id="ybCustomerRewards"'), "Customer rewards must have a dedicated panel.");
assert.ok(customer.includes("function loadCustomerRewards()"), "Customer wallet and history must load.");
assert.ok(customer.includes("function ensureYesbossLoyaltyManager()"), "Office must have loyalty programme controls.");
assert.ok(customer.includes("yesboss_review_customer_loyalty_redemption"), "Office must review customer redemptions.");
assert.ok(customer.includes("Points are deducted only if the office approves it"), "Points must not be debited before approval.");
const loyaltyTheme = readFileSync(new URL("../public/brand-theme.css", import.meta.url), "utf8");
assert.ok(loyaltyTheme.includes('data-category-art="rewards"'), "Rewards category must have dedicated artwork.");
assert.ok(loyaltyTheme.includes('data-customer-view-panel="rewards"'), "Rewards panel must have a distinct visual theme.");
console.log("YESBOSS customer loyalty wallet and redemption checks passed.");

const lostFoundMigration = readFileSync(new URL("../supabase/migrations/20261225250000_customer_lost_found.sql", import.meta.url), "utf8");
assert.ok(lostFoundMigration.includes("create table if not exists public.customer_lost_found_reports"), "Lost & Found reports table must exist.");
assert.ok(lostFoundMigration.includes("alter table public.customer_lost_found_reports enable row level security"), "Lost & Found reports must use RLS.");
assert.ok(lostFoundMigration.includes("customer_user_id=(select auth.uid())"), "Customers must only create reports for their own account.");
assert.ok(lostFoundMigration.includes("public.is_staff()"), "Only active staff may review Lost & Found cases.");
assert.ok(lostFoundMigration.includes("public=false"), "Lost & Found evidence must stay in a private Storage bucket.");
assert.ok(lostFoundMigration.includes("customer_lost_found_storage_upload_own"), "Customers may upload evidence only into their own folder.");
const lostFoundCleanup = readFileSync(new URL("../supabase/migrations/20261225251000_customer_lost_found_photo_cleanup.sql", import.meta.url), "utf8");
assert.ok(lostFoundCleanup.includes("customer_lost_found_storage_delete_own"), "Customers may clean up their own orphaned evidence uploads.");
assert.ok(lostFoundMigration.includes("yesboss_office_customer_lost_found_reports"), "Office must have a guarded Lost & Found inbox.");
assert.ok(lostFoundMigration.includes("yesboss_review_customer_lost_found"), "Office status and notes must use a guarded RPC.");
assert.ok(customer.includes('data-customer-view="lostfound"'), "Customer dashboard must expose Lost & Found as a category.");
assert.ok(customer.includes('id="ybCustomerLostFound"'), "Lost & Found must have a dedicated customer screen.");
assert.ok(customer.includes("function submitCustomerLostFoundReport(event)"), "Customers must be able to submit Lost & Found reports.");
assert.ok(customer.includes("function ensureYesbossOfficeLostFoundManager()"), "Office must have a Lost & Found review inbox.");
assert.ok(customer.includes('createSignedUrl(row.photo_path,900)'), "Customer evidence must use short-lived private signed links.");
const lostFoundTheme = readFileSync(new URL("../public/brand-theme.css", import.meta.url), "utf8");
assert.ok(lostFoundTheme.includes('data-category-art="lostfound"'), "Lost & Found category must have its own artwork.");
assert.ok(lostFoundTheme.includes('data-customer-view-panel="lostfound"'), "Lost & Found screen must have its own theme.");
console.log("YESBOSS customer Lost & Found workflow checks passed.");
const lostFoundInvokerMigration = readFileSync(new URL("../supabase/migrations/20261225252000_customer_lost_found_invoker_rpcs.sql", import.meta.url), "utf8");
assert.ok(lostFoundInvokerMigration.includes("security invoker"), "Lost & Found office RPCs must execute under caller permissions and RLS.");



const driverChatMigration = readFileSync(new URL("../supabase/migrations/20261225260000_customer_driver_chat.sql", import.meta.url), "utf8");
const driverChatUi = readFileSync(new URL("../yesboss-chat.js", import.meta.url), "utf8");
assert.ok(driverChatMigration.includes("create table if not exists public.customer_driver_chat_threads"), "Customer-driver chat threads must be stored.");
assert.ok(driverChatMigration.includes("create table if not exists public.customer_driver_chat_messages"), "Chat messages must be persisted.");
assert.ok(driverChatMigration.includes("enable row level security"), "Chat tables must enforce RLS.");
assert.ok(driverChatMigration.includes("customer_driver_chat_message_insert_sender"), "Only a conversation participant may send messages.");
assert.ok(driverChatMigration.includes("yesboss_my_customer_driver_chats"), "The chat inbox must be scoped to the signed-in customer or assigned driver.");
assert.ok(driverChatMigration.includes("alter publication supabase_realtime add table public.customer_driver_chat_messages"), "Chat messages must be available to Realtime.");
assert.ok(driverChatUi.includes("yesbossInstallCustomerChatUI") && driverChatUi.includes("yesbossInstallDriverChatUI"), "Both customer and driver workspaces must expose chat.");
assert.ok(driverChatUi.includes("postgres_changes") && driverChatUi.includes("customer_driver_chat_messages"), "Chat messages must refresh through Realtime.");
assert.ok(driverChatUi.includes("maxlength=\"2000\""), "Chat composer must limit message length.");
console.log("YESBOSS customer-driver private chat checks passed.");

const driverChatInvokerMigration = readFileSync(new URL("../supabase/migrations/20261225261000_customer_driver_chat_invoker_rpc.sql", import.meta.url), "utf8");
assert.ok(driverChatInvokerMigration.includes("language sql") && driverChatInvokerMigration.includes("security invoker"), "The exposed customer-driver chat RPC must run as the caller.");
assert.ok(driverChatInvokerMigration.includes("private.yesboss_my_customer_driver_chats_impl"), "Cross-table chat provisioning must stay behind a private helper.");

const driverChatActiveRls = readFileSync(new URL("../supabase/migrations/20261225262000_customer_driver_chat_active_participant_rls.sql", import.meta.url), "utf8");
assert.ok(driverChatActiveRls.includes("p.is_active is true") && driverChatActiveRls.includes("b.assigned_driver=(select auth.uid())"), "Only active customers and the currently assigned driver may read or send chat messages.");

const customerChatMount = readFileSync(new URL("../customer.js", import.meta.url), "utf8");
assert.ok(customerChatMount.includes('if (typeof yesbossInstallCustomerChatUI === "function") yesbossInstallCustomerChatUI();'), "Customer chat must initialize after the customer category hub is rendered.");

assert.ok(lostFoundTheme.includes('data-category-art="chat"]:after{background-image'), "Customer chat category must have dedicated communication artwork.");
assert.ok(lostFoundTheme.includes('yb-category-tile[data-category-art="chat"]{background-image'), "Driver chat category must have dedicated communication artwork.");


assert.match(customer, /async function loadYesbossCustomerFleet\(\)/, "Customer vehicle selection must load the real YESBOSS fleet.");
assert.match(customer, /db\.rpc\(["']yesboss_customer_available_vehicles["']\)/, "Customer fleet details must be fetched through the restricted customer RPC.");
assert.match(customer, /image_url[\s\S]*?yb-customer-fleet-card/, "Customer fleet cards must use company vehicle photos when available.");
assert.match(customer, /preferredVehicleRow\?\.make_model|preferredVehicleRow\.make_model/, "The chosen vehicle label must be preserved in the office booking request.");
assert.doesNotMatch(customer, /<option value="Lexus ES">|<option value="BYD">|<option value="Tesla">|<option value="GMC">/,
  "Customer vehicle choices must not advertise hard-coded models outside the registered company fleet.");
assert.match(customer, /No active [\s\S]*?vehicles are currently listed/, "An empty company fleet must show an honest empty state rather than invented vehicles.");
console.log("YESBOSS live customer fleet selection checks passed.");


const fleetMigration = readFileSync(new URL("../supabase/migrations/20261226032500_customer_available_fleet_rpc.sql", import.meta.url), "utf8");
assert.match(fleetMigration, /private\.yesboss_customer_available_vehicles_impl[\s\S]*?security definer[\s\S]*?set search_path = ''/i,
  "The internal fleet helper must be isolated in the private schema with a fixed search path.");
assert.match(fleetMigration, /p\.role = 'customer'[\s\S]*?p\.is_active is true/i,
  "Only active customer accounts may receive the customer fleet list.");
assert.match(fleetMigration, /where v\.status = 'active'/i,
  "The customer fleet RPC must return active vehicles only.");
assert.match(fleetMigration, /returns table \([\s\S]*?id uuid,[\s\S]*?make_model text,[\s\S]*?vehicle_type text,[\s\S]*?color text,[\s\S]*?image_url text/i,
  "The customer fleet API must expose only safe display fields, not registration or driver records.");
assert.match(fleetMigration, /public\.yesboss_customer_available_vehicles\(\)[\s\S]*?security invoker/i,
  "The exposed customer fleet wrapper must be SECURITY INVOKER.");
console.log("YESBOSS customer fleet RPC security checks passed.");

const invoiceIdentityMigration = readFileSync(new URL("../supabase/migrations/20261229120000_customer_invoice_auth_identity_link.sql", import.meta.url), "utf8");
assert.match(invoiceIdentityMigration, /linked_user_id uuid references public\.profiles\(id\)/i,
  "CRM customer records must link to an authenticated profile UUID.");
assert.match(invoiceIdentityMigration, /c\.linked_user_id = auth\.uid\(\)/i,
  "Customer invoices must be scoped to the authenticated linked profile.");
assert.match(invoiceIdentityMigration, /i\.customer_id = v_customer_id/i,
  "Customer invoices must be restricted to the linked CRM customer record.");
assert.match(invoiceIdentityMigration, /p\.role = 'customer' and p\.is_active = true/i,
  "Invoice access requires an active Customer profile.");
assert.match(invoiceIdentityMigration, /p\.role in \('admin','manager'\)/i,
  "Only active Admin or Manager accounts may link CRM customer identities.");
assert.match(invoiceIdentityMigration, /REVOKE ALL ON FUNCTION public\.yesboss_customer_portal_invoices\(\) FROM PUBLIC, anon/i,
  "Anonymous and public roles must not execute the invoice RPC.");
assert.doesNotMatch(invoiceIdentityMigration, /where\s+[^;]*phone\s*=/i,
  "Phone-number matching must never grant customer invoice access.");

const accountDeletionMigration = readFileSync(new URL("../supabase/migrations/20261229133000_customer_account_deletion_requests.sql", import.meta.url), "utf8");
assert.match(accountDeletionMigration, /ALTER TABLE public\.customer_account_deletion_requests ENABLE ROW LEVEL SECURITY/i,
  "Deletion requests must have RLS enabled.");
assert.match(accountDeletionMigration, /p\.role in \('admin','manager'\)/i,
  "Only active Admin or Manager accounts may review deletion requests.");
assert.match(accountDeletionMigration, /p\.role='customer' and p\.is_active=true/i,
  "Only active Customer accounts may submit deletion requests.");
assert.match(accountDeletionMigration, /REVOKE ALL ON FUNCTION public\.yesboss_request_account_deletion\(\) FROM PUBLIC, anon/i,
  "Anonymous and public roles must not submit deletion requests.");
assert.match(customer, /account-deletion\.html/,
  "Customer profile must provide an account deletion request route.");
console.log("YESBOSS customer invoice identity and account deletion security checks passed.");

const deletionReviewUi = readFileSync(new URL("../public/account-deletion-review.js", import.meta.url), "utf8");
const appIndex = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
assert.match(appIndex, /account-deletion-review\.js/, "Office workspace must load the deletion request review module.");
assert.match(deletionReviewUi, /\["admin","manager"\]\.includes\(role\)/, "Only Admin and Manager roles may see the deletion review queue.");
assert.match(deletionReviewUi, /customer_account_deletion_requests/, "The Office queue must read and update the deletion request table.");
assert.match(deletionReviewUi, /yesboss_review_account_deletion_request/, "Office review updates must use the guarded server-side RPC.");
assert.doesNotMatch(deletionReviewUi, /\.update\(payload\)/, "Office UI must not directly update deletion review records.");
assert.match(deletionReviewUi, /Approved requests can be executed here/, "The Office queue must explain that approved requests have a protected execution workflow.");
assert.match(deletionReviewUi, /EXECUTE DELETION/, "Approved deletion requests must expose the protected server-side execution action.");
console.log("YESBOSS Office account deletion review UI checks passed.");

const deletionPage = readFileSync(new URL("../public/account-deletion.html", import.meta.url), "utf8");
assert.match(deletionPage, /yesboss_request_account_deletion/, "Public account deletion page must submit the authenticated deletion request RPC.");
assert.match(deletionPage, /signInWithPassword/, "Public account deletion page must require sign-in to the account being deleted.");
assert.match(deletionPage, /does not immediately erase records/, "Public deletion page must explain that submission is not immediate erasure.");

const deletionReviewGuard = readFileSync(new URL("../supabase/migrations/20261230100000_lock_down_deletion_request_reviews.sql", import.meta.url), "utf8");
assert.match(deletionReviewGuard, /revoke update on public\.customer_account_deletion_requests from authenticated/i,
  "Office clients must not directly rewrite deletion request records.");
assert.match(deletionReviewGuard, /reviewed_by = auth\.uid\(\)/i,
  "The database must record the authenticated reviewer rather than trusting a client-supplied ID.");
assert.match(deletionReviewGuard, /p\.role in \('admin','manager'\)/i,
  "Only active Admin or Manager accounts may invoke the review RPC.");
assert.match(deletionReviewGuard, /REVOKE ALL ON FUNCTION public\.yesboss_review_account_deletion_request[\s\S]*?FROM public, anon/i,
  "Anonymous and public users must not invoke the review RPC.");

const deletionReviewNullGuard = readFileSync(new URL("../supabase/migrations/20261230120000_reject_null_deletion_review_status.sql", import.meta.url), "utf8");
assert.match(deletionReviewNullGuard, /p_status is null or p_status not in/i,
  "The deletion review RPC must reject NULL statuses explicitly.");
assert.match(deletionReviewNullGuard, /REVOKE ALL ON FUNCTION public\.yesboss_review_account_deletion_request[\s\S]*?FROM public, anon/i,
  "The hardened review RPC must retain its restricted execute grants.");

const serviceCatalogRlsMigration = readFileSync(new URL("../supabase/migrations/20261230160000_consolidate_service_catalog_rls.sql", import.meta.url), "utf8");
assert.match(serviceCatalogRlsMigration, /create policy yesboss_service_catalog_select[\s\S]*active = true[\s\S]*p\.role in \('admin','manager','office'\)/i);
assert.match(serviceCatalogRlsMigration, /create policy yesboss_service_catalog_company_update[\s\S]*using[\s\S]*with check/i,
  "Service catalog updates must be restricted to active office roles for both old and new rows.");
assert.match(serviceCatalogRlsMigration, /create policy yesboss_service_catalog_company_insert[\s\S]*with check/i);
assert.match(serviceCatalogRlsMigration, /create policy yesboss_service_catalog_company_delete[\s\S]*using/i);

const preventFalseDeletionCompletionMigration = readFileSync(new URL("../supabase/migrations/20261230150000_prevent_false_deletion_completion.sql", import.meta.url), "utf8");
assert.match(preventFalseDeletionCompletionMigration, /p_status = 'completed'[\s\S]*raise exception 'Account deletion execution is not yet implemented/i,
  "Deletion requests must not be marked completed until real deletion execution exists.");
assert.match(preventFalseDeletionCompletionMigration, /completed_at = null/i);

const lostFoundPolicyMigration = readFileSync(new URL("../supabase/migrations/20261230140000_consolidate_lost_found_select_policy.sql", import.meta.url), "utf8");
assert.match(lostFoundPolicyMigration, /customer_user_id = \(select auth\.uid\(\)\)[\s\S]*or public\.is_staff\(\)/i,
  "Lost and Found read access must remain limited to the owning customer or active staff.");
assert.match(lostFoundPolicyMigration, /drop policy if exists customer_lost_found_customer_select/i);
assert.match(lostFoundPolicyMigration, /drop policy if exists customer_lost_found_staff_select/i);

const customerWorkflowIndexes = readFileSync(new URL("../supabase/migrations/20261230130000_index_customer_workflow_foreign_keys.sql", import.meta.url), "utf8");
for (const indexName of [
  "customer_booking_change_requests_reviewed_by_idx",
  "customer_booking_reviews_customer_user_id_idx",
  "customer_corporate_account_requests_reviewed_by_idx",
  "customer_driver_chat_messages_sender_user_id_idx",
  "customer_lost_found_reports_customer_booking_request_id_idx",
  "customer_lost_found_reports_reviewed_by_idx",
  "customer_loyalty_redemption_requests_reviewed_by_idx",
  "customer_loyalty_settings_updated_by_idx",
  "customer_promo_applications_reviewed_by_idx",
  "customer_promo_codes_created_by_idx",
  "customer_promo_codes_updated_by_idx"
]) {
  assert.match(customerWorkflowIndexes, new RegExp(indexName),
    `Customer workflow foreign key index ${indexName} must be present.`);
}

const deletionReviewerIndex = readFileSync(new URL("../supabase/migrations/20261230110000_index_deletion_request_reviewer.sql", import.meta.url), "utf8");
assert.match(deletionReviewerIndex, /customer_account_deletion_requests_reviewed_by_idx/i,
  "Deletion request reviewer foreign key must have a covering index.");


const nullReviewDecisionMigration = readFileSync(new URL("../supabase/migrations/20261230170000_reject_null_review_decisions.sql", import.meta.url), "utf8");
for (const [fn, parameter] of [
  ["yesboss_review_access_request", "p_decision"],
  ["yesboss_review_customer_booking_change_request", "p_decision"],
  ["yesboss_review_customer_booking_request", "p_status"],
  ["yesboss_review_customer_loyalty_redemption", "p_status"],
  ["yesboss_review_customer_promo_application", "p_status"]
]) {
  assert.match(nullReviewDecisionMigration, new RegExp(parameter + " is null\\s+or\\s+" + parameter + " not in", "i"),
    fn + " must reject NULL decisions explicitly.");
}
assert.match(nullReviewDecisionMigration, /REVOKE ALL ON FUNCTION public\.yesboss_review_access_request[\s\S]*?FROM PUBLIC,anon/i,
  "Access review RPC must remain unavailable to anonymous and public roles.");
assert.match(nullReviewDecisionMigration, /REVOKE ALL ON FUNCTION public\.yesboss_review_customer_booking_request[\s\S]*?FROM PUBLIC,anon/i,
  "Customer booking review RPC must remain unavailable to anonymous and public roles.");
console.log("YESBOSS privileged review NULL-decision guards passed.");

const loyaltyRedemptionLock = readFileSync(new URL("../supabase/migrations/20261230180000_serialize_customer_loyalty_redemptions.sql", import.meta.url), "utf8");
assert.match(loyaltyRedemptionLock, /perform 1 from public\.profiles[\s\S]*?for update;/i,
  "Loyalty redemption requests must lock the customer's profile before checking balance and pending requests.");
assert.match(loyaltyRedemptionLock, /where r\.customer_user_id=v_user_id and r\.status='pending'/i,
  "Loyalty redemption must continue to reject a second pending request.");

const accountDeletionExecutionMigration = readFileSync(new URL("../supabase/migrations/20261230190000_prepare_customer_account_deletion_execution.sql", import.meta.url), "utf8");
assert.ok(accountDeletionExecutionMigration.includes("customer_id_snapshot uuid"));
assert.ok(accountDeletionExecutionMigration.includes("execution_error text"));
assert.ok(accountDeletionExecutionMigration.includes("expenses_created_by_fkey"));
assert.ok(accountDeletionExecutionMigration.includes("ON DELETE SET NULL"));

const accountDeletionFunction = readFileSync(new URL("../supabase/functions/yesboss-delete-customer-account/index.ts", import.meta.url), "utf8");
assert.ok(accountDeletionFunction.includes("callerClient.auth.getUser()"), "Deletion function must validate the caller JWT.");
assert.ok(accountDeletionFunction.includes('["admin", "manager"].includes'), "Only active Admin/Manager may execute deletion.");
assert.ok(accountDeletionFunction.includes('["approved", "under_review"].includes'), "Only approved deletion requests may execute or resume.");
assert.ok(accountDeletionFunction.includes('String(targetProfile.role).toLowerCase() !== "customer"'), "Only Customer accounts may be deleted through this workflow.");
assert.ok(accountDeletionFunction.includes("admin.auth.admin.deleteUser"), "Execution must remove the Supabase Auth account server-side.");
const bookingRedactionIndex = accountDeletionFunction.indexOf('pickup_location: "Redacted"');
const crmRedactionIndex = accountDeletionFunction.indexOf('full_name: "Deleted Customer"');
const authDeletionIndex = accountDeletionFunction.indexOf("admin.auth.admin.deleteUser");
assert.ok(bookingRedactionIndex >= 0 && crmRedactionIndex >= 0 && authDeletionIndex > bookingRedactionIndex && authDeletionIndex > crmRedactionIndex, "Historical booking and CRM PII must be de-identified before deleting Auth so retries cannot strand PII.");
assert.ok(accountDeletionFunction.includes("customer-lost-found"), "Customer-owned Lost & Found uploads must be removed.");
assert.ok(accountDeletionFunction.includes("booking-photos"), "Customer-uploaded booking photos must be removed.");
assert.ok(accountDeletionFunction.includes('full_name: "Deleted Customer"'), "CRM identity must be de-identified after Auth deletion.");
assert.ok(accountDeletionFunction.includes('pickup_location: "Redacted"'), "Historical completed bookings must have personal route details de-identified.");
assert.ok(accountDeletionFunction.includes('customer_driver_chat_messages'), "Customer-authored chat messages must be removed.");
assert.ok(accountDeletionFunction.includes("active or unfinished booking"), "Deletion must stop when any related booking remains unfinished.");
assert.ok(accountDeletionFunction.includes('status: "completed"'), "Only the server-side execution may mark deletion completed.");

assert.ok(deletionReviewUi.includes("yesboss-delete-customer-account"), "Approved requests must have a server-side execution action.");
assert.ok(deletionReviewUi.includes("EXECUTE DELETION"), "Office must have an explicit execution control for approved requests.");
assert.ok(deletionReviewUi.includes('new Set(["pending","under_review","approved","rejected"])'), "Office must not manually mark deletion requests completed.");
console.log("YESBOSS customer account deletion execution checks passed.");


const corporateFoundation = readFileSync(new URL("../supabase/migrations/20261231100000_corporate_account_activation_foundation.sql", import.meta.url), "utf8");
const requestConversion = corporateFoundation.slice(
  corporateFoundation.indexOf("create or replace function public.yesboss_convert_customer_request_to_booking"),
  corporateFoundation.indexOf("$function$;", corporateFoundation.indexOf("create or replace function public.yesboss_convert_customer_request_to_booking")) + "$function$;".length
);
assert.match(requestConversion, /p\.role in \('admin','manager'\) and p\.is_active is true/i,
  "Corporate request conversion must be restricted to active Admin and Manager profiles.");
assert.doesNotMatch(requestConversion, /public\.is_staff\(\)/i,
  "Broad staff access must not authorize corporate request conversion.");
assert.match(requestConversion, /for update/i,
  "Corporate request conversion must lock the request to prevent duplicate booking creation.");
assert.match(requestConversion, /linked_booking_id is not null[\s\S]*?return query[\s\S]*?return;/i,
  "Retrying a converted request must return its existing booking rather than create a duplicate.");
assert.match(requestConversion, /corporate_account_id[\s\S]*?req\.corporate_account_id/i,
  "The corporate tenant must be preserved when a request becomes an operational booking.");
console.log("YESBOSS corporate request conversion authorization and idempotency checks passed.");

const cancellationMigration = readFileSync(new URL("../supabase/migrations/20270101150000_yesboss_serialize_office_booking_cancellation.sql", import.meta.url), "utf8");
assert.match(cancellationMigration, /yesboss_bulk_dispatch/i, "Office cancellation must serialize with bulk dispatch and reassignment.");
assert.match(cancellationMigration, /for update/i, "Office cancellation must lock the booking row.");
assert.match(cancellationMigration, /lower\(p\.role\) in \('admin','manager'\)/i, "Only Admin and Manager roles may cancel bookings.");
assert.match(cancellationMigration, /v_booking\.status in \('completed','cancelled'\)/i, "Completed and already cancelled bookings must be protected.");
const cancelUi = app.slice(app.indexOf("async function cancelBooking"), app.indexOf("async function editBooking", app.indexOf("async function cancelBooking")));
assert.match(cancelUi, /db\.rpc\("yesboss_cancel_booking"/, "Office UI must use the serialized cancellation RPC.");
assert.doesNotMatch(cancelUi, /\.from\("bookings"\)[\s\S]*?\.update\(/, "Office UI must not bypass the serialized cancellation RPC.");
console.log("YESBOSS serialized office cancellation checks passed.");

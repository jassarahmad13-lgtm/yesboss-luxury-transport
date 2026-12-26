import fs from "node:fs";
import assert from "node:assert/strict";

const app = fs.readFileSync("app.js", "utf8");
const servedApp = fs.readFileSync("public/app.js", "utf8");
const customer = fs.readFileSync("customer.js", "utf8");
const servedCustomer = fs.readFileSync("public/customer.js", "utf8");

assert.equal(servedApp, app, "Root and served app bundles must match.");
assert.equal(servedCustomer, customer, "Root and served customer bundles must match.");
assert.match(app, /label for="email">Email Address/, "Login must show a separate email field.");
assert.ok(app.includes('id="ybStaffAccess" class="yb-staff-access"'), "Staff role choices must be hidden inside a separate access panel by default.");
assert.ok(app.includes('onclick="toggleStaffLogin()"'), "Customer login must expose a deliberate staff-access entry.");
assert.match(app, /function toggleStaffLogin\(\)[\s\S]*panel\.hidden = !willOpen/, "Staff access toggle must open and close its own panel.");
assert.match(app, /function selectLoginRole\(role\)[\s\S]*const staffExpanded = role !== "customer"/, "Selecting customer must return to the customer-only login view.");

assert.match(app, /label for="phone">Phone Number/, "Login must show a separate phone field.");
assert.match(app, /signInWithPassword\(credentials\)/, "Login must pass the selected email/phone credential to Supabase Auth.");
assert.match(app, /phone: normalizedPhone/, "Phone login must use Supabase phone authentication.");
assert.ok(app.includes('normalizedPhone = "+971" + normalizedPhone.slice(1)'), "UAE local mobile numbers must normalize to international format.");
assert.match(app, /Create New Booking[\s\S]*Bulk Booking Import[\s\S]*Driver Management[\s\S]*Vehicle Management[\s\S]*Finance & Expenses[\s\S]*Business Reports/, "Office dashboard must provide individual feature tiles.");
assert.match(app, /visibleGroups = groups\.filter[\s\S]*staff-access[\s\S]*device-approval/, "Manager dashboard must not expose admin-only management cards.");
assert.match(app, /buildDashboardCategoryTiles\(\)/, "Office dashboard must initialize its category hub.");
assert.match(app, /buildDriverCategoryTiles\(\)/, "Driver dashboard must initialize its category hub.");
assert.match(customer, /buildCustomerCategoryTiles\(\)/, "Customer dashboard must initialize its category hub.");
assert.match(customer, /Request a Ride[\s\S]*My Ride Requests/, "Customer dashboard must separate ride requests and tracking.");
assert.match(app, /allSections\.forEach\(section => \{ section\.hidden = true; \}\)/, "Office categories must stay collapsed until selected.");


assert.match(app, /new URLSearchParams\(window\.location\.search\)\.get\("portal"\) === "customer"/,
  "The dedicated customer link must activate a customer-only login mode.");
assert.match(app, /if \(isCustomerOnlyPortal\) \{[\s\S]*ybStaffAccessToggle[\s\S]*\.remove\(\)/,
  "The customer-only login page must remove all staff and driver entry controls.");
assert.match(app, /if \(isCustomerOnlyPortal && role !== "customer"\)[\s\S]*This link is reserved for YESBOSS customer accounts/,
  "A staff account must not enter a customer-only portal even with a valid session.");
assert.match(app, /isCustomerOnlyPortal \? "\?portal=customer" : ""/,
  "Password recovery must return customers to the customer-only portal.");

console.log("YESBOSS email/phone login and role-based category dashboard checks passed.");


assert.match(app, /function showCustomerSignup\(\)/, "Customers must have a dedicated account registration screen.");
assert.match(app, /db\.auth\.signUp\(/, "Customer registration must use Supabase Auth signup.");
assert.match(app, /yesboss_signup_type:\s*"customer"/, "Self-registration must request only the customer signup path.");
assert.match(app, /id="ybCustomerSignupButton"[\s\S]*CREATE CUSTOMER ACCOUNT/, "The customer login view must expose a clear signup action.");
assert.match(app, /if \(isCustomerOnlyPortal && role !== "customer"\)/, "The customer-only portal must reject staff profiles.");
const signupMigration = fs.readFileSync("supabase/migrations/20261226032900_customer_self_signup_profile.sql", "utf8");
assert.match(signupMigration, /after insert on auth\.users/i, "Auth signup must create the customer profile server-side.");
assert.match(signupMigration, /values \(new\.id, v_full_name, v_mobile, 'customer', true\)/i,
  "New self-registered profiles must always be active customers, never a client-selected role.");
assert.doesNotMatch(signupMigration, /new\.raw_user_meta_data\s*->>\s*'role'/i,
  "User-editable metadata must never select an account role.");
console.log("YESBOSS customer self-registration and fixed-role profile trigger checks passed.");

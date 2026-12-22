import assert from "node:assert/strict";
import fs from "node:fs";

const app = fs.readFileSync(new URL("../app.js", import.meta.url), "utf8");
const servedApp = fs.readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const theme = fs.readFileSync(new URL("../brand-theme.css", import.meta.url), "utf8");
const servedTheme = fs.readFileSync(new URL("../public/brand-theme.css", import.meta.url), "utf8");
const customer = fs.readFileSync(new URL("../customer.js", import.meta.url), "utf8");
const servedCustomer = fs.readFileSync(new URL("../public/customer.js", import.meta.url), "utf8");
const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
const servedHtml = fs.readFileSync(new URL("../public/index.html", import.meta.url), "utf8");

assert.equal(app, servedApp, "root and served app scripts must remain identical");
assert.equal(theme, servedTheme, "root and served theme styles must remain identical");
assert.equal(customer, servedCustomer, "root and served customer portal scripts must remain identical");
assert.equal(html, servedHtml, "root and served HTML must remain identical");
for (const id of ["driverTodayTrips", "driverActionTrips", "driverCompletedTrips", "driverTotalTrips"]) {
  assert.ok(app.includes(id), "driver dashboard summary must render " + id);
}
assert.ok(app.includes("updateDriverTripSummary(data || [])"), "driver summary must use the signed-in driver's fetched bookings");
assert.ok(app.includes('href="tel:'), "driver booking cards must provide one-tap guest calling");
assert.ok(app.includes("renderNavigationLinks(booking.pickup_location)"), "driver must retain pickup navigation");
assert.ok(app.includes("uploadBookingPhoto"), "driver must retain trip photo evidence");
assert.ok(app.includes("driverBookingAction"), "driver must retain booking lifecycle actions");
assert.ok(app.includes("setDriverBookingFilter"), "driver must be able to filter trips");
for (const filter of ["all","today","upcoming","completed"]) assert.ok(app.includes(`data-driver-filter="${filter}"`), "driver filter tab must exist: " + filter);
assert.ok(app.includes("data-date=\"${escapeText(booking.booking_date || \"\")}\""), "driver trip cards must expose date for filtering");
for (const selector of [".driver-hero", ".driver-stat-grid", ".driver-booking-card", ".driver-empty", ".driver-tools"]) {
  assert.ok(theme.includes(selector), "signature theme must include " + selector);
}
assert.ok(html.includes("driver-workspace-v2"), "HTML must refresh the driver workspace assets");
assert.ok(customer.includes("yesbossCustomerTripProgress"), "customer portal must render trip progress");
assert.ok(customer.includes("customer-journey-card"), "customer portal must render journey cards");
assert.ok(customer.includes("autocomplete=\"tel\""), "customer ride form should reuse the saved profile phone when available");
assert.ok(customer.includes("Connection problem. Your request was not confirmed."), "customer submit must recover cleanly from network failures");
assert.ok(customer.includes("Connection problem. Pull to refresh"), "customer history must show a recoverable offline state");
assert.ok(customer.includes("finally {\n    button.disabled = false;"), "customer submit button must always be restored after submission");
assert.ok(theme.includes(".customer-progress-step"), "signature theme must style customer trip progress");
assert.ok(html.includes("customer-resilience-v1"), "HTML must refresh customer journey assets");

const progressStart = customer.indexOf("function yesbossCustomerTripProgress(status)");
const progressEnd = customer.indexOf("\nasync function loadMyCustomerRequests", progressStart);
assert.ok(progressStart >= 0 && progressEnd > progressStart, "Customer journey progress helper must be extractable.");
const progressSource = customer.slice(progressStart, progressEnd).trim().replace(/^function yesbossCustomerTripProgress/, "function yesbossCustomerTripProgress");
const progress = new Function(progressSource + "; return yesbossCustomerTripProgress;")();
assert.equal(progress("assigned").activeIndex, 0, "Assigned trip must start at stage one.");
assert.equal(progress("accepted").activeIndex, 1, "Accepted trip must advance to stage two.");
assert.equal(progress("arrived").activeIndex, 2, "Arrived trip must advance to stage three.");
assert.equal(progress("guest_received").activeIndex, 3, "Guest onboard must advance to stage four.");
assert.equal(progress("completed").completed, true, "Completed trip must mark all progress stages complete.");
assert.equal(progress("rejected").cancelled, true, "Rejected trip must be presented as cancelled.");

console.log("YESBOSS driver workspace UI contract passed.");

assert.match(app, /const yesbossDriverActionsInProgress = new Set\(\)/,
  "Driver trip actions must prevent duplicate requests per booking.");
assert.match(app, /yesbossDriverActionsInProgress\.has\(key\)/,
  "Repeated driver status taps must be ignored while a request is pending.");
assert.match(app, /button\.setAttribute\("aria-busy","true"\)/,
  "Driver trip action buttons must communicate pending state.");
assert.match(app, /Could not update this trip\. Check your connection and refresh before trying again\./,
  "Driver trip action network failures must give a recoverable instruction.");
assert.ok(!app.includes('container.textContent = messages[action]'),
  "Driver actions must not erase the trip workspace while updating.");
console.log("YESBOSS driver trip action resilience checks passed.");

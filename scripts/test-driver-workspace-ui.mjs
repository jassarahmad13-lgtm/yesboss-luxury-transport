import assert from "node:assert/strict";
import fs from "node:fs";

const app = fs.readFileSync(new URL("../app.js", import.meta.url), "utf8");
const servedApp = fs.readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const theme = fs.readFileSync(new URL("../brand-theme.css", import.meta.url), "utf8");
const servedTheme = fs.readFileSync(new URL("../public/brand-theme.css", import.meta.url), "utf8");
const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
const servedHtml = fs.readFileSync(new URL("../public/index.html", import.meta.url), "utf8");

assert.equal(app, servedApp, "root and served app scripts must remain identical");
assert.equal(theme, servedTheme, "root and served theme styles must remain identical");
assert.equal(html, servedHtml, "root and served HTML must remain identical");
for (const id of ["driverTodayTrips", "driverActionTrips", "driverCompletedTrips", "driverTotalTrips"]) {
  assert.ok(app.includes(id), "driver dashboard summary must render " + id);
}
assert.ok(app.includes("updateDriverTripSummary(data || [])"), "driver summary must use the signed-in driver's fetched bookings");
assert.ok(app.includes('href="tel:'), "driver booking cards must provide one-tap guest calling");
assert.ok(app.includes("renderNavigationLinks(booking.pickup_location)"), "driver must retain pickup navigation");
assert.ok(app.includes("uploadBookingPhoto"), "driver must retain trip photo evidence");
assert.ok(app.includes("driverBookingAction"), "driver must retain booking lifecycle actions");
for (const selector of [".driver-hero", ".driver-stat-grid", ".driver-booking-card", ".driver-empty", ".driver-tools"]) {
  assert.ok(theme.includes(selector), "signature theme must include " + selector);
}
assert.ok(html.includes("driver-workspace-v1"), "HTML must refresh the driver workspace assets");
console.log("YESBOSS driver workspace UI contract passed.");

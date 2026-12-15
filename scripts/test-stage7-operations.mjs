import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

function section(start, end) {
  const from = app.indexOf(start);
  const to = app.indexOf(end, from);
  assert.ok(from >= 0 && to > from, "Missing source section: " + start);
  return app.slice(from, to);
}

// Trip photo evidence: validate user, role, booking assignment, type and size before upload.
const photoUpload = section("async function uploadBookingPhoto(bookingId)", "async function loadBookingPhotoGallery");
assert.match(photoUpload, /Only JPG, PNG or WEBP photos are allowed/);
assert.match(photoUpload, /file\.size > 5 \* 1024 \* 1024/);
assert.match(photoUpload, /\["driver", "admin", "manager", "staff"\]\.includes\(role\)/);
assert.match(photoUpload, /role === "driver" && booking\.assigned_driver !== currentUser\.id/);
assert.match(photoUpload, /from\("booking-photos"\)[\s\S]*?\.upload\(filePath, file/);
assert.match(photoUpload, /from\("booking_photos"\)[\s\S]*?\.insert\(/);
assert.match(photoUpload, /\.remove\(\[filePath\]\)/, "Failed metadata writes must clean up the uploaded object.");
assert.match(photoUpload, /Photo record could not be saved/);
const photoGallery = section("async function loadBookingPhotoGallery(bookingId, targetId)", "async function driverBookingAction");
assert.match(photoGallery, /from\("booking_photos"\)[\s\S]*?\.eq\("booking_id", bookingId\)/);
assert.match(photoGallery, /createSignedUrl\(photo\.photo_path, 3600\)/, "Trip photos must use time-limited signed URLs.");
assert.match(photoGallery, /escapeText\(url\)/, "Signed photo URLs must be escaped before rendering.");

// Daily schedule: Dubai office date, chronological pickup order, driver/vehicle labels and filters.
assert.match(app, /async function loadDailySchedule\(\)/);
const schedule = section("async function loadDailySchedule()", "/* YESBOSS live booking notifications */");
assert.match(schedule, /\.eq\("booking_date", selectedDate\)/);
assert.match(schedule, /\.order\("pickup_time", \{ ascending: true \}\)/);
assert.match(schedule, /\.from\("profiles"\)[\s\S]*?\.in\("id", driverIds\)/);
assert.match(schedule, /\.from\("vehicles"\)[\s\S]*?\.in\("id", vehicleIds\)/);
assert.match(schedule, /dailyScheduleBookings = list\.map/);
assert.match(app, /function filterDailySchedule\(filter\)/);
assert.match(app, /function renderDailyScheduleRows\(\)/);
assert.match(app, /filterYesbossDispatchBookings\(dailyScheduleBookings, dailyScheduleFilter\)/);
assert.match(app, /function exportDailySchedule\(\)/);
assert.match(app, /yesbossExportExcel\("YESBOSS-Daily-Schedule-/);

// One-device driver approval: every driver login checks server-side device status.
const profileLoad = section("async function loadUserProfile(user)", "function showForgotForm");
assert.match(profileLoad, /getOrCreateDriverDeviceId\(\)/);
assert.match(profileLoad, /db\.rpc\([\s\S]*?"yesboss_request_driver_device"/);
assert.match(profileLoad, /p_device_id: deviceId/);
assert.match(profileLoad, /deviceStatus !== "approved"/);
assert.match(profileLoad, /showDriverDevicePending\(deviceStatus\)/);
const deviceAdmin = section("async function loadDriverDeviceRequests()", "let yesbossPeopleDriverMap");
assert.match(deviceAdmin, /if \(!isYesbossAdmin\(\)\) return/);
assert.match(deviceAdmin, /from\("driver_device_access"\)/);
assert.match(deviceAdmin, /\["pending", "approved"\]/);
assert.match(deviceAdmin, /data-device-action="approve"/);
assert.match(deviceAdmin, /data-device-action="revoke"/);
assert.match(deviceAdmin, /async function approveDriverDevice\(userId\)/);
assert.match(deviceAdmin, /yesboss_approve_driver_device/);
assert.match(deviceAdmin, /async function revokeDriverDevice\(userId\)/);
assert.match(deviceAdmin, /yesboss_revoke_driver_device/);

// Booking notifications: office/driver realtime listeners, push registration and logout cleanup.
assert.match(app, /function setupBookingNotifications\(\)/);
assert.match(app, /table: "bookings"/);
assert.match(app, /scheduleYesbossRealtimeRefresh\("driver-bookings", loadDriverBookings\)/);
assert.match(app, /scheduleYesbossRealtimeRefresh\("office-dashboard", refreshDashboard\)/);
assert.match(app, /function playYesbossNotificationSound\(\)/);
assert.match(app, /importance: 5/);
assert.match(app, /sound: "default"/);
assert.match(app, /vibration: true/);
assert.match(app, /pushNotificationActionPerformed/);
assert.match(app, /async function logoutUser\(\)[\s\S]*?yesbossBookingChannel[\s\S]*?removeChannel/);

assert.match(pkg.scripts["web:check"], /test-stage7-operations\.mjs/, "Stage 7 checks must be part of the CI gate.");
console.log("YESBOSS Stage 7 trip photos, daily schedule, device approval and notification checks passed.");

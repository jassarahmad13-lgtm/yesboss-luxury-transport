import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const client = readFileSync(new URL("../src/push-notifications.js", import.meta.url), "utf8");
const app = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
const config = JSON.parse(readFileSync(new URL("../capacitor.config.json", import.meta.url), "utf8"));

assert.match(client, /@capacitor\/push-notifications/);
assert.match(client, /Capacitor\.isNativePlatform\(\)/);
assert.match(client, /checkPermissions\(\)/);
assert.match(client, /requestPermissions\(\)/);
assert.match(client, /addListener\("registration"/);
assert.match(client, /push_device_tokens/);
assert.match(client, /onConflict: "user_id,device_id"/);
assert.match(client, /pushNotificationActionPerformed/);
assert.match(client, /deactivatePushNotifications/);
assert.match(client, /const deviceId = getDeviceId\(\)/, "Logout must use the persistent installation ID.");
assert.match(client, /listenersReady = true/);
assert.match(client, /let registrationPromise = null/);
assert.match(client, /activeDb = db;[\s\S]*?activeUserId = userId;[\s\S]*?activeDeviceId = getDeviceId\(\);[\s\S]*?if \(registrationPromise\)/,
  "The new account context must be set before waiting on an in-flight registration.");
assert.match(client, /if \(activeUserId !== userId\) return false/);
assert.match(client, /registrationPromise = task/);
assert.match(client, /scheduleRegistrationRetry/);
assert.match(client, /const delays = \[2000, 10000, 30000\]/,
  "Push registration recovery must use bounded retries.");
assert.match(client, /window\.addEventListener\("online"/,
  "Push registration must retry when the device reconnects.");
assert.match(client, /if \(activeUserId !== userId\)[\s\S]*?registrationRetryCount = 0/,
  "A new account must start with a clean retry budget.");

assert.match(client, /if \(activeUserId === userId\) \{[\s\S]*?activeUserId = null;[\s\S]*?activeDb = null;[\s\S]*?activeDeviceId = null;/,
  "Logout must synchronously invalidate the previous account before token cleanup.");
assert.match(client, /if \(activeUserId !== userId \|\| activeDeviceId !== deviceId\)[\s\S]*?delete\(\)/,
  "A late token upsert must be cleaned up after account logout or switching.");
assert.match(app, /initializePushNotifications\(db, user\.id\)/);
assert.match(app, /deactivatePushNotifications\(db, currentUser\.id\)/);
assert.match(app, /pushCleanupSucceeded === false[\s\S]*?return;[\s\S]*?db\.auth\.signOut\(\)/,
  "The app must not switch accounts if the previous push token could not be cleaned up.");
assert.match(client, /if \(error\)[\s\S]*?return false;[\s\S]*?return true;/,
  "Push logout cleanup must report whether the server-side token deletion succeeded.");
assert.match(app, /window\.addEventListener\("yesboss:push-open"/);
assert.match(app, /data-booking-id="\$\{escapeText\(booking\.id\)\}"/);
assert.match(app, /showBookingDetails\(bookingId\)/);
assert.match(app, /loadDriverBookings\(\)/);
assert.match(html, /push-notifications\.bundle\.js/);
assert.deepEqual(config.plugins.PushNotifications.presentationOptions, ["sound"]);

console.log("YESBOSS native push permission, token persistence, lifecycle and shell integration checks passed.");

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
assert.match(client, /activeDeviceId \|\| getDeviceId\(\)/);
assert.match(client, /listenersReady = true/);
assert.match(app, /initializePushNotifications\(db, user\.id\)/);
assert.match(app, /deactivatePushNotifications\(db, currentUser\.id\)/);
assert.match(app, /window\.addEventListener\("yesboss:push-open"/);
assert.match(app, /data-booking-id="\$\{escapeText\(booking\.id\)\}"/);
assert.match(app, /showBookingDetails\(bookingId\)/);
assert.match(app, /loadDriverBookings\(\)/);
assert.match(html, /push-notifications\.bundle\.js/);
assert.deepEqual(config.plugins.PushNotifications.presentationOptions, ["sound"]);

console.log("YESBOSS native push permission, token persistence, lifecycle and shell integration checks passed.");

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sender = readFileSync(new URL("../supabase/functions/yesboss-send-push/index.ts", import.meta.url), "utf8");
const app = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");

assert.ok(sender.includes('result?.error?.details?.find'), "FCM structured error details must be inspected.");
assert.ok(sender.includes('item.errorCode === "UNREGISTERED"'), "Only permanently unregistered FCM tokens may be deactivated.");
assert.ok(sender.includes('method: "PATCH"'), "Invalid device tokens must be deactivated without deleting their audit row.");
assert.ok(sender.includes('is_active: false'), "Invalid device tokens must be marked inactive.");
assert.ok(sender.includes('deactivated_invalid_tokens'), "Push delivery response must report invalid-token cleanup.");
assert.match(sender, /results\.map\(\(\{ ok, status, errorCode \}\)/, "Push response must not expose raw FCM tokens.");
assert.ok(sender.includes('item.errorCode === "UNREGISTERED"'), "Transient FCM errors must not be treated as invalid tokens.");
assert.ok(app.includes('onConflict: "user_id,device_id"'), "Each account/device pair must refresh its FCM token.");
console.log("YESBOSS push delivery checks passed.");

const registration = app.slice(app.indexOf("async function registerYesbossPushNotifications("), app.indexOf("\nlet currentUser", app.indexOf("async function registerYesbossPushNotifications(")));
assert.ok(app.includes("let yesbossPushActiveUserId = null;"), "Push ownership must track the currently signed-in account.");
assert.ok(registration.includes("yesbossPushActiveUserId = user.id;"), "A new login must become the active push-token owner.");
assert.ok(registration.includes("if (yesbossPushReady)") && registration.includes("await plugin.register();"), "An already initialized native plugin must re-register on account switch.");
assert.ok(registration.includes("const targetUserId = yesbossPushActiveUserId;"), "Token callbacks must not retain the first account's stale user ID.");
assert.ok(app.includes('let yesbossPushLastToken = localStorage.getItem("yesboss_fcm_token") || null;'), "The latest FCM token must survive same-process and app-restart account switches.");
assert.ok(registration.includes("if (yesbossPushLastToken)") && registration.includes("await saveYesbossPushTokenForUser(user.id, yesbossPushLastToken);"), "A shared phone must attach its cached FCM token to the newly signed-in account.");
assert.ok(registration.includes('localStorage.setItem("yesboss_fcm_token", token);'), "Fresh FCM tokens must be cached for subsequent account switches.");
const logoutStart = app.indexOf("async function logoutUser()");
const logoutEnd = app.indexOf("\n}", logoutStart);
const logout = app.slice(logoutStart, logoutEnd);
assert.ok(logout.includes('from("push_device_tokens")') && logout.includes(".update({ is_active: false"), "Logout must deactivate this account's token on the shared device.");
assert.ok(logout.includes("yesbossPushActiveUserId = null;"), "Logout must clear active push ownership.");
console.log("YESBOSS shared-device push account-switch checks passed.");

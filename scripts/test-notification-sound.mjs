import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const sender = readFileSync(new URL("../supabase/functions/yesboss-send-push/index.ts", import.meta.url), "utf8");

assert.ok(app.includes("function primeYesbossNotificationAudio()"), "Foreground audio must be primed after user interaction.");
assert.ok(app.includes("function playYesbossNotificationSound()"), "Foreground push sound helper must exist.");
assert.match(app, /pushNotificationReceived[\s\S]*?playYesbossNotificationSound\(\)/, "Incoming foreground pushes must play a sound.");
assert.ok(app.includes('sound: "default"'), "Android notification channel must use the system notification sound.");
assert.ok(sender.includes('channel_id: "yesboss-bookings"'), "FCM must target the YESBOSS Android notification channel.");
assert.ok(sender.includes('sound: "default"'), "FCM background notifications must request the system notification sound.");
assert.match(app, /function showYesbossToast\(title, detail\) \{[\s\S]*?playYesbossNotificationSound\(\)/, "Realtime booking and inbox alerts must play a sound.");
console.log("YESBOSS notification sound checks passed.");

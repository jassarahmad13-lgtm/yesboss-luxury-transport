import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");

assert.match(app, /function scheduleYesbossRealtimeRefresh\(key, refresh, delay = 300\)/, "Realtime refreshes must use a debounce scheduler.");
assert.match(app, /yesbossRealtimeRefreshTimers\.get\(key\)[\s\S]*?window\.clearTimeout\(previous\)/, "New realtime events must cancel a pending duplicate refresh.");
assert.match(app, /scheduleYesbossRealtimeRefresh\("driver-bookings", loadDriverBookings\)/, "Driver booking refreshes must be coalesced.");
assert.match(app, /scheduleYesbossRealtimeRefresh\("office-dashboard", refreshDashboard\)/, "Office dashboard refreshes must be coalesced.");
assert.match(app, /\.catch\(error => \{[\s\S]*?YESBOSS realtime refresh failed/, "Refresh failures must be logged instead of becoming unhandled rejections.");

console.log("YESBOSS realtime performance checks passed.");

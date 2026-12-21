import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const welcomeStart = source.indexOf("function showRoleWelcome(profile)");
const welcomeEnd = source.indexOf("function escapeText(", welcomeStart);
assert.notEqual(welcomeStart, -1, "Post-login welcome handler must exist.");
assert.ok(welcomeEnd > welcomeStart, "Post-login welcome handler boundary must exist.");
const welcome = source.slice(welcomeStart, welcomeEnd);
assert.match(welcome, /Capacitor\?\.isNativePlatform/, "Native platform must be detected.");
assert.match(welcome, /getPlatform\?\.\(\) === "android"/, "Android native path must be detected.");
assert.match(welcome, /staff: \["WELCOME BACK", "YOUR DAILY OPERATIONS, IN CONTROL\.", "YESBOSS OFFICE STAFF"\]/, "Office Staff must receive a dedicated welcome scene.");
assert.match(welcome, /if \(isNativeAndroid\) return Promise\.resolve\(\)/, "Android must skip the network-heavy intro.");

const dashboardStart = source.indexOf("async function showDashboard(profile)");
const dashboardEnd = source.indexOf("async function loadActiveDrivers()", dashboardStart);
assert.notEqual(dashboardStart, -1, "Office dashboard startup must exist.");
assert.ok(dashboardEnd > dashboardStart, "Office dashboard startup boundary must exist.");
const dashboard = source.slice(dashboardStart, dashboardEnd);
assert.match(dashboard, /const runStartupGroup = async/, "Dashboard data must load in controlled groups.");
assert.match(dashboard, /await runStartupGroup\("core dashboard", \[refreshDashboard, loadDailySchedule\]\)/, "Core dashboard must load first.");
assert.match(dashboard, /await runStartupGroup\("driver and vehicle", \[loadActiveDrivers, loadVehicles\]\)/, "Driver and vehicle data must load after core.");
assert.match(dashboard, /await runStartupGroup\("reports and finance"/, "Heavy optional panels must load after the core.");
assert.doesNotMatch(dashboard, /Promise\.allSettled\(startupTasks\)/, "All heavy startup queries must not launch together.");
assert.match(dashboard, /isAdmin\s*\?\s*[\s\S]*driverManagement[\s\S]*:\s*[\s\S]*peopleOperations/, "Non-admin quick action must not target the removed admin-only driver directory.");

console.log("YESBOSS Android post-login resilience checks passed.");

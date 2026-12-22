import fs from "node:fs";
import assert from "node:assert/strict";

const source = fs.readFileSync("app.js", "utf8");
const served = fs.readFileSync("public/app.js", "utf8");

assert.equal(served, source, "Root app.js and served public/app.js must remain identical.");

const loginStart = source.indexOf("async function loginUser(event)");
const loginEnd = source.indexOf("\nasync function loadUserProfile", loginStart);
assert.ok(loginStart >= 0 && loginEnd > loginStart, "Login handler must exist.");
const login = source.slice(loginStart, loginEnd);
assert.ok(login.includes("try {"), "Login and post-auth initialization must be guarded.");
assert.ok(login.includes("catch (error)"), "Login/dashboard errors must be caught.");
assert.ok(login.includes("Dashboard loading issue"), "A visible fallback must be shown if the dashboard DOM is unavailable.");
assert.ok(login.includes("location.reload()"), "Fallback must provide a retry path.");

const dashboardStart = source.indexOf("function showDashboard(profile)");
const dashboardEnd = source.indexOf("\nasync function loadActiveDrivers", dashboardStart);
assert.ok(dashboardStart >= 0 && dashboardEnd > dashboardStart, "Office dashboard function must exist.");
const dashboard = source.slice(dashboardStart, dashboardEnd);
assert.ok(dashboard.includes("Promise.allSettled("), "Dashboard sections must initialize independently.");
assert.ok(dashboard.includes("dashboardTasks.map"), "Every dashboard task must be isolated.");
assert.ok(dashboard.includes("Dashboard opened with some sections unavailable:"), "Partial module failures must be visible without discarding the dashboard.");
assert.ok(!dashboard.includes("await Promise.all(["), "A single rejected dashboard module must not abort the whole initialization.");
console.log("YESBOSS login and dashboard resilience checks passed.");

import fs from "node:fs";
import assert from "node:assert/strict";

const source = fs.readFileSync("app.js", "utf8");
const served = fs.readFileSync("public/app.js", "utf8");

assert.equal(served, source, "Root app.js and served public/app.js must remain identical.");


const startupStart = source.indexOf('document.addEventListener("DOMContentLoaded"');
const startupEnd = source.indexOf("\nfunction holdWelcomeScreen", startupStart);
assert.ok(startupStart >= 0 && startupEnd > startupStart, "App startup handler must exist.");
const startup = source.slice(startupStart, startupEnd);
assert.ok(startup.includes("try {"), "Cold-start session restoration must be guarded.");
assert.ok(startup.includes("catch (startupError)"), "Cold-start failures must be caught.");
assert.ok(startup.includes("Could not restore your session or open the dashboard."), "Cold-start failure must return the user to a visible retryable login screen.");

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

const profileStart = source.indexOf("async function loadUserProfile(user)");
const profileEnd = source.indexOf("\nfunction showForgotForm", profileStart);
assert.ok(profileStart >= 0 && profileEnd > profileStart, "Authenticated profile role router must exist.");
const profileRouter = source.slice(profileStart, profileEnd);
assert.match(profileRouter, /if \(error\) \{[\s\S]*?Profile Error:/,
  "Transient profile-query errors must remain visible and retryable.");
assert.match(profileRouter, /if \(!profile \|\| !profile\.is_active\)[\s\S]*?currentUser = null;[\s\S]*?currentProfile = null;[\s\S]*?db\.auth\.signOut\(\)[\s\S]*?This account is inactive/,
  "Missing or inactive profiles must clear in-memory identity and sign out instead of retaining a stale authenticated session.");
assert.match(profileRouter, /if \(role === "driver"\)[\s\S]*?showDriverDashboard\(profile\)/, "Driver profiles must route only through the approved-device driver workspace.");
assert.match(profileRouter, /if \(role === "customer"\)[\s\S]*?showCustomerDashboard\(profile\)/, "Customer profiles must route to the customer workspace.");
assert.match(profileRouter, /if \(role === "staff"\)[\s\S]*?showStaffDashboard\(profile\)/, "Staff profiles must route to the restricted staff workspace.");
assert.match(profileRouter, /!\["admin", "manager"\]\.includes\(role\)[\s\S]*?showLogin\("Access denied\."\)/, "Only Admin and Manager profiles may enter the Office Dashboard; unknown roles must be denied.");
assert.match(profileRouter, /await showDashboard\(profile\)/, "Admin and Manager profiles must open the Office Dashboard.");

console.log("YESBOSS login, dashboard resilience, and role-routing checks passed.");

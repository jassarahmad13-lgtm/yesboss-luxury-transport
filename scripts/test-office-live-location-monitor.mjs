import assert from "node:assert/strict";
import fs from "node:fs";

const source = fs.readFileSync(new URL("../operations.js", import.meta.url), "utf8");
const served = fs.readFileSync(new URL("../public/operations.js", import.meta.url), "utf8");
const theme = fs.readFileSync(new URL("../brand-theme.css", import.meta.url), "utf8");
const servedTheme = fs.readFileSync(new URL("../public/brand-theme.css", import.meta.url), "utf8");
const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
const servedHtml = fs.readFileSync(new URL("../public/index.html", import.meta.url), "utf8");

assert.equal(source, served, "root and served operations modules must match");
assert.equal(theme, servedTheme, "root and served theme must match");
assert.equal(html, servedHtml, "root and served entrypoints must match");
assert.match(source, /driver_live_locations/, "Office monitor must read live driver location records.");
assert.match(source, /\.eq\("sharing_active",true\)/, "Only actively shared locations may appear.");
assert.match(source, /Date\.now\(\)-15\*60\*1000/, "Only recent location points may appear.");
assert.match(source, /isYesbossOffice\(\)/, "Live location monitor must remain inside the office-only Operations Center.");
assert.ok(source.includes('"https://www.google.com/maps/search/?api=1&query="'),
  "Office Maps links must use the exact Google Maps search endpoint.");
assert.ok(source.includes('"https://www.google.com/maps/dir/?api=1&origin="'),
  "Office must be able to open a Google Maps driving route from the live driver location.");
assert.match(source, /&waypoints=\"? \+ encodeURIComponent\(booking\.pickup_location\)/,
  "The route must include the assigned trip pickup as a waypoint before the destination.");
assert.match(source, /OPEN ROUTE \+ ETA/,
  "The Office live-location card must label the route/ETA action clearly.");
assert.match(source, /ybOpsLiveLocations/, "Operations center must render the live location monitor.");
assert.match(theme, /\.yb-ops-live-locations/, "Office live location monitor must use responsive YESBOSS styles.");
assert.match(html, /operations\.js/, "Operations module must be loaded by the app.");
assert.match(source, /function startAutoRefresh\(\)/, "Operations monitoring must expose automatic refresh.");
assert.match(source, /window\.setInterval\([\s\S]*?30000\)/, "Live operations data must refresh every 30 seconds.");
assert.match(source, /document\.hidden/, "Automatic refresh must pause while the app is backgrounded.");
assert.match(source, /pageshow[\s\S]*?if \(isOpen\(\)\) \{ startAutoRefresh\(\); load\(\); \}/, "Returning from a cached page must restart monitoring when the Operations Center is still open.");
assert.match(source, /refreshes every 30 seconds while open/, "Office users must be told the live monitor auto-refreshes.");
assert.match(source, /function stopAutoRefresh\(\)/, "Automatic refresh must be stoppable.");
assert.match(source, /stopAutoRefresh\(\);[\s\S]*?card\.style\.display = "none"/, "Returning to the dashboard must stop the polling timer.");
assert.match(source, /if \(loadInProgress\) return/, "Overlapping background refreshes must be prevented.");
assert.match(source, /visibilitychange[\s\S]*?!document\.hidden && isOpen\(\)/, "Monitoring must refresh when the Office user returns to the app.");
assert.match(html, /operations\.js\?v=20261224-live-refresh-v1/, "Both app entrypoints must refresh the cached operations module.");

console.log("YESBOSS office live-location monitor checks passed.");

assert.match(source, /let loadVersion = 0/, "Operations refreshes must version asynchronous loads.");
assert.match(source, /requestVersion !== loadVersion/, "Older operations refreshes must not overwrite the newest analysis.");
assert.ok(!source.includes("if (loading || (typeof isYesbossOffice"), "Office refresh must be able to supersede a slow request.");

assert.match(source, /maps\.google\.com\/maps\?q=/, "Office live location must display an embedded map for each active driver.");
assert.match(source, /title="Live driver location map"/, "Office embedded map must have an accessible title.");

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
assert.match(source, /ybOpsLiveLocations/, "Operations center must render the live location monitor.");
assert.match(theme, /\.yb-ops-live-locations/, "Office live location monitor must use responsive YESBOSS styles.");
assert.match(html, /operations\.js/, "Operations module must be loaded by the app.");
console.log("YESBOSS office live-location monitor checks passed.");

assert.match(source, /let loadVersion = 0/, "Operations refreshes must version asynchronous loads.");
assert.match(source, /requestVersion !== loadVersion/, "Older operations refreshes must not overwrite the newest analysis.");
assert.ok(!source.includes("if (loading || (typeof isYesbossOffice"), "Office refresh must be able to supersede a slow request.");

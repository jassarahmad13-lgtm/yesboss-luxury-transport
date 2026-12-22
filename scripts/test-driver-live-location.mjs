import assert from "node:assert/strict";
import fs from "node:fs";

const source = fs.readFileSync(new URL("../driver-live-location.js", import.meta.url), "utf8");
const served = fs.readFileSync(new URL("../public/driver-live-location.js", import.meta.url), "utf8");
const theme = fs.readFileSync(new URL("../brand-theme.css", import.meta.url), "utf8");
const servedTheme = fs.readFileSync(new URL("../public/brand-theme.css", import.meta.url), "utf8");
const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
const servedHtml = fs.readFileSync(new URL("../public/index.html", import.meta.url), "utf8");

assert.equal(source, served, "root and served live-location modules must match");
assert.equal(theme, servedTheme, "root and served styles must match");
assert.equal(html, servedHtml, "root and served entrypoints must match");
assert.match(source, /String\(currentProfile\.role \|\| ""\)\.toLowerCase\(\) === "driver"/, "Only driver accounts may use live location.");
assert.match(source, /const ACTIVE = new Set\(\["accepted","arrived","guest_received"\]\)/, "Location sharing is restricted to an active trip.");
assert.match(source, /\.eq\("assigned_driver",currentUser\.id\)\.in\("status",\["accepted","arrived","guest_received"\]\)/, "Active trips must belong to the signed-in driver.");
assert.match(source, /navigator\.geolocation\.watchPosition/, "Location collection must use device geolocation.");
assert.match(source, /START SHARING/, "Driver must explicitly start location sharing.");
assert.match(source, /STOP SHARING/, "Driver must be able to stop sharing.");
assert.match(source, /sharing_active:true/, "Live location rows must be marked active while sharing.");
assert.match(source, /sharing_active:false/, "Live location must be marked inactive on stop.");
assert.match(source, /sharingSession\+\+/, "Stopping sharing must invalidate in-flight GPS callbacks.");
assert.match(source, /session !== sharingSession/, "Late GPS writes must not reactivate a stopped session.");
assert.match(source, /visibilitychange/, "Sharing must stop when the app moves to the background.");
assert.match(source, /if\(!sharing \|\| session !== sharingSession \|\| sending \|\| !selectedBookingId\) return/, "No location writes may occur before explicit opt-in or after a session is stopped.");
assert.match(source, /setTimeout|30000/, "Location writes must be throttled.");
assert.match(theme, /\.yb-driver-location/, "Live location control must use the YESBOSS theme.");
assert.match(html, /driver-live-location\.js\?v=20261222-live-location-v1/, "Both app entrypoints must load the location module.");
console.log("YESBOSS driver live-location checks passed.");

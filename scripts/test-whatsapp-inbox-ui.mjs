import assert from "node:assert/strict";
import fs from "node:fs";

const source = fs.readFileSync(new URL("../whatsapp-inbox.js", import.meta.url), "utf8");
const served = fs.readFileSync(new URL("../public/whatsapp-inbox.js", import.meta.url), "utf8");
const theme = fs.readFileSync(new URL("../brand-theme.css", import.meta.url), "utf8");
const servedTheme = fs.readFileSync(new URL("../public/brand-theme.css", import.meta.url), "utf8");
const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
const servedHtml = fs.readFileSync(new URL("../public/index.html", import.meta.url), "utf8");

assert.equal(source, served, "root and served WhatsApp inbox modules must match");
assert.equal(theme, servedTheme, "root and served theme must match");
assert.equal(html, servedHtml, "root and served entrypoints must match");
assert.match(source, /allowedRoles = new Set\(\["admin","manager","staff"\]\)/, "Inbox must restrict access to office roles.");
assert.match(source, /currentProfile\.is_active !== false/, "Inbox must reject inactive accounts.");
assert.match(source, /from\("whatsapp_inbox"\)/, "Inbox must use the verified webhook message table.");
for (const field of ["from_phone","contact_name","message_type","message_text","processing_status","received_at","booking_id"]) {
  assert.ok(source.includes(field), "Inbox must display field " + field);
}
assert.match(source, /update\(\{ processing_status: status, processed_at:/, "Inbox status changes must record processing time.");
assert.match(source, /\["pending","reviewed","ignored"\]\.includes\(status\)/, "Inbox may only use valid review transitions.");
assert.match(source, /bulkBookingText/, "Office must be able to send message text into the existing bulk booking parser.");
assert.match(source, /esc\(text\)/, "Incoming WhatsApp text must be escaped before display.");
assert.ok(!source.includes("setTimeout(() => observer.disconnect()"), "Inbox must remain available if Office logs in after the initial splash.");
assert.ok(!source.includes("innerHTML = row.raw_payload"), "Raw webhook payload must never be rendered as HTML.");
assert.match(theme, /\.yb-wa-message/, "WhatsApp inbox message cards must be styled.");
assert.match(html, /whatsapp-inbox\.js\?v=20261222-inbox-v2/, "Entry points must load the inbox module.");
console.log("YESBOSS WhatsApp inbox UI checks passed.");

assert.match(source, /data-wa-status/, "Inbox actions must use safe data attributes.");
assert.match(source, /addEventListener\("click", event =>/, "Inbox actions must use delegated click handling.");
assert.ok(!source.includes("onclick="), "Inbox must not interpolate message IDs into inline JavaScript.");

assert.match(source, /let loadVersion = 0/, "Inbox filter loads must use a monotonic request version.");
assert.match(source, /requestVersion !== loadVersion/, "Older inbox responses must not overwrite a newer filter view.");
assert.match(source, /!target\.isConnected/, "Inbox must ignore responses after its view is removed.");

assert.match(source, /updatingMessageIds = new Set\(\)/, "Inbox status writes must track in-flight message updates.");
assert.match(source, /updatingMessageIds\.has\(key\)/, "Repeated status actions for the same message must be blocked.");
assert.match(source, /button\.disabled = true/, "A status action must disable its clicked button while saving.");
assert.match(source, /updatingMessageIds\.delete\(key\)/, "Status action locks must always be released.");

assert.match(source, /void setStatus\(id, "reviewed", null\)/,
  "Transferring a WhatsApp message to the bulk editor must mark it reviewed, not converted.");
assert.match(source, /only a verified booking link may be marked converted/,
  "The inbox must not claim conversion merely because message text was copied.");

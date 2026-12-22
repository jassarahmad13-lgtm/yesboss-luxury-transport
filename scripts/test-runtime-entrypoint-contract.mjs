import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
const sw = readFileSync(new URL("../public/service-worker.js", import.meta.url), "utf8");
const rootApp = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const publicApp = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const rootOps = readFileSync(new URL("../operations.js", import.meta.url), "utf8");
const publicOps = readFileSync(new URL("../public/operations.js", import.meta.url), "utf8");
const rootAudit = readFileSync(new URL("../audit.js", import.meta.url), "utf8");
const publicAudit = readFileSync(new URL("../public/audit.js", import.meta.url), "utf8");

assert.equal(rootApp, publicApp, "Root and public app entrypoints must remain identical.");
assert.equal(rootOps, publicOps, "Root and public operations modules must remain identical.");
assert.equal(rootAudit, publicAudit, "Root and public audit modules must remain identical.");

const appIndex = html.indexOf('src="/app.js');
const customerIndex = html.indexOf('src="/customer.js');
const operationsIndex = html.indexOf('src="/operations.js');
const auditIndex = html.indexOf('src="/audit.js');
for (const [name, index] of [["app.js", appIndex], ["customer.js", customerIndex], ["operations.js", operationsIndex], ["audit.js", auditIndex]]) {
  assert.ok(index >= 0, `The production HTML entrypoint must load ${name}.`);
}
assert.ok(appIndex < customerIndex && customerIndex < operationsIndex && operationsIndex < auditIndex,
  "Deferred scripts must load app globals before customer, operations and audit modules.");
for (const name of ["app.js", "customer.js", "operations.js", "audit.js"]) {
  assert.match(html, new RegExp(name.replace(".", "\\\\.") + "\\\\?v="),
    `${name} must carry a version query so installed clients can refresh cached code.`);
}
assert.match(sw, /request\.method !== "GET"/, "Service worker must not intercept non-GET requests.");
assert.match(sw, /url\.origin !== self\.location\.origin/, "Service worker must not intercept cross-origin API/auth traffic.");
assert.match(sw, /\/rest\/|\/auth\/|\/storage\//, "Service worker must explicitly bypass Supabase API/auth/storage paths.");
assert.match(sw, /fetch\(request\)\.then/, "Online-first asset strategy must remain in place.");
console.log("YESBOSS runtime entrypoint order, mirrored modules, cache-busting and service-worker network safety passed.");

import assert from "node:assert/strict";
import fs from "node:fs";

const source = fs.readFileSync(new URL("../driver-tools.js", import.meta.url), "utf8");
const served = fs.readFileSync(new URL("../public/driver-tools.js", import.meta.url), "utf8");
const theme = fs.readFileSync(new URL("../brand-theme.css", import.meta.url), "utf8");
const servedTheme = fs.readFileSync(new URL("../public/brand-theme.css", import.meta.url), "utf8");
const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
const servedHtml = fs.readFileSync(new URL("../public/index.html", import.meta.url), "utf8");

assert.equal(source, served, "root and served driver tools modules must match");
assert.equal(theme, servedTheme, "root and served theme must match");
assert.equal(html, servedHtml, "root and served entrypoints must match");
assert.match(source, /String\(currentProfile\.role \|\| ""\)\.toLowerCase\(\) === "driver"/, "Driver self-service must be restricted to driver accounts.");
assert.match(source, /from\("driver_shifts"\)/, "Driver must see their scheduled shifts.");
assert.match(source, /from\("driver_attendance"\)/, "Driver must see their attendance history.");
assert.match(source, /from\("driver_leave_requests"\)/, "Driver must see and request leave.");
assert.match(source, /\.eq\("driver_id",currentUser\.id\)/, "All personal records must be scoped to the signed-in driver.");
assert.match(source, /driver_id:currentUser\.id,start_date:start,end_date:end,leave_type:type,reason/, "Leave request must submit only owner-scoped request fields.");
assert.match(source, /\["annual","sick","emergency","unpaid","other"\]/, "Leave type must be validated against database options.");
assert.match(source, /end < start/, "Leave end date must not precede its start date.");
assert.match(source, /\.insert\(\{\s*driver_id:currentUser\.id/, "Leave requests must be created for the authenticated driver and use the database pending default.");
assert.ok(!source.includes(".from(\"driver_payroll\")"), "Do not expose admin-only payroll records to drivers.");
assert.match(theme, /\.yb-driver-self-service/, "Driver self-service needs branded responsive styles.");
assert.match(html, /driver-tools\.js\?v=20261222-selfservice-v2/, "Both app entrypoints must load driver tools.");
console.log("YESBOSS driver self-service checks passed.");

assert.match(source, /let loadVersion = 0/, "Driver refreshes must version asynchronous loads.");
assert.match(source, /requestVersion !== loadVersion/, "Stale driver schedule responses must not overwrite newer results.");
assert.match(source, /!shiftsNode\?\.isConnected/, "Driver loads must ignore responses after their workspace is removed.");
assert.ok(!source.includes("if (loading || !canUse()) return"), "A refresh must be able to supersede a slow previous request.");

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const customer = readFileSync(new URL("../public/customer.js", import.meta.url), "utf8");
const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");

assert.match(app, /if\s*\(role\s*===\s*["']customer["']\)[\s\S]*?showCustomerDashboard\(profile\)/,
  "Authenticated customer role must route to its portal.");
assert.match(customer, /async function showCustomerDashboard\(profile\)/,
  "Customer dashboard implementation must exist.");
assert.match(html, /app\.js[^>]*defer[^>]*>[\s\S]*customer\.js[^>]*defer/,
  "Customer portal must load after app.js so shared auth globals are initialized first.");
for (const globalName of ["appHeader", "escapeText", "logoutUser", "currentUser", "currentProfile", "db"]) {
  assert.ok(app.includes(globalName), "Main app must provide shared global " + globalName + ".");
}
for (const rpc of ["yesboss_get_my_customer_bookings", "yesboss_review_customer_booking_request", "yesboss_convert_customer_request_to_booking"]) {
  assert.ok(customer.includes(rpc), "Customer module must retain expected RPC " + rpc + ".");
}
assert.match(customer, /\.eq\(["']customer_user_id["'],\s*currentUser\.id\)/,
  "Customer request history must be scoped to the authenticated user.");
assert.match(customer, /currentProfile\?\.role[\s\S]*?["']customer["']/,
  "Ride requests must be guarded by the customer role.");
console.log("YESBOSS customer portal integration checks passed.");

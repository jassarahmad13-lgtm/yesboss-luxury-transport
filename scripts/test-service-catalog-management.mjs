import fs from "node:fs";
import assert from "node:assert/strict";

const app = fs.readFileSync("app.js", "utf8");
const servedApp = fs.readFileSync("public/app.js", "utf8");
const customer = fs.readFileSync("customer.js", "utf8");
const manager = fs.readFileSync("public/service-catalog-management.js", "utf8");
const html = fs.readFileSync("public/index.html", "utf8");
const serviceWorker = fs.readFileSync("public/service-worker.js", "utf8");

assert.equal(servedApp, app, "Root and served office dashboard sources must remain identical.");
assert.equal(fs.readFileSync("public/customer.js", "utf8"), customer, "Customer bundles must remain mirrored.");
assert.match(app, /id: "service-catalog"[\s\S]*customerServiceCatalog/, "Office dashboard must expose a customer service and pricing category.");
assert.match(app, /id="customerServiceCatalog"/, "The Office dashboard must contain the customer catalogue editor panel.");
assert.match(app, /group\.id === "service-catalog"[\s\S]*loadYesbossServiceCatalogAdmin/, "Opening the pricing category must automatically load the company catalogue.");
assert.match(manager, /\["admin", "manager", "office"\]/, "Only active Office, Manager and Admin roles may manage the catalogue.");
assert.match(manager, /db\.from\("yesboss_service_catalog"\)/, "The manager must read the company service catalogue.");
assert.match(manager, /\.insert\(payload\)/, "The manager must allow the company to add catalogue items.");
assert.match(manager, /\.update\(payload\)/, "The manager must allow the company to edit catalogue items.");
assert.match(manager, /price_currency: "AED"/, "Fixed catalogue prices must be saved in AED.");
assert.match(manager, /price_mode: priceMode/, "The company must be able to choose fixed pricing or price on request.");
assert.match(manager, /active: byId\("yesbossCatalogActive"\)\.value === "true"/, "The company must be able to publish or hide a catalogue item.");
assert.match(customer, /db\.from\("yesboss_service_catalog"\)/, "The Customer portal must read the managed service catalogue.");
assert.match(html, /service-catalog-management\.js\?v=20261226-office-pricing-v1/, "The app must load the Office service catalogue manager.");
assert.match(serviceWorker, /"\/service-catalog-management\.js"/, "The Android offline shell must include the catalogue manager.");
console.log("YESBOSS office customer service catalogue and AED pricing manager checks passed.");

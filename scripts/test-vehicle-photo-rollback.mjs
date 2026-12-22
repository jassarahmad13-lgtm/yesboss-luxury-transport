import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const root = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const published = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
assert.equal(root, published, "Root and public app modules must remain identical.");

const start = root.indexOf("async function saveVehicle(event) {");
const end = root.indexOf("\nasync function removeVehicle(", start);
assert.ok(start >= 0 && end > start, "Vehicle save implementation must be present.");
const save = root.slice(start, end);

assert.match(save, /selectedPhoto\.type\]\s*\|\|\s*selectedPhoto\.size > 5 \* 1024 \* 1024/,
  "Vehicle photo uploads must restrict MIME types and size.");
assert.match(save, /if \(upload\.error\) \{[\s\S]*?if \(!recordId\)[\s\S]*?vehicles\)\.delete\(\)/,
  "A newly created vehicle row must be rolled back when photo upload fails.");
assert.match(save, /if \(photoUpdate\.error\) \{[\s\S]*?vehicle-photos\)\.remove\(\[storagePath\]\)[\s\S]*?if \(!recordId\)[\s\S]*?vehicles\)\.delete\(\)/,
  "Failed image metadata writes must clean the uploaded object and roll back a newly created vehicle.");
assert.match(save, /Vehicle photo cleanup warning/);
assert.match(save, /Vehicle record rollback warning/);
console.log("YESBOSS vehicle photo rollback contract passed.");

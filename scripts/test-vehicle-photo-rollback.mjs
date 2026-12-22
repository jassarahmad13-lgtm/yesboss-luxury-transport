import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const root = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const published = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
assert.equal(root, published, "Root and public app modules must remain identical.");

const start = root.indexOf("async function saveVehicle(event) {");
const end = root.indexOf("\nasync function removeVehicle(", start);
assert.ok(start >= 0 && end > start, "Vehicle save implementation must be present.");
const save = root.slice(start, end);

assert.ok(save.includes('["image/jpeg","image/png","image/webp"].includes(selectedPhoto.type)'),
  "Vehicle photo uploads must restrict MIME types.");
assert.ok(save.includes("selectedPhoto.size > 5 * 1024 * 1024"),
  "Vehicle photo uploads must enforce a 5 MB limit.");
const uploadFailure = save.indexOf("if (upload.error) {");
const metadataFailure = save.indexOf("if (photoUpdate.error) {");
assert.ok(uploadFailure >= 0 && metadataFailure > uploadFailure, "Both upload and metadata failures must be handled.");
assert.ok(save.slice(uploadFailure, metadataFailure).includes('if (!recordId)') &&
  save.slice(uploadFailure, metadataFailure).includes('db.from("vehicles").delete()'),
  "A newly created vehicle row must be rolled back when photo upload fails.");
const metadataBlock = save.slice(metadataFailure);
assert.ok(metadataBlock.includes('db.storage.from("vehicle-photos").remove([storagePath])'),
  "Failed image metadata writes must remove the uploaded object.");
assert.ok(metadataBlock.includes('if (!recordId)') &&
  metadataBlock.includes('db.from("vehicles").delete()'),
  "Failed image metadata writes must roll back a newly created vehicle.");
assert.ok(save.includes("Vehicle photo cleanup warning"));
assert.ok(save.includes("Vehicle record rollback warning"));
console.log("YESBOSS vehicle photo rollback contract passed.");

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const vehicleStart = source.indexOf("async function loadVehicles()");
const vehicleEnd = source.indexOf("async function editVehicle(", vehicleStart);
assert.ok(vehicleStart >= 0 && vehicleEnd > vehicleStart, "Fleet register loader must exist.");
const loader = source.slice(vehicleStart, vehicleEnd);
assert.match(loader, /colspan="10"/, "Fleet register empty/error rows must span all ten columns.");
for (const field of ["ownership_type", "owner_name", "registration_expiry", "insurance_expiry", "driver?.full_name", "status"]) {
  assert.ok(loader.includes(field), "Fleet register must display " + field + ".");
}
assert.match(loader, /Reg: .*Not set.*Ins: .*Not set/, "Missing expiry dates must be visible, not silently hidden.");

const complianceStart = source.indexOf("async function loadFleetCompliance()");
const complianceEnd = source.indexOf("async function loadVehicles()", complianceStart);
const compliance = source.slice(complianceStart, complianceEnd);
assert.match(compliance, /timeZone: "Asia\/Dubai"/, "Compliance calendar must use Dubai local date.");
assert.match(compliance, /T00:00:00Z/, "Compliance date comparisons must be timezone independent.");

const exportStart = source.indexOf("async function exportFleetRegister()");
const exportEnd = source.indexOf("async function removeVehicle(", exportStart);
assert.ok(exportStart >= 0 && exportEnd > exportStart, "Fleet Excel export must exist.");
const exportSource = source.slice(exportStart, exportEnd);
for (const field of ["plate_number", "vehicle_type", "registration_expiry", "insurance_expiry", "salik_tag_reference", "fuel_card_reference"]) {
  assert.ok(exportSource.includes(field), "Fleet export must include " + field + ".");
}
assert.match(exportSource, /yesbossExportExcel\(/, "Fleet register must export an Excel workbook.");
assert.match(source, /onclick="exportFleetRegister\(\)"/, "Fleet export control must be available in the app.");
console.log("YESBOSS fleet register, compliance timezone and Excel export tests passed.");

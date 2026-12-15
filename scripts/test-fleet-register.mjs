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
assert.match(compliance, /expiry not recorded/, "Missing registration/insurance dates must appear as compliance alerts.");
assert.match(compliance, /date invalid/, "Invalid document dates must be surfaced for correction.");

const exportStart = source.indexOf("async function exportFleetRegister()");
const exportEnd = source.indexOf("async function removeVehicle(", exportStart);
assert.ok(exportStart >= 0 && exportEnd > exportStart, "Fleet Excel export must exist.");
const exportSource = source.slice(exportStart, exportEnd);
for (const field of ["plate_number", "vehicle_type", "registration_expiry", "insurance_expiry", "salik_tag_reference", "fuel_card_reference"]) {
  assert.ok(exportSource.includes(field), "Fleet export must include " + field + ".");
}
assert.match(exportSource, /yesbossExportExcel\(/, "Fleet register must export an Excel workbook.");
assert.match(source, /onclick="exportFleetRegister\(\)"/, "Fleet export control must be available in the app.");

const dispatchComplianceStart = source.indexOf("function yesbossVehicleCompliance(");
const dispatchComplianceEnd = source.indexOf("async function suggestAndAssignDriver(", dispatchComplianceStart);
assert.ok(dispatchComplianceStart >= 0 && dispatchComplianceEnd > dispatchComplianceStart, "Vehicle dispatch compliance helper must exist.");
const complianceHelper = new Function(source.slice(dispatchComplianceStart, dispatchComplianceEnd) +
  "; return yesbossVehicleCompliance;")();
assert.deepEqual(complianceHelper({
  registration_expiry:"2026-12-15", insurance_expiry:"2027-01-01"
},"2026-12-15"), {eligible:true,expired:[],missing:[]},
"Expiry today remains valid for the full Dubai calendar day.");
assert.deepEqual(complianceHelper({
  registration_expiry:"2026-12-14", insurance_expiry:"2027-01-01"
},"2026-12-15"), {eligible:false,expired:["Registration"],missing:[]},
"Expired registration must block automatic dispatch.");
assert.deepEqual(complianceHelper({
  registration_expiry:"2027-01-01", insurance_expiry:"2026-12-14"
},"2026-12-15"), {eligible:false,expired:["Insurance"],missing:[]},
"Expired insurance must block automatic dispatch.");
assert.deepEqual(complianceHelper({
  registration_expiry:null, insurance_expiry:null
},"2026-12-15"), {eligible:false,expired:[],missing:["Registration","Insurance"]},
"Missing expiry dates must block automatic dispatch until verified.");
assert.deepEqual(complianceHelper({
  registration_expiry:"not-a-date", insurance_expiry:"2027-01-01"
},"2026-12-15"), {eligible:false,expired:[],missing:["Registration date invalid"]},
"Invalid document dates must block automatic dispatch.");
const dispatchStart = source.indexOf("async function suggestAndAssignDriver(");
const dispatchEnd = source.indexOf("async function ", dispatchStart + 20);
const dispatch = source.slice(dispatchStart, dispatchEnd);
assert.match(dispatch,/registration_expiry,insurance_expiry/,"Smart dispatch must load vehicle document expiry dates.");
assert.match(dispatch,/yesbossVehicleCompliance\(vehicle,\s*booking\.booking_date\)/,"Smart dispatch must validate vehicle documents through the booking date.");
assert.match(dispatch,/Automatic dispatch blocked: vehicle documents are incomplete or expired/,"Dispatch must explain missing or expired compliance documents.");

console.log("YESBOSS fleet register, compliance timezone, Excel export and dispatch compliance tests passed.");

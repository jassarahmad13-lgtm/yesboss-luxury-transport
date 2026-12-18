import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const start = source.indexOf("function yesbossSpreadsheetRowsToBookingBlocks(");
const end = source.indexOf("\nasync function readWhatsAppBookingFile(", start);
assert.notEqual(start, -1, "Spreadsheet row converter must exist.");
assert.ok(end > start, "Spreadsheet converter boundary must exist.");
const spreadsheetHelpers = new Function(source.slice(start, end) + "; return {yesbossSpreadsheetRowsToBookingBlocks,yesbossSpreadsheetWorkbookToBookingBlocks};")();
const convert = spreadsheetHelpers.yesbossSpreadsheetRowsToBookingBlocks;

const blocks = convert([
  {
    "Guest Name": "IZOITKO KRISTINA",
    "Phone": "+971501234567",
    "Pickup Location": "DWC",
    "Drop-off": "Voco Dubai The Palm",
    "Flight Number": "DP 793",
    "Transfer Type": "Arrival",
    "Pickup Time": "5:35 PM",
    "Booking Date": "13-Dec-2026",
    "Reference": "Alkhalidia",
    "Vehicle Type": "SUV"
  },
  {
    "Guest Name": "Another Guest",
    "Phone": "",
    "Pickup Location": "DXB Terminal 3",
    "Drop-off": "Downtown Dubai",
    "Flight Number": "",
    "Transfer Type": "Departure",
    "Pickup Time": "06:45 AM",
    "Booking Date": "14-Dec-2026",
    "Reference": "",
    "Vehicle Type": "Sedan"
  }
]);
assert.equal(blocks.length, 2, "Each spreadsheet row must become one booking block.");
assert.match(blocks[0], /Customer: IZOITKO KRISTINA/);
assert.match(blocks[0], /From: DWC/);
assert.match(blocks[0], /Pickup time: 5:35 PM/);
assert.match(blocks[1], /Customer: Another Guest/);
assert.match(blocks[1], /Transfer: Departure/);
assert.deepEqual(convert([]), []);
assert.throws(() => convert([{"Name":"Missing headers"}]), /headings not recognized/);
const workbook = {
  SheetNames: ["Cover", "Bookings Day 1", "Bookings Day 2"],
  Sheets: {
    "Cover": {rows:[{"Title":"Daily Transport Schedule"}]},
    "Bookings Day 1": {rows:[{"Guest Name":"Guest One","Pickup":"DXB","Drop-off":"Hotel One","Date":"13/12/2026","Pickup Time":"09:00"}]},
    "Bookings Day 2": {rows:[{"Guest Name":"Guest Two","Pickup":"DWC","Drop-off":"Hotel Two","Date":"14/12/2026","Pickup Time":"10:00"}]}
  }
};
const allSheetBlocks = spreadsheetHelpers.yesbossSpreadsheetWorkbookToBookingBlocks(workbook,{utils:{sheet_to_json:sheet=>sheet.rows}});
assert.equal(allSheetBlocks.length,2,"All booking worksheets must be imported, not only the first tab.");
assert.match(allSheetBlocks[1],/Customer: Guest Two/);
assert.throws(()=>spreadsheetHelpers.yesbossSpreadsheetWorkbookToBookingBlocks({SheetNames:["Empty"],Sheets:{Empty:{rows:[]}}},{utils:{sheet_to_json:sheet=>sheet.rows}}),/No booking rows found/);

const duplicateStart = source.indexOf("function bulkDuplicateFingerprint(");
const duplicateEnd = source.indexOf("async function previewBulkBookings(", duplicateStart);
assert.notEqual(duplicateStart, -1, "Bulk duplicate fingerprint helper must exist.");
assert.ok(duplicateEnd > duplicateStart, "Duplicate helper boundary must exist.");
const fingerprint = new Function(source.slice(duplicateStart, duplicateEnd) + "; return bulkDuplicateFingerprint;")();
const original = {
  guest_name: "Same Guest", booking_date: "2026-12-14", pickup_time: "09:30:00",
  pickup_location: "DXB Terminal 3", dropoff_location: "Downtown Dubai"
};
assert.equal(fingerprint(original), fingerprint({...original,guest_name:" same   guest ",pickup_time:"09:30"}), "Whitespace and case differences should not bypass duplicate matching.");
assert.notEqual(fingerprint(original), fingerprint({...original,dropoff_location:"Dubai Marina"}), "Different routes must not be marked as the same booking.");
assert.match(source, /Reference already exists in YESBOSS/);
assert.match(source, /Same guest, date, time and route already exist/);
assert.match(source, /Duplicate check could not be completed\. Import is blocked for safety/);

assert.match(source, /data-bulk-edit="\$\{i\}"/);
assert.match(source, /data-bulk-field="pickup_location"/);
assert.match(source, /data-bulk-field="dropoff_location"/);
assert.match(source, /data-bulk-field="guest_phone"/);
assert.match(source, /data-bulk-field="flight_number"/);
assert.match(source, /data-bulk-field="trip_type"/);
assert.match(source, /recheckEditedBulkBookings/);
assert.match(source, /previewBulkBookings\(true\)/);

assert.match(source, /db\.rpc\("yesboss_bulk_create_bookings", \{p_bookings:batches\[index\],p_auto_assign:autoAssign\}\)/, "Each sequential batch must call the exact RPC created by the Supabase migration.");
assert.doesNotMatch(source, /yesboss_bulk_create_bookings_v2/, "The client must not call an undeployed v2 RPC.");

console.log("YESBOSS Excel/CSV, duplicate detection and editable preview tests passed.");

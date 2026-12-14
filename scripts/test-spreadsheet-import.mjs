import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const start = source.indexOf("function yesbossSpreadsheetRowsToBookingBlocks(");
const end = source.indexOf("\nasync function readWhatsAppBookingFile(", start);
assert.notEqual(start, -1, "Spreadsheet row converter must exist.");
assert.ok(end > start, "Spreadsheet converter boundary must exist.");
const convert = new Function(source.slice(start, end) + "; return yesbossSpreadsheetRowsToBookingBlocks;")();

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
console.log("YESBOSS Excel/CSV row conversion tests passed.");

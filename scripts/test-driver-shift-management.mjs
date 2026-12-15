import assert from "node:assert/strict";
import fs from "node:fs";

const app = fs.readFileSync("public/app.js", "utf8");
const migration = fs.readFileSync("supabase/migrations/20261215170000_prevent_overlapping_driver_shifts.sql", "utf8");

assert.match(app, /id="shiftRecordId"/, "Shift form must support editing an existing record.");
assert.match(app, /id="shiftStatus"/, "Shift form must expose all supported statuses.");
assert.match(app, /async function editDriverShift\(id\)/, "Office staff must be able to load a shift for editing.");
assert.match(app, /async function setDriverShiftStatus\(id,status\)/, "Shift lifecycle actions must be available.");
assert.match(app, /async function loadDriverShifts\(\)/, "Shift register must load records.");
assert.match(app, /async function saveDriverShift\(e\)/, "Shift form must save records.");
assert.match(app, /\.in\("status",\["scheduled","confirmed"\]\)/, "Only active shifts should block another shift.");
assert.match(app, /\.neq\("id",id\)/, "Editing a shift must exclude itself from overlap checks.");
assert.match(app, /UPDATE DRIVER SHIFT/, "Edit mode must be clearly identified.");
assert.match(app, /CONFIRM/, "Scheduled shifts must be confirmable.");
assert.match(app, /COMPLETE/, "Confirmed shifts must be completable.");
assert.match(app, /CANCEL/, "Active shifts must be cancellable.");
assert.match(app, /Invalid shift transition/, "Shift lifecycle transitions must be validated.");
assert.match(app, /scheduled:\["confirmed","cancelled"\]/, "Scheduled shifts may only be confirmed or cancelled.");
assert.match(app, /confirmed:\["completed","cancelled"\]/, "Confirmed shifts may only be completed or cancelled.");
assert.match(migration, /pg_advisory_xact_lock/, "Concurrent shift writes must be serialized per driver.");
assert.match(migration, /tstzrange\(s\.shift_start, s\.shift_end, '\[\)'\)/, "Database must reject intersecting active shift windows.");
assert.match(migration, /s\.status in \('scheduled', 'confirmed'\)/, "Cancelled/completed shifts must not block future shifts.");
const timeStart = app.indexOf("function driverShiftLocalInput(");
const timeEnd = app.indexOf("function resetDriverShiftForm(", timeStart);
assert.ok(timeStart >= 0 && timeEnd > timeStart, "Dubai shift timezone helpers must exist.");
const timeHelpers = new Function(app.slice(timeStart, timeEnd) + "; return {driverShiftLocalInput,driverShiftTimestamp,driverShiftDisplay};")();
assert.equal(timeHelpers.driverShiftLocalInput("2026-12-15T06:00:00.000Z"), "2026-12-15T10:00", "Shift edit form must display Dubai time regardless of device timezone.");
assert.equal(timeHelpers.driverShiftTimestamp("2026-12-15T10:00"), "2026-12-15T06:00:00.000Z", "Shift form must store Dubai 10:00 as the correct UTC timestamp.");
assert.equal(timeHelpers.driverShiftTimestamp("2026-02-31T10:00"), null, "Invalid calendar dates must be rejected.");
assert.equal(timeHelpers.driverShiftTimestamp("2026-12-15T25:00"), null, "Invalid clock times must be rejected.");
assert.ok(app.includes("driverShiftDisplay(x.shift_start)"), "Shift register start times must display in Dubai timezone.");
assert.ok(app.includes("driverShiftDisplay(x.shift_end)"), "Shift register end times must display in Dubai timezone.");

const attendanceStart = app.indexOf("function driverAttendanceTimeDisplay(");
const attendanceEnd = app.indexOf("async function loadAttendanceRegister(", attendanceStart);
assert.ok(attendanceStart >= 0 && attendanceEnd > attendanceStart, "Dubai attendance display helper must exist.");
const attendanceHelper = new Function(app.slice(attendanceStart, attendanceEnd) + "; return driverAttendanceTimeDisplay;")();
assert.equal(attendanceHelper("2026-12-15T06:00:00.000Z"), "10:00", "Attendance times must display in Dubai timezone regardless of device timezone.");
assert.equal(attendanceHelper(null), "—", "Missing attendance times must display safely.");
const attendanceStartSave = app.indexOf("async function saveDriverAttendance()");
const attendanceEndSave = app.indexOf("async function loadLeaveRequests()", attendanceStartSave);
const attendanceSave = app.slice(attendanceStartSave, attendanceEndSave);
assert.match(attendanceSave, /driverShiftTimestamp\(date\+"T"\+t\)/, "Attendance clock times must be converted from Dubai local time to UTC.");
assert.match(attendanceSave, /Enter valid attendance times for the selected Dubai date/, "Invalid attendance times must be rejected.");
assert.doesNotMatch(attendanceSave, /new Date\(date\+"T"\+t\)\.toISOString\(\)/, "Attendance save must not depend on the browser timezone.");

console.log("Driver Shift Management checks passed.");

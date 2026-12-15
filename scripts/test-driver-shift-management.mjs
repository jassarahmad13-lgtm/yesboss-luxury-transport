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
const attendanceTimestampStart=app.indexOf("function driverAttendanceTimestamp(");
const attendanceTimestampEnd=app.indexOf("function driverAttendanceTimeDisplay(",attendanceTimestampStart);
assert.ok(attendanceTimestampStart>=0&&attendanceTimestampEnd>attendanceTimestampStart,"Attendance timestamp helper must exist.");
const shiftHelperStart=app.indexOf("function driverShiftTimestamp(");
const shiftHelperEnd=app.indexOf("function driverShiftDisplay(",shiftHelperStart);
const attendanceTimestamp=new Function(app.slice(shiftHelperStart,shiftHelperEnd)+app.slice(attendanceTimestampStart,attendanceTimestampEnd)+"; return driverAttendanceTimestamp;")();
assert.equal(attendanceTimestamp("2026-12-15","22:00"),"2026-12-15T18:00:00.000Z","Dubai 22:00 clock-in must convert to UTC.");
assert.equal(attendanceTimestamp("2026-12-15","02:00",true),"2026-12-15T22:00:00.000Z","Overnight Dubai 02:00 clock-out must be stored on the following local day (UTC timestamp).");
assert.equal(attendanceTimestamp("2026-02-31","02:00"),null,"Invalid attendance dates must be rejected.");
assert.equal(attendanceTimestamp("2026-12-15","25:00"),null,"Invalid attendance clock times must be rejected.");
assert.equal(attendanceHelper("2026-12-15T06:00:00.000Z"), "10:00", "Attendance times must display in Dubai timezone regardless of device timezone.");
assert.equal(attendanceHelper(null), "—", "Missing attendance times must display safely.");
const attendanceStartSave = app.indexOf("async function saveDriverAttendance()");
const attendanceEndSave = app.indexOf("async function loadLeaveRequests()", attendanceStartSave);
const attendanceSave = app.slice(attendanceStartSave, attendanceEndSave);
assert.match(attendanceSave, /driverAttendanceTimestamp\(date,ci\)/, "Attendance clock-in must be converted from Dubai local time to UTC.");
assert.match(attendanceSave, /clock-out must be after clock-in/, "Invalid attendance time ordering must be rejected.");
assert.match(attendanceSave, /driverAttendanceTimestamp\(date,co,Boolean\(ci&&co<ci\)\)/, "Overnight clock-out must roll into the next Dubai calendar day.");
assert.doesNotMatch(attendanceSave, /new Date\(date\+"T"\+t\)\.toISOString\(\)/, "Attendance save must not depend on the browser timezone.");

console.log("Driver Shift Management checks passed.");

const shiftStatusStart = app.indexOf("async function setDriverShiftStatus(");
const shiftStatusEnd = app.indexOf("async function saveDriverShift(", shiftStatusStart);
const shiftStatus = app.slice(shiftStatusStart, shiftStatusEnd);
assert.match(shiftStatus, /\.eq\("status",current\.status\)\.select\("id"\)\.maybeSingle\(\)/, "Shift transitions must use an optimistic status check and verify the updated row.");
assert.match(shiftStatus, /Shift changed elsewhere/, "Concurrent shift changes must not be reported as successful.");
const attendanceSaveStart = app.indexOf("async function saveDriverAttendance()");
const attendanceSaveEnd = app.indexOf("async function loadLeaveRequests()", attendanceSaveStart);
const attendanceSaveBlock = app.slice(attendanceSaveStart, attendanceSaveEnd);
assert.match(attendanceSaveBlock, /\.select\("driver_id"\)\.single\(\)/, "Attendance save must verify the persisted row.");
const leaveStart = app.indexOf("async function reviewDriverLeave(");
const leaveEnd = app.indexOf("async function submitDriverLeave(", leaveStart);
const leaveReview = app.slice(leaveStart, leaveEnd);
assert.match(leaveReview, /\.select\("id"\)\.maybeSingle\(\)/, "Leave review must verify a pending request was actually updated.");
assert.match(leaveReview, /no longer pending or you do not have permission/, "Concurrent leave reviews must be reported accurately.");

const driverProfileStart=app.indexOf("async function showDriverProfile(");
const driverProfileEnd=app.indexOf("async function saveDriverPrivateProfile(",driverProfileStart);
const driverProfile=app.slice(driverProfileStart,driverProfileEnd);
for(const field of ['driver_shifts','driver_attendance','driver_leave_requests','registration_expiry','insurance_expiry','driverShiftDisplay(x.shift_start)','driverAttendanceTimeDisplay(x.clock_in)']){
 assert.ok(driverProfile.includes(field),"Driver profile must show operational history / fleet compliance: "+field);
}
assert.match(driverProfile,/Driver profile is incomplete because some records could not be loaded/,"Partial profile failures must be visible instead of showing misleading empty data.");

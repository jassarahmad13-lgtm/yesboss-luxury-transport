import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const index = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
const sw = readFileSync(new URL("../public/service-worker.js", import.meta.url), "utf8");
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

const helperStart = app.indexOf("function buildYesbossBusinessAnalytics(");
const helperEnd = app.indexOf("\nlet yesbossReportAnalytics", helperStart);
assert.ok(helperStart >= 0 && helperEnd > helperStart, "Business analytics helper must exist.");
const build = new Function(app.slice(helperStart, helperEnd) + "; return buildYesbossBusinessAnalytics;")();

const report = build([
  { booking_date:"2026-12-01", pickup_time:"08:15", status:"completed", assigned_driver:"d1" },
  { booking_date:"2026-12-01", pickup_time:"08:45", status:"cancelled", assigned_driver:null },
  { booking_date:"2026-12-02", pickup_time:"17:30", status:"assigned", assigned_driver:"d2" },
  { booking_date:"2026-12-03", pickup_time:"17:45", status:"completed", assigned_driver:"d1" },
  { booking_date:"2026-11-30", pickup_time:"08:00", status:"completed", assigned_driver:"d3" },
  { booking_date:"2026-12-02", pickup_time:"25:00", status:"pending", assigned_driver:null }
], "2026-12-01", "2026-12-03");

assert.equal(report.total, 5, "Only bookings inside the selected date range are counted.");
assert.equal(report.completed, 2);
assert.equal(report.cancelled, 1);
assert.equal(report.assigned, 3);
assert.equal(report.unassigned, 1, "Cancelled bookings are not counted as dispatch work awaiting assignment.");
assert.equal(report.completionRate, 40);
assert.equal(report.assignmentRate, 60);
assert.equal(report.averagePerDay, 5/3);
assert.equal(report.peakHour, 8);
assert.equal(report.peakHourBookings, 2);
assert.deepEqual(report.daily.map(d => d.total), [2,2,1]);
assert.deepEqual(report.daily.map(d => d.unassigned), [0,1,0]);

const empty = build([], "2026-12-01", "2026-12-02");
assert.equal(empty.total, 0);
assert.equal(empty.completionRate, 0);
assert.equal(empty.averagePerDay, 0);
assert.equal(empty.peakHour, null);
assert.deepEqual(empty.daily.map(d => d.date), ["2026-12-01","2026-12-02"]);
assert.throws(() => build([], "2026-02-30", "2026-03-01"), /valid ISO date range/);
assert.throws(() => build([], "2026-12-02", "2026-12-01"), /valid ISO date range/);
assert.throws(() => build([], "2020-01-01", "2031-01-01"), /ten years/);

assert.match(app, /\.range\(reportOffset, reportOffset \+ reportPageSize - 1\)/, "Business reports must page beyond the default 1,000-row response limit.");
assert.match(app, /\.order\("id", \{ ascending: true \}\)[\s\S]*?\.range\(reportOffset/, "Stable ordering must prevent page overlap when multiple bookings share a pickup time.");
assert.match(app, /const reportDays =/);
assert.match(app, /reporting period of ten years or less/);
assert.match(app, /const visibleDays = analytics\.daily\.slice\(-90\)/, "Long date ranges must keep the on-screen daily trend bounded.");
assert.match(app, /Export includes all days/);
assert.match(app, /reportMaxRows = 20000/, "Large report retrieval must have an explicit safety cap.");
assert.match(app, /Maximum 20,000 rows reached/, "Reports must disclose when the safety cap is reached.");
assert.match(app, /buildYesbossBusinessAnalytics\(list, start, end\)/);
assert.match(app, /function exportBusinessAnalytics\(\)/);
assert.match(app, /YESBOSS-Business-Analytics-/);
assert.match(app, /id="reportTrendChart"/);
assert.match(app, /id="reportAnalyticsRows"/);
assert.match(app, /id="reportCompletionRate"/);
assert.match(app, /id="reportAssignmentRate"/);
assert.match(app, /id="reportDailyAverage"/);
assert.match(app, /todayCompletedBookings/);
assert.match(app, /todayUnassignedBookings/);
assert.match(index, /app\\.js\\?v=20261218-startup-diagnostics-v3/, "The app entry point must use the current startup diagnostic cache version.");
assert.match(sw, /yesboss-shell-v104-startup-recovery/);
assert.match(pkg.scripts["web:check"], /test-business-analytics\.mjs/);
console.log("YESBOSS Stage 8 business analytics, trend, KPI, paging and export tests passed.");

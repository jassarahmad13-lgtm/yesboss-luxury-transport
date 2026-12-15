import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app=readFileSync(new URL("../public/app.js",import.meta.url),"utf8");
const finance=readFileSync(new URL("../public/finance.js",import.meta.url),"utf8");
const fleet=readFileSync(new URL("../public/fleet.js",import.meta.url),"utf8");
const index=readFileSync(new URL("../public/index.html",import.meta.url),"utf8");
const sw=readFileSync(new URL("../public/service-worker.js",import.meta.url),"utf8");
const rangeStart=fleet.indexOf("function yesbossDubaiDateRangeForFleet(");
const rangeEnd=fleet.indexOf("async function loadFleetPerformance(",rangeStart);
assert.ok(rangeStart>=0&&rangeEnd>rangeStart,"Dubai fleet reporting range helper must exist.");
const rangeHelper=new Function(fleet.slice(rangeStart,rangeEnd)+"; return yesbossDubaiDateRangeForFleet;")();
assert.deepEqual(rangeHelper("2026-12-15",7),{
 startDate:"2026-12-09",endDate:"2026-12-16",
 startAt:"2026-12-09T00:00:00+04:00",endAt:"2026-12-16T00:00:00+04:00"
},"Fleet timestamp ledgers must use exact Dubai calendar-day boundaries.");
assert.deepEqual(rangeHelper("2026-12-15",1),{
 startDate:"2026-12-15",endDate:"2026-12-16",
 startAt:"2026-12-15T00:00:00+04:00",endAt:"2026-12-16T00:00:00+04:00"
},"One-day fleet reports must include exactly one Dubai calendar day.");
assert.match(fleet,/gte\("transaction_at",range\.startAt\)\.lt\("transaction_at",range\.endAt\)/g);
const start=fleet.indexOf("function yesbossFleetNumber(");
const end=fleet.indexOf("function yesbossDubaiDateForFleet(",start);
assert.ok(start>=0&&end>start,"Fleet analytics pure helper must exist.");
const build=new Function(fleet.slice(start,end)+"; return yesbossBuildFleetPerformance;")();
const summary=build(
 [{id:"v1",make_model:"Lexus ES",plate_number:"A123",vehicle_type:"Sedan",status:"active"},{id:"v2",make_model:"GMC",plate_number:"B456",vehicle_type:"SUV",status:"inactive"}],
 {
  fuelLogs:[{vehicle_id:"v1",fuel_date:"2026-12-01",amount:100,quantity_liters:20,odometer_km:10000}],
  fuelImports:[
   {vehicle_id:"v1",plate_number:"A123",transaction_at:"2026-11-30T22:00:00Z",total_amount:100,litres:20,odometer_km:10000},
   {vehicle_id:"v1",plate_number:"A123",transaction_at:"2026-12-10T08:00:00Z",total_amount:50,litres:10,odometer_km:10500}
  ],
  maintenance:[{vehicle_id:"v1",service_date:"2026-12-03",amount:200,odometer_km:10300}],
  expenses:[
   {vehicle_id:"v1",expense_date:"2026-12-03",category:"Vehicle maintenance",amount:200},
   {vehicle_id:"v1",expense_date:"2026-12-04",category:"Parking",amount:75}
  ],
  salik:[{vehicle_id:"v1",amount:30}],
  platform:[{vehicle_id:"v1",vehicle_plate:"A123",currency:"AED",net_amount:800},{vehicle_id:"v1",vehicle_plate:"A123",currency:"USD",net_amount:500}]
 }
);
assert.equal(summary.vehicleCount,2);
assert.equal(summary.activeCount,1);
assert.equal(summary.fuel,150,"Duplicate manual/imported fuel rows must be counted once.");
assert.equal(summary.maintenance,200);
assert.equal(summary.other,75,"Duplicate maintenance expense must not be counted twice.");
assert.equal(summary.salik,30);
assert.equal(summary.total,455);
assert.equal(summary.revenue,800,"Only AED platform net values are included.");
assert.equal(summary.trips,1);
assert.equal(summary.excludedCurrencies,1);
assert.equal(summary.rows[0].distance,500);
assert.equal(summary.rows[0].kmPerLitre,500/30);
assert.equal(summary.rows[0].costPerKm,455/500);
assert.match(app,/next_service_odometer_km/);
assert.match(app,/Odometer service due/);
assert.match(app,/fleetPerformanceRows/);
assert.match(app,/exportFleetPerformance\(\)/);
assert.match(finance,/yesbossGetLatestVehicleOdometer/);
assert.match(finance,/async function editFuelLog\(recordId\)/);
assert.match(finance,/async function deleteFuelLog\(recordId\)/);
assert.match(fleet,/delete\(\)\.eq\("id",recordId\)\.select\("id"\)\.maybeSingle\(\)/,"Maintenance deletion must verify an actual deleted row.");
assert.match(fleet,/Could not confirm service record deletion/,"RLS-filtered or missing maintenance deletes must not report success.");
assert.match(finance,/function resetFuelForm\(\)/);
assert.match(finance,/UPDATE FUEL LOG/);
assert.match(finance,/fuelOriginalOdometer/);
assert.match(finance,/odometerChanged/);
assert.match(finance,/update\(payload\)\.eq\("id",recordId\)\.select\("id"\)/);
assert.match(finance,/odometer is lower|Odometer is lower/);
assert.match(finance,/async function editFuelLog\(recordId\)/);
assert.match(finance,/async function deleteFuelLog\(recordId\)/);
assert.match(finance,/function resetFuelForm\(\)/);
assert.match(finance,/update\(payload\)\.eq\("id",recordId\)\.select\("id"\)/);
assert.match(app,/id="fuelRecordId"/);
assert.match(app,/id="fuelOriginalOdometer"/);
assert.match(finance,/data-fuel-edit/);
assert.match(finance,/data-fuel-delete/);
assert.match(fleet,/excludeFuelLogId/);
assert.match(fleet,/UPDATE SERVICE RECORD/);
assert.match(finance,/next_service_odometer_km/);
assert.match(fleet,/async function editMaintenanceRecord/);
assert.match(fleet,/yesbossFleetDateKey/);
assert.ok(fleet.includes('timeZone:"Asia/Dubai"'));
assert.match(fleet,/async function deleteMaintenanceRecord/);
assert.match(index,/fleet.js\?v=20261215-fleet-ops-v6/);
assert.match(sw,/"\/fleet.js"/);
console.log("YESBOSS Fleet Operations: cost rollup, duplicate fuel protection, AED-only platform revenue, utilization and service odometer tests passed.");

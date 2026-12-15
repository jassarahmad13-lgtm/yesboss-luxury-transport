/* YESBOSS Fleet Operations: vehicle cost, utilization, odometer and service lifecycle. */
let yesbossFleetPerformanceCache = [];

function yesbossFleetNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function yesbossFleetDateKey(value) {
  const raw=String(value||"");
  if(/^\d{4}-\d{2}-\d{2}$/.test(raw))return raw;
  const date=new Date(value);
  if(!Number.isFinite(date.getTime()))return raw.slice(0,10);
  return new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Dubai",year:"numeric",month:"2-digit",day:"2-digit"}).format(date);
}

function yesbossBuildFleetPerformance(vehicles, data) {
  const rows = (vehicles || []).map(vehicle => ({
    vehicle_id: vehicle.id, vehicle: vehicle.make_model || "Vehicle",
    plate: vehicle.plate_number || "—", type: vehicle.vehicle_type || "Sedan",
    status: vehicle.status || "active", fuel: 0, litres: 0, maintenance: 0,
    other: 0, salik: 0, revenue: 0, trips: 0, odometers: []
  }));
  const byId = new Map(rows.map(row => [row.vehicle_id, row]));
  const byPlate = new Map(rows.map(row => [String(row.plate).trim().toLowerCase(), row]));
  const rowFor = (id, plate) => byId.get(id) || byPlate.get(String(plate || "").trim().toLowerCase());
  const readings = (row, value) => {
    const n = Number(value);
    if (row && Number.isFinite(n) && n >= 0) row.odometers.push(n);
  };
  const fuelEntries = [];
  for (const x of data.fuelLogs || []) {
    const row = rowFor(x.vehicle_id, x.plate_number);
    if (!row) continue;
    fuelEntries.push({row,date:x.fuel_date,amount:yesbossFleetNumber(x.amount),litres:yesbossFleetNumber(x.quantity_liters),odometer:x.odometer_km});
  }
  for (const x of data.fuelImports || []) {
    const row = rowFor(x.vehicle_id, x.plate_number);
    if (!row) continue;
    fuelEntries.push({row,date:yesbossFleetDateKey(x.transaction_at),amount:yesbossFleetNumber(x.total_amount),litres:yesbossFleetNumber(x.litres),odometer:x.odometer_km});
  }
  const seenFuel = new Set();
  for (const entry of fuelEntries) {
    const key = [entry.row.vehicle_id,entry.date,entry.amount.toFixed(2),entry.litres.toFixed(2),entry.odometer ?? ""].join("|");
    if (seenFuel.has(key)) continue;
    seenFuel.add(key);
    entry.row.fuel += entry.amount;
    entry.row.litres += entry.litres;
    readings(entry.row, entry.odometer);
  }
  const maintenanceKeys = new Set();
  for (const x of data.maintenance || []) {
    const row = rowFor(x.vehicle_id, x.plate_number);
    if (!row) continue;
    const amount = yesbossFleetNumber(x.amount);
    row.maintenance += amount;
    readings(row, x.odometer_km);
    maintenanceKeys.add([row.vehicle_id,x.service_date,amount.toFixed(2)].join("|"));
  }
  for (const x of data.expenses || []) {
    const row = rowFor(x.vehicle_id, x.plate_number);
    if (!row) continue;
    const category = String(x.category || "").toLowerCase();
    const key = [row.vehicle_id,x.expense_date,yesbossFleetNumber(x.amount).toFixed(2)].join("|");
    if (/fuel/.test(category)) continue;
    if (/maintenance|service|repair|workshop/.test(category) && maintenanceKeys.has(key)) continue;
    row.other += yesbossFleetNumber(x.amount);
  }
  for (const x of data.salik || []) {
    const row = rowFor(x.vehicle_id, x.plate_number);
    if (row) row.salik += yesbossFleetNumber(x.amount);
  }
  let excludedCurrencies = 0;
  for (const x of data.platform || []) {
    const row = rowFor(x.vehicle_id, x.vehicle_plate);
    if (!row) continue;
    if (String(x.currency || "AED").toUpperCase() !== "AED") { excludedCurrencies++; continue; }
    row.revenue += yesbossFleetNumber(x.net_amount);
    row.trips++;
  }
  for (const row of rows) {
    row.distance = row.odometers.length > 1 ? Math.max(...row.odometers) - Math.min(...row.odometers) : 0;
    row.total = row.fuel + row.maintenance + row.other + row.salik;
    row.costPerKm = row.distance > 0 ? row.total / row.distance : null;
    row.kmPerLitre = row.litres > 0 && row.distance > 0 ? row.distance / row.litres : null;
  }
  rows.sort((a,b) => b.total - a.total || a.vehicle.localeCompare(b.vehicle));
  return {
    rows, excludedCurrencies,
    vehicleCount: rows.length,
    activeCount: rows.filter(x => x.status === "active").length,
    fuel: rows.reduce((n,x)=>n+x.fuel,0),
    maintenance: rows.reduce((n,x)=>n+x.maintenance,0),
    other: rows.reduce((n,x)=>n+x.other,0),
    salik: rows.reduce((n,x)=>n+x.salik,0),
    total: rows.reduce((n,x)=>n+x.total,0),
    revenue: rows.reduce((n,x)=>n+x.revenue,0),
    trips: rows.reduce((n,x)=>n+x.trips,0)
  };
}

function yesbossDubaiDateForFleet(value = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {timeZone:"Asia/Dubai",year:"numeric",month:"2-digit",day:"2-digit"}).format(value);
}

function yesbossDubaiDateRangeForFleet(today, periodDays) {
  const days = Math.max(1, Math.floor(Number(periodDays) || 1));
  const todayUtc = Date.parse(String(today) + "T00:00:00Z");
  if (!Number.isFinite(todayUtc)) throw new Error("Invalid Dubai fleet report date.");
  const startDate = new Date(todayUtc - (days - 1) * 86400000).toISOString().slice(0, 10);
  const endDate = new Date(todayUtc + 86400000).toISOString().slice(0, 10);
  return {
    startDate,
    endDate,
    startAt: startDate + "T00:00:00+04:00",
    endAt: endDate + "T00:00:00+04:00"
  };
}

async function loadFleetPerformance() {
  if (!isYesbossOffice()) return;
  const message = document.getElementById("fleetPerformanceMessage");
  const period = Number(document.getElementById("fleetCostPeriod")?.value || 90);
  const today = yesbossDubaiDateForFleet();
  const range = yesbossDubaiDateRangeForFleet(today, period);
  const start = range.startDate;
  if (message) message.textContent = "Calculating vehicle costs and utilization...";
  const [vehicles,fuelLogs,fuelImports,maintenance,expenses,salik,platform] = await Promise.all([
    db.from("vehicles").select("id,make_model,plate_number,vehicle_type,status").order("plate_number"),
    db.from("fuel_logs").select("vehicle_id,fuel_date,amount,quantity_liters,odometer_km").gte("fuel_date",start).lte("fuel_date",today).limit(5000),
    db.from("fuel_transactions").select("vehicle_id,transaction_at,total_amount,litres,odometer_km,plate_number").gte("transaction_at",range.startAt).lt("transaction_at",range.endAt).limit(5000),
    db.from("maintenance_records").select("vehicle_id,service_date,amount,odometer_km").gte("service_date",start).lte("service_date",today).limit(5000),
    db.from("expenses").select("vehicle_id,expense_date,category,amount").not("vehicle_id","is",null).gte("expense_date",start).lte("expense_date",today).limit(5000),
    db.from("salik_transactions").select("vehicle_id,transaction_at,amount,plate_number").gte("transaction_at",range.startAt).lt("transaction_at",range.endAt).limit(5000),
    db.from("platform_trip_transactions").select("vehicle_id,vehicle_plate,transaction_date,net_amount,currency").gte("transaction_date",start).lte("transaction_date",today).limit(5000)
  ]);
  const results=[vehicles,fuelLogs,fuelImports,maintenance,expenses,salik,platform];
  const errors=results.filter(x=>x.error);
  if(errors.length){if(message)message.textContent="Fleet performance could not load every ledger: "+errors.map(x=>x.error.message).join(" · ");return;}
  const summary=yesbossBuildFleetPerformance(vehicles.data||[],{
    fuelLogs:fuelLogs.data||[],fuelImports:fuelImports.data||[],maintenance:maintenance.data||[],
    expenses:expenses.data||[],salik:salik.data||[],platform:platform.data||[]
  });
  yesbossFleetPerformanceCache=summary.rows;
  const set=(id,value)=>{const el=document.getElementById(id);if(el)el.textContent=String(value);};
  set("fleetPerfVehicleCount",summary.vehicleCount);
  set("fleetPerfActiveCount",summary.activeCount);
  set("fleetPerfFuel",summary.fuel.toFixed(2));
  set("fleetPerfMaintenance",summary.maintenance.toFixed(2));
  set("fleetPerfOther",summary.other.toFixed(2));
  set("fleetPerfSalik",summary.salik.toFixed(2));
  set("fleetPerfTotalCost",summary.total.toFixed(2));
  set("fleetPerfRevenue",summary.revenue.toFixed(2));
  set("fleetPerfTrips",summary.trips);
  const target=document.getElementById("fleetPerformanceRows");
  if(target)target.innerHTML=summary.rows.length?summary.rows.map(x=>'<tr><td>'+escapeText(x.vehicle)+'</td><td>'+escapeText(x.plate)+'</td><td>'+escapeText(x.type)+'</td><td>'+escapeText(x.status.toUpperCase())+'</td><td>'+x.trips+'</td><td>'+x.fuel.toFixed(2)+'</td><td>'+x.maintenance.toFixed(2)+'</td><td>'+x.other.toFixed(2)+'</td><td>'+x.salik.toFixed(2)+'</td><td><strong>'+x.total.toFixed(2)+'</strong></td><td>'+(x.distance>0?x.distance.toFixed(0):"—")+'</td><td>'+(x.kmPerLitre!==null?x.kmPerLitre.toFixed(2):"—")+'</td><td>'+(x.costPerKm!==null?x.costPerKm.toFixed(2):"—")+'</td><td>'+x.revenue.toFixed(2)+'</td></tr>').join(""):'<tr><td colspan="14">No vehicle costs or trips recorded in this period.</td></tr>';
  if(message)message.textContent="Showing "+period+" days · "+summary.rows.length+" vehicle(s) · AED costs · distance and fuel efficiency are estimates from recorded odometer readings."+(summary.excludedCurrencies?" Excluded "+summary.excludedCurrencies+" non-AED platform row(s) from AED revenue.":"");
}

function exportFleetPerformance() {
  if(!isYesbossOffice())return;
  const rows=yesbossFleetPerformanceCache;
  if(!rows.length){alert("No fleet performance rows to export.");return;}
  yesbossExportExcel("YESBOSS-Fleet-Performance.xlsx","Fleet Performance",
    ["Vehicle","Plate","Type","Status","Trips","Fuel AED","Maintenance AED","Other Vehicle Expenses AED","Salik AED","Total Fleet Cost AED","Recorded Distance KM","Estimated KM per Litre","Cost per KM AED","Platform Net Revenue AED"],
    rows.map(x=>[x.vehicle,x.plate,x.type,x.status,x.trips,x.fuel,x.maintenance,x.other,x.salik,x.total,x.distance||"",x.kmPerLitre??"",x.costPerKm??"",x.revenue]));
}

async function yesbossGetLatestVehicleOdometer(vehicleId, excludeServiceRecordId = null, excludeFuelLogId = null) {
  let serviceQuery=db.from("maintenance_records").select("id,odometer_km").eq("vehicle_id",vehicleId).not("odometer_km","is",null).order("odometer_km",{ascending:false}).limit(1);
  let fuelQuery=db.from("fuel_logs").select("id,odometer_km").eq("vehicle_id",vehicleId).not("odometer_km","is",null).order("odometer_km",{ascending:false}).limit(1);
  if(excludeServiceRecordId)serviceQuery=serviceQuery.neq("id",excludeServiceRecordId);
  if(excludeFuelLogId)fuelQuery=fuelQuery.neq("id",excludeFuelLogId);
  const [fuel,imports,service]=await Promise.all([
    fuelQuery,
    db.from("fuel_transactions").select("odometer_km").eq("vehicle_id",vehicleId).not("odometer_km","is",null).order("odometer_km",{ascending:false}).limit(1),
    serviceQuery
  ]);
  const error=[fuel,imports,service].find(x=>x.error);
  if(error)throw new Error(error.error.message);
  const values=[...(fuel.data||[]),...(imports.data||[]),...(service.data||[])].map(x=>Number(x.odometer_km)).filter(x=>Number.isFinite(x)&&x>=0);
  return values.length?Math.max(...values):null;
}

async function editMaintenanceRecord(recordId) {
  const {data,error}=await db.from("maintenance_records").select("id,service_date,vehicle_id,service_type,amount,odometer_km,workshop,next_service_date,next_service_odometer_km,notes").eq("id",recordId).single();
  if(error||!data){alert("Could not open service record: "+(error?.message||"Not found"));return;}
  document.getElementById("serviceRecordId").value=data.id;
  document.getElementById("serviceDate").value=data.service_date||"";
  document.getElementById("serviceVehicle").value=data.vehicle_id||"";
  document.getElementById("serviceType").value=data.service_type||"";
  document.getElementById("serviceAmount").value=data.amount??0;
  document.getElementById("serviceOdometer").value=data.odometer_km??"";
  document.getElementById("serviceWorkshop").value=data.workshop||"";
  document.getElementById("serviceNextDate").value=data.next_service_date||"";
  document.getElementById("serviceNextOdometer").value=data.next_service_odometer_km??"";
  document.getElementById("serviceNotes").value=data.notes||"";
  document.getElementById("saveServiceButton").textContent="UPDATE SERVICE RECORD";
  document.getElementById("serviceForm").scrollIntoView({behavior:"smooth",block:"center"});
}

async function deleteMaintenanceRecord(recordId) {
  if(!isYesbossOffice()||!confirm("Delete this maintenance record? This action will be recorded in the company audit trail."))return;
  const {data:deleted,error}=await db.from("maintenance_records").delete().eq("id",recordId).select("id").maybeSingle();
  if(error||!deleted){alert("Could not confirm service record deletion: "+(error?.message||"Record not found or you do not have permission."));return;}
  await Promise.all([loadFleetCostLogs(),loadFinanceLedger(),loadFleetCompliance(),loadFleetPerformance()]);
}

function resetMaintenanceForm() {
  const form=document.getElementById("serviceForm");
  if(form)form.reset();
  const id=document.getElementById("serviceRecordId");if(id)id.value="";
  const date=document.getElementById("serviceDate");if(date)date.value=yesbossDubaiDateForFleet();
  const button=document.getElementById("saveServiceButton");if(button)button.textContent="SAVE MAINTENANCE RECORD";
}

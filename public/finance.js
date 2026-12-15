/* YESBOSS extended finance, income, fuel and maintenance ledger. */
/* Fetch finance records in deterministic pages instead of silently losing rows at the API default limit. */
async function yesbossFetchFinancePages(buildPage, maxRows = 20000, pageSize = 1000) {
  const rows = [];
  for (let offset = 0; offset < maxRows; offset += pageSize) {
    const { data, error } = await buildPage(offset, Math.min(offset + pageSize - 1, maxRows - 1));
    if (error) return { data: null, error, truncated: false };
    const page = data || [];
    rows.push(...page);
    if (page.length < Math.min(pageSize, maxRows - offset)) return { data: rows, error: null, truncated: false };
  }
  const probe = await buildPage(maxRows, maxRows);
  if (probe.error) return { data: null, error: probe.error, truncated: false };
  return { data: rows, error: null, truncated: Boolean((probe.data || []).length) };
}

async function loadFinanceLedger() {
  if (!isYesbossOffice()) return;
  const start = document.getElementById("ledgerStart")?.value;
  const end = document.getElementById("ledgerEnd")?.value;
  const message = document.getElementById("ledgerMessage");
  if (!start || !end || start > end) { if (message) message.textContent = "Choose a valid date range."; return; }

  const endExclusive = new Date(new Date(end + "T00:00:00+04:00").getTime() + 86400000);
  const endIso = endExclusive.toISOString();
  const [tx, fuel, fuelImports, maintenance, expenses, platform, salik, vehicles, drivers] = await Promise.all([
    yesbossFetchFinancePages((from,to)=>db.from("finance_transactions").select("id,transaction_date,transaction_type,category,amount,description,counterparty,payment_method,reference_number").gte("transaction_date",start).lte("transaction_date",end).order("transaction_date",{ascending:false}).order("id",{ascending:true}).range(from,to)),
    yesbossFetchFinancePages((from,to)=>db.from("fuel_logs").select("id,vehicle_id,fuel_date,amount,quantity_liters,odometer_km,station,payment_method,vehicles(make_model,plate_number)").gte("fuel_date",start).lte("fuel_date",end).order("fuel_date",{ascending:false}).order("id",{ascending:true}).range(from,to)),
    yesbossFetchFinancePages((from,to)=>db.from("fuel_transactions").select("id,transaction_at,provider,vehicle_id,plate_number,litres,total_amount,odometer_km,station_name,transaction_reference").gte("transaction_at",start+"T00:00:00+04:00").lt("transaction_at",endIso).order("transaction_at",{ascending:false}).order("id",{ascending:true}).range(from,to)),
    yesbossFetchFinancePages((from,to)=>db.from("maintenance_records").select("id,vehicle_id,service_date,service_type,amount,workshop,vehicles(make_model,plate_number)").gte("service_date",start).lte("service_date",end).order("service_date",{ascending:false}).order("id",{ascending:true}).range(from,to)),
    yesbossFetchFinancePages((from,to)=>db.from("expenses").select("id,expense_date,category,amount,description,vendor,payment_method,vehicle_id").gte("expense_date",start).lte("expense_date",end).order("expense_date",{ascending:false}).order("id",{ascending:true}).range(from,to)),
    yesbossFetchFinancePages((from,to)=>db.from("platform_trip_transactions").select("id,platform,transaction_date,platform_trip_id,booking_reference,driver_name,vehicle_id,vehicle_plate,gross_amount,platform_commission,toll_amount,bonus_amount,cash_collected,net_amount,currency").gte("transaction_date",start).lte("transaction_date",end).order("transaction_date",{ascending:false}).order("id",{ascending:true}).range(from,to)),
    yesbossFetchFinancePages((from,to)=>db.from("salik_transactions").select("id,transaction_at,transaction_reference,plate_number,toll_gate,direction,amount,vehicle_id").gte("transaction_at",start+"T00:00:00+04:00").lt("transaction_at",endIso).order("transaction_at",{ascending:false}).order("id",{ascending:true}).range(from,to)),
    yesbossFetchFinancePages((from,to)=>db.from("vehicles").select("id,make_model,plate_number").order("make_model").order("id").range(from,to)),
    yesbossFetchFinancePages((from,to)=>db.from("profiles").select("id,full_name,driver_id").eq("role","driver").order("full_name").order("id").range(from,to))
  ]);

  const requiredErrors = [tx, fuel, maintenance, expenses].filter(result => result.error);
  if (requiredErrors.length) {
    message.textContent = "Finance ledger error: " + requiredErrors.map(result => result.error.message).join(" · ");
    return;
  }
  const optionalErrors = [fuelImports, platform, salik].filter(result => result.error);
  const truncatedSources = [tx,fuel,fuelImports,maintenance,expenses,platform,salik,vehicles,drivers].filter(result => result.truncated);
  const vehicleIdByPlate = new Map((vehicles.data||[]).map(v=>[String(v.plate_number||"").trim().toLowerCase(),v.id]));
  const fuelFingerprint = (vehicleId,plate,date,amount,litres,odometer) => [
    vehicleId||vehicleIdByPlate.get(String(plate||"").trim().toLowerCase())||String(plate||"").trim().toLowerCase(),
    date,Number(amount||0).toFixed(2),Number(litres||0).toFixed(2),odometer??""
  ].join("|");
  const seenFuel = new Set((fuel.data||[]).map(x=>fuelFingerprint(x.vehicle_id,x.vehicles?.plate_number,x.fuel_date,x.amount,x.quantity_liters,x.odometer_km)));
  const manualFuelExpenseKeys = new Set((fuel.data||[]).map(x=>[(x.vehicle_id||vehicleIdByPlate.get(String(x.vehicles?.plate_number||"").trim().toLowerCase())||""),x.fuel_date,Number(x.amount||0).toFixed(2)].join("|")));
  const importedFuelRows = !fuelImports.error ? (fuelImports.data||[]).filter(x=>{
    const key=fuelFingerprint(x.vehicle_id,x.plate_number,yesbossDubaiDate(x.transaction_at),x.total_amount,x.litres,x.odometer_km);
    if(seenFuel.has(key))return false;
    seenFuel.add(key);
    manualFuelExpenseKeys.add([(x.vehicle_id||vehicleIdByPlate.get(String(x.plate_number||"").trim().toLowerCase())||""),yesbossDubaiDate(x.transaction_at),Number(x.total_amount||0).toFixed(2)].join("|"));
    return true;
  }) : [];
  const maintenanceExpenseKeys = new Set((maintenance.data||[]).map(x=>[(x.vehicle_id||""),x.service_date,Number(x.amount||0).toFixed(2)].join("|")));
  const expenseRows = (expenses.data||[]).filter(x=>{
    const category=String(x.category||"").toLowerCase();
    const key=[x.vehicle_id||"",x.expense_date,Number(x.amount||0).toFixed(2)].join("|");
    if(/fuel/.test(category)&&manualFuelExpenseKeys.has(key))return false;
    if(/maintenance|service|repair|workshop/.test(category)&&maintenanceExpenseKeys.has(key))return false;
    return true;
  }).map(x=>({
    id:"expense-"+x.id,transaction_date:x.expense_date,transaction_type:"expense",category:x.category,
    amount:x.amount,description:x.description,counterparty:x.vendor,payment_method:x.payment_method,reference_number:null
  }));
  const rows = [
    ...(tx.data || []),
    ...(fuel.data || []).map(x => ({id:"fuel-"+x.id, transaction_date:x.fuel_date, transaction_type:"expense", category:"Fuel", amount:x.amount, description:"Fuel · "+(x.vehicles?.make_model||"Vehicle"), counterparty:x.station, payment_method:x.payment_method, reference_number:null})),
    ...importedFuelRows.map(x => ({
      id:"fuel-import-"+x.id, transaction_date:yesbossDubaiDate(x.transaction_at), transaction_type:"expense", category:"Imported fuel · "+String(x.provider||"FUEL").toUpperCase(),
      amount:x.total_amount, description:"Fuel "+Number(x.litres||0).toFixed(2)+" L · "+(x.plate_number||"Unassigned vehicle"), counterparty:x.station_name||x.provider,
      payment_method:"Fuel statement", reference_number:x.transaction_reference
    })),
    ...expenseRows,
    ...(maintenance.data || []).map(x => ({id:"maintenance-"+x.id, transaction_date:x.service_date, transaction_type:"expense", category:"Vehicle maintenance", amount:x.amount, description:x.service_type+" · "+(x.vehicles?.make_model||"Vehicle"), counterparty:x.workshop, payment_method:"—", reference_number:null})),
    ...(!platform.error ? (platform.data || []).map(x => ({
      id:"platform-"+x.id, transaction_date:x.transaction_date, transaction_type:"income", category:"Platform · "+String(x.platform||"Ride-hailing").toUpperCase(),
      amount:x.net_amount, description:"Trip "+(x.platform_trip_id||x.booking_reference||"import")+
        " · Gross "+Number(x.gross_amount||0).toFixed(2)+
        " · Commission "+Number(x.platform_commission||0).toFixed(2)+
        " · Toll "+Number(x.toll_amount||0).toFixed(2)+
        " · Bonus "+Number(x.bonus_amount||0).toFixed(2)+
        " · Cash "+Number(x.cash_collected||0).toFixed(2),
      counterparty:(x.driver_name||"Driver")+(x.vehicle_plate?" · "+x.vehicle_plate:""),
      payment_method:"Platform settlement · "+(x.currency||"AED"), reference_number:x.platform_trip_id||x.booking_reference
    })) : []),
    ...(!salik.error ? (salik.data || []).map(x => ({
      id:"salik-"+x.id, transaction_date:yesbossDubaiDate(x.transaction_at), transaction_type:"expense", category:"Salik toll",
      amount:x.amount, description:"Salik · "+(x.toll_gate||"Toll gate")+(x.direction?" · "+x.direction:""),
      counterparty:x.plate_number, payment_method:"Salik statement", reference_number:x.transaction_reference
    })) : [])
  ].sort((a,b) => String(b.transaction_date).localeCompare(String(a.transaction_date)));

  const income = rows.filter(x => x.transaction_type === "income").reduce((n,x) => n + Number(x.amount||0), 0);
  const outgoing = rows.filter(x => ["bill","driver_payout","other","expense"].includes(x.transaction_type)).reduce((n,x) => n + Number(x.amount||0), 0);
  const refunds = rows.filter(x => x.transaction_type === "refund").reduce((n,x) => n + Number(x.amount||0), 0);
  document.getElementById("ledgerIncome").textContent = income.toFixed(2);
  document.getElementById("ledgerOutgoing").textContent = outgoing.toFixed(2);
  document.getElementById("ledgerNet").textContent = (income-outgoing-refunds).toFixed(2);
  const target = document.getElementById("ledgerRows");
  target.innerHTML = rows.length ? rows.map(x =>
    '<tr><td>'+escapeText(x.transaction_date)+'</td><td>'+escapeText(String(x.transaction_type||"").toUpperCase())+'</td><td>'+escapeText(x.category)+'</td><td>'+escapeText(x.description)+'</td><td>'+escapeText(x.counterparty||"—")+'</td><td>'+Number(x.amount||0).toFixed(2)+'</td><td>'+escapeText(x.payment_method||"—")+'</td></tr>'
  ).join("") : '<tr><td colspan="7">No ledger entries for this period.</td></tr>';
  document.getElementById("ledgerExport").onclick = () => yesbossExportExcel(
    "YESBOSS-Finance-Ledger-"+start+"-to-"+end+".xlsx", "Ledger",
    ["Date","Type","Category","Description","Counterparty","Amount","Payment"],
    rows.map(x => [x.transaction_date,x.transaction_type,x.category,x.description,x.counterparty,x.amount,x.payment_method])
  );

  if (vehicles.error || drivers.error) {
    message.textContent = "Ledger loaded, but vehicle or driver lists could not be loaded.";
    return;
  }
  const vehicleOptions = (vehicles.data||[]).map(v => '<option value="'+escapeText(v.id)+'">'+escapeText(v.make_model+" · "+v.plate_number)+'</option>').join("");
  const driverOptions = (drivers.data||[]).map(d => '<option value="'+escapeText(d.id)+'">'+escapeText(d.full_name||d.driver_id)+'</option>').join("");
  for (const id of ["fuelVehicle","serviceVehicle"]) {
    const el = document.getElementById(id);
    if (el) el.innerHTML = '<option value="">Select vehicle</option>'+vehicleOptions;
  }
  const driver = document.getElementById("fuelDriver");
  if (driver) driver.innerHTML = '<option value="">Select driver (optional)</option>'+driverOptions;
  message.textContent = rows.length+" ledger entries loaded. All amounts are shown as stored; check imported statement currency before combining non-AED files."+
    (truncatedSources.length ? " Warning: at least one source exceeded the 20,000-row report cap; narrow the date range." : "")+
    (optionalErrors.length ? " Some optional platform/Salik sources could not load: "+optionalErrors.map(x=>x.error.message).join(" · ") : "");
  if(typeof loadFinanceReports==="function") await loadFinanceReports(start,end);
}

async function saveFinanceTransaction(event){
  event.preventDefault(); if(!isYesbossOffice()||!currentUser)return;
  const form=document.getElementById("ledgerForm"),message=document.getElementById("ledgerFormMessage");
  const payload={transaction_date:document.getElementById("ledgerDate").value,transaction_type:document.getElementById("ledgerType").value,category:document.getElementById("ledgerCategory").value.trim(),amount:Number(document.getElementById("ledgerAmount").value),description:document.getElementById("ledgerDescription").value.trim(),counterparty:document.getElementById("ledgerCounterparty").value.trim()||null,payment_method:document.getElementById("ledgerPayment").value,reference_number:document.getElementById("ledgerReference").value.trim()||null,created_by:currentUser.id};
  if(!payload.category||!payload.description||!(payload.amount>0)){message.textContent="Enter a category, description and positive amount.";return;}
  const {error}=await db.from("finance_transactions").insert(payload);
  if(error){message.textContent="Could not save: "+error.message;return;}
  form.reset();document.getElementById("ledgerDate").value=new Date().toLocaleDateString("en-CA");message.textContent="Finance entry saved.";await loadFinanceLedger();
}

async function loadFleetCostLogs(){
 if(!isYesbossOffice())return;
 const [fuel,service]=await Promise.all([
  db.from("fuel_logs").select("id,fuel_date,vehicle_id,driver_id,amount,quantity_liters,odometer_km,station,payment_method,vehicles(make_model,plate_number)").order("fuel_date",{ascending:false}).limit(100),
  db.from("maintenance_records").select("id,vehicle_id,service_date,service_type,amount,odometer_km,workshop,next_service_date,next_service_odometer_km,notes,vehicles(make_model,plate_number)").order("service_date",{ascending:false}).limit(100)
 ]);
 const fuelRows=document.getElementById("fuelRows"),serviceRows=document.getElementById("maintenanceRows");
 if(fuelRows){
  fuelRows.innerHTML=fuel.error?'<tr><td colspan="6">'+escapeText(fuel.error.message)+'</td></tr>':(fuel.data||[]).map(x=>'<tr><td>'+escapeText(x.fuel_date)+'</td><td>'+escapeText(x.vehicles?.make_model||"Vehicle")+' · '+escapeText(x.vehicles?.plate_number||"")+'</td><td>'+Number(x.quantity_liters||0).toFixed(2)+'</td><td>'+Number(x.amount).toFixed(2)+'</td><td>'+escapeText(x.station||"—")+'</td><td><button type="button" class="secondary" data-fuel-edit="'+escapeText(x.id)+'">EDIT</button><button type="button" class="secondary" data-fuel-delete="'+escapeText(x.id)+'">DELETE</button></td></tr>').join("")||'<tr><td colspan="6">No fuel logs.</td></tr>';
  fuelRows.querySelectorAll("[data-fuel-edit]").forEach(button=>button.addEventListener("click",()=>editFuelLog(button.getAttribute("data-fuel-edit"))));
  fuelRows.querySelectorAll("[data-fuel-delete]").forEach(button=>button.addEventListener("click",()=>deleteFuelLog(button.getAttribute("data-fuel-delete"))));
 }
 if(serviceRows){
  serviceRows.innerHTML=service.error?'<tr><td colspan="7">'+escapeText(service.error.message)+'</td></tr>':(service.data||[]).map(x=>'<tr><td>'+escapeText(x.service_date)+'</td><td>'+escapeText(x.vehicles?.make_model||"Vehicle")+'</td><td>'+escapeText(x.service_type)+'</td><td>'+Number(x.amount).toFixed(2)+'</td><td>'+escapeText(x.workshop||"—")+'</td><td>'+escapeText(x.next_service_date||"—")+(x.next_service_odometer_km?' · '+Number(x.next_service_odometer_km).toLocaleString()+' km':'')+'</td><td><button type="button" class="secondary" data-service-edit="'+escapeText(x.id)+'">EDIT</button><button type="button" class="secondary" data-service-delete="'+escapeText(x.id)+'">DELETE</button></td></tr>').join("")||'<tr><td colspan="7">No maintenance records.</td></tr>';
  serviceRows.querySelectorAll("[data-service-edit]").forEach(button=>button.addEventListener("click",()=>editMaintenanceRecord(button.getAttribute("data-service-edit"))));
  serviceRows.querySelectorAll("[data-service-delete]").forEach(button=>button.addEventListener("click",()=>deleteMaintenanceRecord(button.getAttribute("data-service-delete"))));
 }
}

function resetFuelForm(){
 const form=document.getElementById("fuelForm");if(form)form.reset();
 const id=document.getElementById("fuelRecordId");if(id)id.value="";
 const originalOdo=document.getElementById("fuelOriginalOdometer");if(originalOdo)originalOdo.value="";
 const originalVehicle=document.getElementById("fuelOriginalVehicle");if(originalVehicle)originalVehicle.value="";
 const button=document.getElementById("saveFuelLogButton");if(button)button.textContent="SAVE FUEL LOG";
 const cancel=document.getElementById("cancelFuelEditButton");if(cancel)cancel.hidden=true;
 const date=document.getElementById("fuelDate");if(date)date.value=typeof yesbossDubaiDateForFleet==="function"?yesbossDubaiDateForFleet():new Date().toLocaleDateString("en-CA");
}
async function editFuelLog(recordId){
 if(!isYesbossOffice())return;
 const msg=document.getElementById("fuelMessage");msg.textContent="Loading fuel record...";
 const {data,error}=await db.from("fuel_logs").select("id,fuel_date,vehicle_id,driver_id,quantity_liters,amount,odometer_km,station,payment_method").eq("id",recordId).maybeSingle();
 if(error||!data){msg.textContent=error?.message||"Fuel record not found.";return;}
 document.getElementById("fuelRecordId").value=data.id;
 document.getElementById("fuelOriginalOdometer").value=data.odometer_km??"";
 document.getElementById("fuelOriginalVehicle").value=data.vehicle_id||"";
 document.getElementById("fuelDate").value=data.fuel_date||"";
 document.getElementById("fuelVehicle").value=data.vehicle_id||"";
 document.getElementById("fuelDriver").value=data.driver_id||"";
 document.getElementById("fuelLiters").value=data.quantity_liters??"";
 document.getElementById("fuelAmount").value=data.amount;
 document.getElementById("fuelOdometer").value=data.odometer_km??"";
 document.getElementById("fuelStation").value=data.station||"";
 document.getElementById("fuelPayment").value=data.payment_method||"Card";
 document.getElementById("saveFuelLogButton").textContent="UPDATE FUEL LOG";
 document.getElementById("cancelFuelEditButton").hidden=false;
 msg.textContent="Editing fuel record.";
 document.getElementById("fuelForm").scrollIntoView({behavior:"smooth",block:"center"});
}
async function deleteFuelLog(recordId){
 if(!isYesbossOffice()||!confirm("Delete this fuel log?"))return;
 const msg=document.getElementById("fuelMessage");msg.textContent="Deleting fuel log...";
 const {data,error}=await db.from("fuel_logs").delete().eq("id",recordId).select("id").maybeSingle();
 if(error||!data){msg.textContent=error?.message||"Fuel log not found or not deleted.";return;}
 if(document.getElementById("fuelRecordId").value===recordId)resetFuelForm();
 msg.textContent="Fuel log deleted.";
 await Promise.all([loadFleetCostLogs(),loadFinanceLedger(),loadFleetCompliance(),loadFleetPerformance()]);
}
async function saveFuelLog(event){
 event.preventDefault();if(!isYesbossOffice()||!currentUser)return;
 const recordId=document.getElementById("fuelRecordId").value;
 const odoValue=document.getElementById("fuelOdometer").value;
 const payload={fuel_date:document.getElementById("fuelDate").value,vehicle_id:document.getElementById("fuelVehicle").value,driver_id:document.getElementById("fuelDriver").value||null,quantity_liters:Number(document.getElementById("fuelLiters").value)||null,amount:Number(document.getElementById("fuelAmount").value),odometer_km:odoValue===""?null:Number(odoValue),station:document.getElementById("fuelStation").value.trim()||null,payment_method:document.getElementById("fuelPayment").value};
 const msg=document.getElementById("fuelMessage");if(!payload.fuel_date||!payload.vehicle_id||!(payload.amount>0)||payload.odometer_km!==null&&(!Number.isFinite(payload.odometer_km)||payload.odometer_km<0)){msg.textContent="Choose a date and vehicle, enter a valid amount and check the odometer.";return;}
 const originalOdo=document.getElementById("fuelOriginalOdometer").value;
 const originalVehicle=document.getElementById("fuelOriginalVehicle").value;
 const odometerChanged=!recordId||String(payload.odometer_km??"")!==String(originalOdo)||payload.vehicle_id!==originalVehicle;
 if(payload.odometer_km!==null&&odometerChanged){try{const latest=await yesbossGetLatestVehicleOdometer(payload.vehicle_id,null,recordId||null);if(latest!==null&&payload.odometer_km<latest){msg.textContent="Odometer is lower than the latest other recorded reading ("+latest.toLocaleString()+" km). Check the entry before saving.";return;}}catch(error){msg.textContent="Odometer safety check failed: "+error.message;return;}}
 const result=recordId
  ? await db.from("fuel_logs").update(payload).eq("id",recordId).select("id").maybeSingle()
  : await db.from("fuel_logs").insert({...payload,created_by:currentUser.id}).select("id").single();
 if(result.error||!result.data){msg.textContent=result.error?.message||"Fuel log was not saved. Check office permissions.";return;}
 resetFuelForm();msg.textContent=recordId?"Fuel log updated.":"Fuel log saved.";
 await Promise.all([loadFleetCostLogs(),loadFinanceLedger(),loadFleetCompliance(),loadFleetPerformance()]);
}

async function saveMaintenanceRecord(event){
 event.preventDefault();if(!isYesbossOffice()||!currentUser)return;
 const recordId=document.getElementById("serviceRecordId").value;
 const odoValue=document.getElementById("serviceOdometer").value;
 const nextOdoValue=document.getElementById("serviceNextOdometer").value;
 const payload={service_date:document.getElementById("serviceDate").value,vehicle_id:document.getElementById("serviceVehicle").value,service_type:document.getElementById("serviceType").value.trim(),amount:Number(document.getElementById("serviceAmount").value)||0,odometer_km:odoValue===""?null:Number(odoValue),workshop:document.getElementById("serviceWorkshop").value.trim()||null,next_service_date:document.getElementById("serviceNextDate").value||null,next_service_odometer_km:nextOdoValue===""?null:Number(nextOdoValue),notes:document.getElementById("serviceNotes").value.trim()||null,created_by:currentUser.id};
 const msg=document.getElementById("serviceMessage");if(!payload.vehicle_id||!payload.service_type||payload.amount<0||payload.odometer_km!==null&&(!Number.isFinite(payload.odometer_km)||payload.odometer_km<0)||payload.next_service_odometer_km!==null&&(!Number.isFinite(payload.next_service_odometer_km)||payload.next_service_odometer_km<0)){msg.textContent="Select a vehicle and check service type, amount and odometer values.";return;}
 if(payload.odometer_km!==null){try{const latest=await yesbossGetLatestVehicleOdometer(payload.vehicle_id,recordId||null);if(latest!==null&&payload.odometer_km<latest){msg.textContent="Service odometer is lower than the latest recorded reading ("+latest.toLocaleString()+" km). Check the entry.";return;}}catch(error){msg.textContent="Odometer safety check failed: "+error.message;return;}}
 if(payload.next_service_odometer_km!==null&&payload.odometer_km!==null&&payload.next_service_odometer_km<=payload.odometer_km){msg.textContent="Next service odometer must be greater than the current service odometer.";return;}
 const result=recordId?await db.from("maintenance_records").update(payload).eq("id",recordId):await db.from("maintenance_records").insert(payload);
 if(result.error){msg.textContent=result.error.message;return;}
 resetMaintenanceForm();msg.textContent=recordId?"Maintenance record updated.":"Maintenance record saved.";await Promise.all([loadFleetCostLogs(),loadFinanceLedger(),loadFleetCompliance(),loadFleetPerformance()]);
}



/* Shared XLSX export helper used by booking, finance and payroll reports. */
function yesbossExportExcel(filename, sheetName, columns, rows) {
  if (!window.XLSX || !Array.isArray(columns) || !Array.isArray(rows)) {
    alert("Excel export is unavailable. Check your internet connection and reload YESBOSS.");
    return;
  }
  const safeRows = rows.map(row => columns.map((_, index) => {
    const value = row[index];
    return value === null || value === undefined ? "" : value;
  }));
  const worksheet = window.XLSX.utils.aoa_to_sheet([columns, ...safeRows]);
  worksheet["!cols"] = columns.map((column, index) => ({
    wch: Math.min(34, Math.max(String(column).length + 2, ...safeRows.slice(0,100).map(row => String(row[index] ?? "").length + 2)))
  }));
  const workbook = window.XLSX.utils.book_new();
  window.XLSX.utils.book_append_sheet(workbook, worksheet, String(sheetName || "Report").slice(0,31));
  window.XLSX.writeFile(workbook, filename, { compression: true });
}

/* Admin-only monthly driver payroll and salary register. */
let yesbossPayrollRows = [];
let yesbossPayrollDrivers = [];

function payrollNumber(id) {
  const value = Number(document.getElementById(id)?.value || 0);
  return Number.isFinite(value) && value >= 0 ? value : 0;
}

function calculateDriverPayroll() {
  const net = Math.round((payrollNumber("payrollBasic") + payrollNumber("payrollCommission") + payrollNumber("payrollBonus") - payrollNumber("payrollDeductions") - payrollNumber("payrollAdvances")) * 100) / 100;
  const paid = payrollNumber("payrollPaid");
  const balance = Math.round((net - paid) * 100) / 100;
  const netEl = document.getElementById("payrollNet");
  const balanceEl = document.getElementById("payrollBalance");
  const statusEl = document.getElementById("payrollStatus");
  if (netEl) netEl.textContent = net.toFixed(2);
  if (balanceEl) balanceEl.textContent = balance.toFixed(2);
  if (statusEl) statusEl.textContent = net <= 0 || paid <= 0 ? "Pending" : balance <= 0 ? "Paid" : "Part Paid";
  const paidEl = document.getElementById("payrollPaid");
  if (paidEl) paidEl.max = Math.max(0, net).toFixed(2);
  return { net, paid, balance };
}

function resetPayrollFields() {
  for (const id of ["payrollBasic","payrollCommission","payrollBonus","payrollDeductions","payrollAdvances","payrollPaid"]) {
    const el = document.getElementById(id);
    if (el) el.value = "0";
  }
  const notes = document.getElementById("payrollNotes");
  if (notes) notes.value = "";
  calculateDriverPayroll();
}

async function loadSelectedDriverPayroll() {
  const driverId = document.getElementById("payrollDriver")?.value;
  const month = document.getElementById("payrollMonth")?.value;
  if (!driverId || !month) { resetPayrollFields(); return; }
  const { data, error } = await db.from("driver_payroll").select("*")
    .eq("driver_id", driverId).eq("pay_period", month + "-01").maybeSingle();
  if (error) {
    const msg = document.getElementById("payrollMessage");
    if (msg) msg.textContent = "Could not load salary record: " + error.message;
    return;
  }
  resetPayrollFields();
  if (data) {
    document.getElementById("payrollBasic").value = Number(data.basic_salary || 0).toFixed(2);
    document.getElementById("payrollCommission").value = Number(data.trip_commission || 0).toFixed(2);
    document.getElementById("payrollBonus").value = Number(data.bonus || 0).toFixed(2);
    document.getElementById("payrollDeductions").value = Number(data.deductions || 0).toFixed(2);
    document.getElementById("payrollAdvances").value = Number(data.advances || 0).toFixed(2);
    document.getElementById("payrollPaid").value = Number(data.amount_paid || 0).toFixed(2);
    document.getElementById("payrollNotes").value = data.notes || "";
  }
  calculateDriverPayroll();
  const msg = document.getElementById("payrollMessage");
  if (msg) msg.textContent = data ? "Existing salary record loaded. You can update it." : "New salary sheet. Enter the driver's monthly amounts.";
}

async function loadDriverPayroll() {
  if (String(currentProfile?.role || "").toLowerCase() !== "admin") return;
  const monthEl = document.getElementById("payrollMonth");
  const driverEl = document.getElementById("payrollDriver");
  const rowsEl = document.getElementById("payrollRows");
  if (!monthEl || !driverEl || !rowsEl) return;
  if (!monthEl.value) monthEl.value = new Date().toLocaleDateString("en-CA").slice(0,7);
  if (!driverEl.dataset.loaded) {
    const { data, error } = await db.from("profiles").select("id,full_name,driver_id")
      .eq("role","driver").eq("is_active",true).order("full_name");
    if (error) { rowsEl.innerHTML = '<tr><td colspan="10">' + escapeText(error.message) + '</td></tr>'; return; }
    yesbossPayrollDrivers = data || [];
    driverEl.innerHTML = '<option value="">Select driver</option>' + yesbossPayrollDrivers.map(d =>
      '<option value="' + escapeText(d.id) + '">' + escapeText(d.full_name || d.driver_id || "Driver") + (d.driver_id ? " · " + escapeText(d.driver_id) : "") + '</option>'
    ).join("");
    driverEl.dataset.loaded = "1";
  }
  if (!monthEl.dataset.bound) {
    monthEl.addEventListener("change", () => { loadSelectedDriverPayroll(); loadDriverPayrollRows(); });
    driverEl.addEventListener("change", loadSelectedDriverPayroll);
    for (const id of ["payrollBasic","payrollCommission","payrollBonus","payrollDeductions","payrollAdvances","payrollPaid"]) {
      document.getElementById(id)?.addEventListener("input", calculateDriverPayroll);
    }
    monthEl.dataset.bound = "1";
  }
  await Promise.all([loadSelectedDriverPayroll(), loadDriverPayrollRows()]);
}

async function loadDriverPayrollRows() {
  const month = document.getElementById("payrollMonth")?.value;
  const target = document.getElementById("payrollRows");
  if (!month || !target) return;
  const { data, error } = await db.from("driver_payroll").select("driver_id,basic_salary,trip_commission,bonus,deductions,advances,net_payable,amount_paid")
    .eq("pay_period", month + "-01").order("updated_at", {ascending:false});
  if (error) { target.innerHTML = '<tr><td colspan="10">' + escapeText(error.message) + '</td></tr>'; return; }
  yesbossPayrollRows = data || [];
  const driverMap = new Map(yesbossPayrollDrivers.map(d => [d.id, d]));
  target.innerHTML = yesbossPayrollRows.length ? yesbossPayrollRows.map(r => {
    const driver = driverMap.get(r.driver_id);
    const net = Number(r.net_payable || 0), paid = Number(r.amount_paid || 0), balance = net-paid;
    const status = paid <= 0 ? "Pending" : balance <= 0 ? "Paid" : "Part Paid";
    return '<tr><td>' + escapeText(driver?.full_name || driver?.driver_id || "Driver") + '</td><td>' + Number(r.basic_salary).toFixed(2) + '</td><td>' + Number(r.trip_commission).toFixed(2) + '</td><td>' + Number(r.bonus).toFixed(2) + '</td><td>' + Number(r.deductions).toFixed(2) + '</td><td>' + Number(r.advances).toFixed(2) + '</td><td>' + net.toFixed(2) + '</td><td>' + paid.toFixed(2) + '</td><td>' + balance.toFixed(2) + '</td><td>' + status + '</td></tr>';
  }).join("") : '<tr><td colspan="10">No salary records for this month yet.</td></tr>';
}

async function saveDriverPayroll(event) {
  event.preventDefault();
  if (String(currentProfile?.role || "").toLowerCase() !== "admin" || !currentUser) return;
  const driverId = document.getElementById("payrollDriver").value;
  const month = document.getElementById("payrollMonth").value;
  const message = document.getElementById("payrollMessage");
  const button = document.getElementById("payrollSaveButton");
  if (!driverId || !month) { message.textContent = "Select a driver and salary month."; return; }
  const amounts = calculateDriverPayroll();
  if (amounts.net < 0 || amounts.paid > amounts.net) { message.textContent = "Paid amount cannot exceed net salary. Check deductions and advances."; return; }
  button.disabled = true;
  button.textContent = "SAVING SALARY...";
  const { data, error } = await db.rpc("yesboss_save_driver_payroll", {
    p_driver_id: driverId,
    p_pay_period: month + "-01",
    p_basic_salary: payrollNumber("payrollBasic"),
    p_trip_commission: payrollNumber("payrollCommission"),
    p_bonus: payrollNumber("payrollBonus"),
    p_deductions: payrollNumber("payrollDeductions"),
    p_advances: payrollNumber("payrollAdvances"),
    p_amount_paid: amounts.paid,
    p_notes: document.getElementById("payrollNotes").value.trim() || null
  });
  if (error) message.textContent = "Salary not saved: " + error.message;
  else {
    message.textContent = "Salary sheet saved. Any new payment has also been recorded in Finance Ledger.";
    await loadDriverPayrollRows();
  }
  button.disabled = false;
  button.textContent = "SAVE / UPDATE SALARY SHEET";
}

function exportDriverPayroll() {
  const month = document.getElementById("payrollMonth")?.value;
  if (!month) { alert("Choose a salary month."); return; }
  const driverMap = new Map(yesbossPayrollDrivers.map(d => [d.id,d]));
  const columns = ["Month","Driver","Driver ID","Basic Salary AED","Trip Commission AED","Bonus AED","Deductions AED","Advances AED","Net Salary AED","Paid AED","Balance AED","Status"];
  const rows = yesbossPayrollRows.map(r => {
    const d = driverMap.get(r.driver_id), net = Number(r.net_payable || 0), paid = Number(r.amount_paid || 0);
    return [month,d?.full_name || "Driver",d?.driver_id || "",r.basic_salary,r.trip_commission,r.bonus,r.deductions,r.advances,net,paid,net-paid,paid<=0?"Pending":paid>=net?"Paid":"Part Paid"];
  });
  yesbossExportExcel("YESBOSS-Driver-Salary-" + month + ".xlsx","Salary Sheet",columns,rows);
}


/* YESBOSS platform, Salik and fuel statement reconciliation. */
function yesbossHeaderKey(value) {
  return String(value ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
}
function yesbossCell(row, aliases) {
  const keys = Object.keys(row || {});
  const wanted = aliases.map(yesbossHeaderKey);
  const key = keys.find(k => wanted.includes(yesbossHeaderKey(k)));
  return key === undefined ? null : row[key];
}
function yesbossAssertAED(rows, statementName) {
  const normalize = value => String(value ?? "").trim().toUpperCase().replace(/[^\p{L}]/gu, "");
  const unsupported = new Set();
  for (const row of rows || []) {
    const key = Object.keys(row || {}).find(name => ["currency", "currencycode", "currencyname"].includes(normalize(name).toLowerCase()));
    if (key === undefined || row[key] === "" || row[key] == null) continue;
    const currency = normalize(row[key]);
    if (!(currency === "AED" || currency === "UAEDIRHAM" || currency === "DIRHAM" || currency === "DHS" || currency === "دإ" || currency.startsWith("AED"))) {
      unsupported.add(String(row[key]).trim());
    }
  }
  if (unsupported.size) {
    throw new Error(statementName + " statement contains non-AED currency (" + [...unsupported].join(", ") + "). Convert it to AED before importing so company totals remain accurate.");
  }
}
function yesbossAmount(value) {
  if (typeof value === "number") return Number.isFinite(value) ? Math.abs(value) : 0;
  let raw = String(value ?? "").trim();
  if (!raw) return 0;
  raw = raw.replace(/[\s\u00a0,]/g, "").replace(/(?:AED|USD|EUR|GBP|SAR|QAR|KWD|OMR|BHD|\$)/gi, "").replace(/[−–]/g, "-");
  if (raw.startsWith("(") && raw.endsWith(")")) raw = raw.slice(1, -1);
  const n = Number(raw);
  return Number.isFinite(n) ? Math.abs(n) : 0;
}
function yesbossDate(value, timeValue) {
  const timeMatch = String(timeValue ?? "").trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?$/i);
  const applyTime = (year, month, day, fallbackHour = 12, fallbackMinute = 0, fallbackSecond = 0) => {
    let hour = fallbackHour, minute = fallbackMinute, second = fallbackSecond;
    if (timeMatch) {
      hour = Number(timeMatch[1]); minute = Number(timeMatch[2]); second = Number(timeMatch[3] || 0);
      if (timeMatch[4]?.toUpperCase() === "PM" && hour < 12) hour += 12;
      if (timeMatch[4]?.toUpperCase() === "AM" && hour === 12) hour = 0;
    }
    if (month < 1 || month > 12 || day < 1 || day > 31 || hour < 0 || hour > 23 || minute < 0 || minute > 59 || second < 0 || second > 59) return null;
    const dubaiWallTime = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
    if (dubaiWallTime.getUTCFullYear() !== year || dubaiWallTime.getUTCMonth() !== month - 1 || dubaiWallTime.getUTCDate() !== day) return null;
    return new Date(dubaiWallTime.getTime() - 4 * 60 * 60 * 1000).toISOString();
  };
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return applyTime(value.getUTCFullYear(), value.getUTCMonth() + 1, value.getUTCDate(),
      value.getUTCHours(), value.getUTCMinutes(), value.getUTCSeconds());
  }
  if (typeof value === "number" && window.XLSX?.SSF) {
    const parsed = window.XLSX.SSF.parse_date_code(value);
    if (parsed) return applyTime(parsed.y, parsed.m, parsed.d, parsed.H ?? 12, parsed.M ?? 0, parsed.S ?? 0);
  }
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  // UAE statements commonly use DD/MM/YYYY; parse explicitly instead of relying on phone locale.
  const dmy = raw.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?)?$/i);
  if (dmy) {
    const year = Number(dmy[3]) < 100 ? 2000 + Number(dmy[3]) : Number(dmy[3]);
    if (dmy[4]) {
      let hour = Number(dmy[4]);
      const meridiem = dmy[7]?.toUpperCase();
      if (meridiem === "PM" && hour < 12) hour += 12;
      if (meridiem === "AM" && hour === 12) hour = 0;
      return applyTime(year, Number(dmy[2]), Number(dmy[1]), hour, Number(dmy[5]), Number(dmy[6] || 0));
    }
    return applyTime(year, Number(dmy[2]), Number(dmy[1]), 12, 0, 0);
  }
  // Date-only ISO values are already unambiguous. Timestamp strings with offsets retain their offset.
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  if (timeMatch && !/[T ]\d{1,2}:\d{2}/.test(raw)) {
    return applyTime(parsed.getUTCFullYear(), parsed.getUTCMonth() + 1, parsed.getUTCDate());
  }
  return parsed.toISOString();
}
function yesbossDubaiDateTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-AE", {
    timeZone: "Asia/Dubai", dateStyle: "medium", timeStyle: "short"
  }).format(date);
}
function yesbossDubaiDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dubai", year: "numeric", month: "2-digit", day: "2-digit"
  }).formatToParts(date);
  const part = type => parts.find(item => item.type === type)?.value;
  return part("year") + "-" + part("month") + "-" + part("day");
}

function yesbossStableRef(row, index, prefix) {
  // Stable across repeated exports even when a provider changes row ordering.
  const raw = JSON.stringify(row);
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return prefix + Math.abs(hash >>> 0).toString(36).toUpperCase();
}
function yesbossStatementRowsFromWorkbook(workbook, xlsx = window.XLSX) {
  if (!workbook || !Array.isArray(workbook.SheetNames) || !xlsx?.utils?.sheet_to_json) {
    throw new Error("The statement workbook could not be read.");
  }
  const allRows = [];
  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets?.[sheetName];
    if (!sheet) continue;
    const matrix = xlsx.utils.sheet_to_json(sheet, {header:1,defval:"",raw:true});
    const headerRow = matrix.findIndex(row => {
      const keys = row.map(yesbossHeaderKey);
      const hasDate = keys.some(k => ["date","transactiondate","transactiondatetime","tripdate","fueldate"].includes(k));
      const hasValue = keys.some(k => ["amount","totalamount","totalamountaed","grossfare","fare","netearnings","tollamount","transactionamount"].includes(k));
      return hasDate && hasValue;
    });
    if (headerRow < 0) continue;
    const rows = xlsx.utils.sheet_to_json(sheet, {range:headerRow,defval:"",raw:true});
    allRows.push(...rows);
  }
  if (!allRows.length) throw new Error("No transaction rows with date and amount columns were found in any worksheet.");
  return allRows;
}
async function yesbossReadStatement(file) {
  if (!file) throw new Error("Choose a statement file first.");
  if (!window.XLSX) throw new Error("Excel/CSV reader is unavailable. Reload with internet.");
  const buffer = await file.arrayBuffer();
  const workbook = window.XLSX.read(buffer, { type: "array", cellDates: true });
  return yesbossStatementRowsFromWorkbook(workbook, window.XLSX);
}
async function yesbossImportLookups() {
  const [drivers, vehicles] = await Promise.all([
    db.from("profiles").select("id,full_name,driver_id").eq("role","driver"),
    db.from("vehicles").select("id,make_model,plate_number,fuel_card_reference,salik_tag_reference")
  ]);
  if (drivers.error) throw drivers.error;
  if (vehicles.error) throw vehicles.error;
  const driverMap = new Map();
  (drivers.data || []).forEach(d => {
    if (d.full_name) driverMap.set(String(d.full_name).trim().toLowerCase(), d.id);
    if (d.driver_id) driverMap.set(String(d.driver_id).trim().toLowerCase(), d.id);
  });
  const normalize = value => String(value || "").replace(/\s/g,"").toLowerCase();
  const vehicleMap = new Map();
  const fuelCardMap = new Map();
  const salikTagMap = new Map();
  const vehicleById = new Map();
  (vehicles.data || []).forEach(v => {
    vehicleById.set(v.id,v);
    if (normalize(v.plate_number)) vehicleMap.set(normalize(v.plate_number),v.id);
    if (normalize(v.fuel_card_reference)) fuelCardMap.set(normalize(v.fuel_card_reference),v.id);
    if (normalize(v.salik_tag_reference)) salikTagMap.set(normalize(v.salik_tag_reference),v.id);
  });
  return { driverMap, vehicleMap, fuelCardMap, salikTagMap, vehicleById };
}
function yesbossResolveDriver(row, lookups) {
  const name = String(yesbossCell(row, ["driver","driver name","captain","partner name","driver id","driver code","operator name","driver uuid"]) || "").trim().toLowerCase();
  return lookups.driverMap.get(name) || null;
}
function yesbossResolveVehicle(row, lookups, purpose = "platform") {
  const normalize = value => String(value || "").replace(/\s/g,"").toLowerCase();
  const plate = normalize(yesbossCell(row, ["plate","plate no","plate number","vehicle plate","vehicle plate number","registration number","registration no","vehicle registration","vehicle registration no","vehicle registration number","car plate","car registration"]));
  if (plate && lookups.vehicleMap.has(plate)) return lookups.vehicleMap.get(plate);
  if (purpose === "fuel") {
    const card = normalize(yesbossCell(row, ["card","card number","fuel card","fuel card number","fuel card reference","chip","chip id","chip number","efi chip","vehicle chip","asset id"]));
    if (card && lookups.fuelCardMap.has(card)) return lookups.fuelCardMap.get(card);
  }
  if (purpose === "salik") {
    const tag = normalize(yesbossCell(row, ["salik tag","salik tag id","tag id","tag number","tag serial","tag reference","salik account","salik account number"]));
    if (tag && lookups.salikTagMap.has(tag)) return lookups.salikTagMap.get(tag);
  }
  return null;
}
function yesbossRenderRows(id, rows, cols, emptyText) {
  const target = document.getElementById(id);
  if (!target) return;
  target.innerHTML = rows.length ? rows.map(row => "<tr>" + cols.map(col => "<td>" + escapeText(col(row) ?? "—") + "</td>").join("") + "</tr>").join("") :
    '<tr><td colspan="' + cols.length + '">' + escapeText(emptyText) + "</td></tr>";
}
async function loadFleetIntegrations() {
  if (!isYesbossOffice()) return;
  const [platforms, tolls, fuel] = await Promise.all([
    db.from("platform_trip_transactions").select("platform,transaction_date,platform_trip_id,driver_name,vehicle_plate,gross_amount,platform_commission,net_amount").order("transaction_date",{ascending:false}).limit(3000),
    db.from("salik_transactions").select("transaction_at,plate_number,toll_gate,direction,amount,transaction_reference").order("transaction_at",{ascending:false}).limit(500),
    db.from("fuel_transactions").select("transaction_at,provider,plate_number,litres,total_amount,transaction_reference").order("transaction_at",{ascending:false}).limit(500)
  ]);
  for (const r of [platforms,tolls,fuel]) if (r.error) {
    const el = document.getElementById("platformImportMessage");
    if (el) el.textContent = "Could not load imported records: " + r.error.message;
    return;
  }
  const pRows = platforms.data || [], tRows = tolls.data || [], fRows = fuel.data || [];
  for (const key of ["uber","yango","bolt"]) {
    const total = pRows.filter(x => x.platform === key).reduce((n,x) => n + Number(x.net_amount || 0),0);
    const el = document.getElementById("platform" + key[0].toUpperCase() + key.slice(1) + "Total");
    if (el) el.textContent = total.toFixed(2);
  }
  const costs = tRows.reduce((n,x)=>n+Number(x.amount||0),0) + fRows.reduce((n,x)=>n+Number(x.total_amount||0),0);
  const totalEl = document.getElementById("fleetTollFuelTotal");
  if (totalEl) totalEl.textContent = costs.toFixed(2);
  yesbossRenderRows("platformImportRows",pRows.slice(0,100),[
    x=>x.platform.toUpperCase(),x=>x.transaction_date,x=>x.platform_trip_id,x=>x.driver_name,x=>x.vehicle_plate,
    x=>Number(x.gross_amount||0).toFixed(2),x=>Number(x.platform_commission||0).toFixed(2),x=>Number(x.net_amount||0).toFixed(2)
  ],"No imported platform trips yet.");
  yesbossRenderRows("salikImportRows",tRows.slice(0,100),[
    x=>yesbossDubaiDateTime(x.transaction_at),x=>x.plate_number,x=>x.toll_gate,x=>x.direction, x=>Number(x.amount||0).toFixed(2),x=>x.transaction_reference
  ],"No Salik transactions yet.");
  yesbossRenderRows("fuelImportRows",fRows.slice(0,100),[
    x=>yesbossDubaiDateTime(x.transaction_at),x=>String(x.provider).replace(/_/g," ").toUpperCase(),x=>x.plate_number,
    x=>Number(x.litres||0).toFixed(2),x=>Number(x.total_amount||0).toFixed(2),x=>x.transaction_reference
  ],"No imported fuel transactions yet.");
}
async function yesbossInsertBatches(table, rows, conflict) {
  let inserted = 0;
  for (let i = 0; i < rows.length; i += 200) {
    const { data, error } = await db.from(table).upsert(rows.slice(i,i+200), {
      onConflict: conflict, ignoreDuplicates: true
    }).select("id");
    if (error) throw error;
    inserted += data?.length || 0;
  }
  return inserted;
}
async function importPlatformStatement() {
  const msg = document.getElementById("platformImportMessage");
  try {
    if (!isYesbossOffice() || !currentUser) throw new Error("Office access required.");
    msg.textContent = "Reading platform statement...";
    const platform = document.getElementById("platformImportType").value;
    const file = document.getElementById("platformImportFile").files[0];
    const rows = await yesbossReadStatement(file);
    yesbossAssertAED(rows, "Platform");
    const lookups = await yesbossImportLookups();
    const records = [];
    rows.forEach((row,index) => {
      const date = yesbossDate(yesbossCell(row,["date","trip date","created at","completed at","timestamp"]));
      if (!date) return;
      const gross = yesbossAmount(yesbossCell(row,["gross","gross fare","fare","trip fare","total fare","rider payment","amount"]));
      const commission = yesbossAmount(yesbossCell(row,["commission","platform fee","service fee","uber fee","bolt commission","yango commission"]));
      const bonus = yesbossAmount(yesbossCell(row,["bonus","incentive","promotion","reward"]));
      const toll = yesbossAmount(yesbossCell(row,["toll","salik","toll reimbursement","toll fee"]));
      const cash = yesbossAmount(yesbossCell(row,["cash collected","cash payment","cash amount"]));
      const netCell = yesbossCell(row,["net","net earnings","net amount","payout","driver earnings","partner earnings","amount paid"]);
      const net = netCell === null || netCell === "" ? Math.max(0,gross-commission+bonus+toll-cash) : yesbossAmount(netCell);
      const tripId = String(yesbossCell(row,["trip id","ride id","order id","uuid","job id","transaction id"]) || yesbossStableRef(row,index,"AUTO-")).trim();
      const driverName = String(yesbossCell(row,["driver","driver name","captain","partner name","driver id","driver code"]) || "").trim();
      const plate = String(yesbossCell(row,["plate","plate number","vehicle plate","registration number","vehicle registration","car plate"]) || "").trim();
      records.push({
        platform, transaction_date:yesbossDubaiDate(date), platform_trip_id:tripId, driver_id:yesbossResolveDriver(row,lookups),
        vehicle_id:yesbossResolveVehicle(row,lookups), driver_name:driverName||null, vehicle_plate:plate||null,
        trip_status:String(yesbossCell(row,["status","trip status","ride status","order status"])||"completed"),
        gross_amount:gross,platform_commission:commission,toll_amount:toll,bonus_amount:bonus,cash_collected:cash,net_amount:net,
        currency:"AED",source_file:file.name,source_row:row,imported_by:currentUser.id
      });
    });
    if (!records.length) throw new Error("No usable rows. Check that the file includes a trip date column.");
    const count=await yesbossInsertBatches("platform_trip_transactions",records,"platform,platform_trip_id");
    msg.textContent=count+" new "+platform.toUpperCase()+" trip(s) imported; "+(records.length-count)+" duplicate(s) skipped. Driver/plate matching is automatic when the statement names match YESBOSS records.";
    await loadFleetIntegrations();
  } catch(error) { msg.textContent="Import failed: "+(error.message||String(error)); }
}
async function importSalikStatement() {
  const msg=document.getElementById("salikImportMessage");
  try {
    if(!isYesbossOffice()||!currentUser)throw new Error("Office access required.");
    msg.textContent="Reading Salik statement...";
    const file=document.getElementById("salikImportFile").files[0];
    const rows=await yesbossReadStatement(file);
    yesbossAssertAED(rows,"Salik");
    const lookups=await yesbossImportLookups(),records=[];
    rows.forEach((row,index)=>{
      const date=yesbossDate(yesbossCell(row,["date","transaction date","trip date","date time","transaction datetime","transaction date time"]),yesbossCell(row,["time","transaction time"]));
      const amount=yesbossAmount(yesbossCell(row,["amount","toll amount","charge","transaction amount","salik amount","amount aed"]));
      const vehicleId=yesbossResolveVehicle(row,lookups,"salik");
      const plate=String(yesbossCell(row,["plate","plate no","plate number","vehicle plate","vehicle registration no","registration number"])||lookups.vehicleById.get(vehicleId)?.plate_number||"").trim();
      if(!date||(!plate&&!vehicleId)||amount<=0)return;
      const ref=String(yesbossCell(row,["transaction id","transaction reference","reference","transaction number","id","salik transaction id"])||yesbossStableRef(row,index,"SALIK-")).trim();
      records.push({transaction_at:date,transaction_reference:ref,plate_number:plate,vehicle_id:vehicleId,
        driver_id:yesbossResolveDriver(row,lookups),toll_gate:String(yesbossCell(row,["location","toll gate","gate","salik gate","toll point"])||"")||null,
        direction:String(yesbossCell(row,["direction","travel direction"])||"")||null,amount,source_file:file.name,source_row:row,imported_by:currentUser.id});
    });
    if(!records.length)throw new Error("No usable rows. Required columns: date, plate and amount.");
    const count=await yesbossInsertBatches("salik_transactions",records,"transaction_reference");
    msg.textContent=count+" Salik transaction(s) imported; "+(records.length-count)+" duplicate(s) skipped.";
    await loadFleetIntegrations();
  }catch(error){msg.textContent="Salik import failed: "+(error.message||String(error));}
}
async function importFuelStatement() {
  const msg=document.getElementById("fuelImportMessage");
  try {
    if(!isYesbossOffice()||!currentUser)throw new Error("Office access required.");
    msg.textContent="Reading fuel statement...";
    const provider=document.getElementById("fuelImportProvider").value,file=document.getElementById("fuelImportFile").files[0];
    const rows=await yesbossReadStatement(file);
    yesbossAssertAED(rows,"Fuel");
    const lookups=await yesbossImportLookups(),records=[];
    rows.forEach((row,index)=>{
      const date=yesbossDate(yesbossCell(row,["date","transaction date","fuel date","date time","transaction datetime","transaction date time"]),yesbossCell(row,["time","transaction time"]));
      const amount=yesbossAmount(yesbossCell(row,["amount","total","total amount","total amount aed","total including vat","amount including vat","transaction amount","value","value aed","total aed","total price"]));
      const vehicleId=yesbossResolveVehicle(row,lookups,"fuel");
      const plate=String(yesbossCell(row,["plate","plate no","plate number","vehicle plate","registration number","vehicle registration no","vehicle registration number","vehicle"])||lookups.vehicleById.get(vehicleId)?.plate_number||"").trim();
      if(!date||amount<=0)return;
      const ref=String(yesbossCell(row,["transaction id","transaction reference","reference","receipt number","receipt no","invoice number","order id","id","transaction no"])||yesbossStableRef(row,index,provider.toUpperCase()+"-")).trim();
      const litres=yesbossAmount(yesbossCell(row,["litres","liters","quantity","volume","fuel quantity","quantity litres","volume litres","litres filled"]));
      const unit=yesbossAmount(yesbossCell(row,["unit price","price per litre","price per liter","price per litre aed","rate"]));
      records.push({provider,transaction_at:date,transaction_reference:ref,fuel_type:String(yesbossCell(row,["fuel type","product","grade","fuel","product description"])||"")||null,
        litres,unit_price:unit,total_amount:amount,odometer_km:yesbossAmount(yesbossCell(row,["odometer","odometer km","mileage","km","vehicle mileage"]))||null,
        vehicle_id:vehicleId,driver_id:yesbossResolveDriver(row,lookups),plate_number:plate||null,
        fuel_card_reference:String(yesbossCell(row,["card","card number","fuel card","fuel card number","fuel card reference","tag","chip","chip number","efi chip","vehicle id","asset id"])||"")||null,
        station_name:String(yesbossCell(row,["station","station name","location","vendor","fuel station"])||"")||null,
        source_file:file.name,source_row:row,imported_by:currentUser.id});
    });
    if(!records.length)throw new Error("No usable rows. Required columns: date and total amount.");
    const count=await yesbossInsertBatches("fuel_transactions",records,"provider,transaction_reference");
    msg.textContent=count+" fuel transaction(s) imported; "+(records.length-count)+" duplicate(s) skipped.";
    await loadFleetIntegrations();
  }catch(error){msg.textContent="Fuel import failed: "+(error.message||String(error));}
}
function yesbossDownloadTemplate(filename,sheet,headers){
  if(!window.XLSX){alert("Excel template generator unavailable.");return;}
  const wb=window.XLSX.utils.book_new();
  const ws=window.XLSX.utils.aoa_to_sheet([headers]);
  window.XLSX.utils.book_append_sheet(wb,ws,sheet);
  window.XLSX.writeFile(wb,filename);
}
function downloadPlatformTemplate(){yesbossDownloadTemplate("YESBOSS-Platform-Import-Template.xlsx","Trips",["Trip Date","Trip ID","Driver Name","Plate Number","Status","Gross Fare","Commission","Toll","Bonus","Cash Collected","Net Earnings"]);}
function downloadSalikTemplate(){yesbossDownloadTemplate("YESBOSS-Salik-Import-Template.xlsx","Salik",["Transaction Date","Transaction Time","Transaction ID","Plate Number","Toll Gate","Direction","Amount"]);}
function downloadFuelTemplate(){yesbossDownloadTemplate("YESBOSS-Fuel-Import-Template.xlsx","Fuel",["Transaction Date","Transaction Time","Transaction ID","Plate Number","Driver Name","Fuel Type","Litres","Unit Price","Total Amount","Odometer KM","Fuel Card","Station"]);}

/* Office staff directory, attendance and protected monthly payroll. */
let yesbossOfficeStaff = [];
async function loadOfficeStaff(){
  if(!isYesbossOffice())return;
  const [staff,attendance]=await Promise.all([
    db.from("profiles").select("id,full_name,role,mobile,is_active").in("role",["staff","manager"]).order("full_name"),
    db.from("staff_attendance").select("staff_id,work_date,attendance_status,clock_in,clock_out,notes").eq("work_date",document.getElementById("staffAttendanceDate")?.value||new Date().toLocaleDateString("en-CA")).order("created_at",{ascending:false})
  ]);
  const message=document.getElementById("staffAttendanceMessage");
  if(staff.error){if(message)message.textContent=staff.error.message;return;}
  yesbossOfficeStaff=staff.data||[];
  const staffMap=new Map(yesbossOfficeStaff.map(s=>[s.id,s]));
  const rows=document.getElementById("officeStaffRows");
  if(rows)rows.innerHTML=yesbossOfficeStaff.length?yesbossOfficeStaff.map(s=>'<tr><td>'+escapeText(s.full_name)+'</td><td>'+escapeText(s.role.toUpperCase())+'</td><td>'+escapeText(s.mobile||"—")+'</td><td>'+ (s.is_active?"Active":"Inactive")+'</td></tr>').join(""):'<tr><td colspan="4">No office staff accounts yet. Register an Office Staff account and approve it from Account Approvals.</td></tr>';
  for(const id of ["staffAttendancePerson","staffPayrollPerson"]){
    const el=document.getElementById(id);if(!el)continue;
    const old=el.value;el.innerHTML='<option value="">Select staff</option>'+yesbossOfficeStaff.map(s=>'<option value="'+escapeText(s.id)+'">'+escapeText(s.full_name)+' · '+escapeText(s.role)+'</option>').join("");
    if(old&&staffMap.has(old))el.value=old;
  }
  const dateEl=document.getElementById("staffAttendanceDate");
  if(dateEl&&!dateEl.value)dateEl.value=new Date().toLocaleDateString("en-CA");
  const attendRows=document.getElementById("staffAttendanceRows");
  if(attendRows)attendRows.innerHTML=attendance.error?'<tr><td colspan="6">'+escapeText(attendance.error.message)+'</td></tr>':(attendance.data||[]).map(a=>'<tr><td>'+escapeText(staffMap.get(a.staff_id)?.full_name||"Staff")+'</td><td>'+escapeText(a.work_date)+'</td><td>'+escapeText(a.attendance_status.toUpperCase())+'</td><td>'+escapeText(a.clock_in?new Date(a.clock_in).toLocaleTimeString():"—")+'</td><td>'+escapeText(a.clock_out?new Date(a.clock_out).toLocaleTimeString():"—")+'</td><td>'+escapeText(a.notes||"—")+'</td></tr>').join("")||'<tr><td colspan="6">No attendance for this date.</td></tr>';
  const month=document.getElementById("staffPayrollMonth");
  if(month&&!month.value)month.value=new Date().toLocaleDateString("en-CA").slice(0,7);
  if(month&&!month.dataset.bound){month.addEventListener("change",loadStaffPayrollRows);month.dataset.bound="1";}
  for(const id of ["staffPayrollBasic","staffPayrollBonus","staffPayrollDeductions","staffPayrollAdvances","staffPayrollPaid"]){
    const el=document.getElementById(id);if(el&&!el.dataset.bound){el.addEventListener("input",staffPayrollAmounts);el.dataset.bound="1";}
  }
  const attendanceDate=document.getElementById("staffAttendanceDate");
  if(attendanceDate&&!attendanceDate.dataset.bound){attendanceDate.addEventListener("change",loadOfficeStaff);attendanceDate.dataset.bound="1";}
  if(String(currentProfile?.role||"").toLowerCase()!=="staff")await loadStaffPayrollRows();
}
async function saveStaffAttendance(){
  if(!isYesbossOffice()||!currentUser)return;
  const staffId=document.getElementById("staffAttendancePerson").value,date=document.getElementById("staffAttendanceDate").value,msg=document.getElementById("staffAttendanceMessage");
  if(!staffId||!date){msg.textContent="Choose a staff member and date.";return;}
  const clockIn=document.getElementById("staffClockIn").value,clockOut=document.getElementById("staffClockOut").value;
  const iso=(time)=>time?new Date(date+"T"+time+":00+04:00").toISOString():null;
  const payload={staff_id:staffId,work_date:date,attendance_status:document.getElementById("staffAttendanceStatus").value,
    clock_in:iso(clockIn),clock_out:iso(clockOut),notes:document.getElementById("staffAttendanceNotes").value.trim()||null,marked_by:currentUser.id};
  if(clockIn&&clockOut&&clockOut<clockIn){msg.textContent="Clock-out must be after clock-in. For overnight shifts, record the next date separately.";return;}
  const {error}=await db.from("staff_attendance").upsert(payload,{onConflict:"staff_id,work_date"});
  if(error){msg.textContent="Attendance not saved: "+error.message;return;}
  msg.textContent="Staff attendance saved.";
  await loadOfficeStaff();
}
let yesbossStaffPayrollRows = [];
function staffPayrollAmounts(){
  const val=id=>{
    const parsed=Number(document.getElementById(id)?.value||0);
    return Number.isFinite(parsed)&&parsed>=0?Math.round(parsed*100)/100:0;
  };
  const net=Math.round((val("staffPayrollBasic")+val("staffPayrollBonus")-val("staffPayrollDeductions")-val("staffPayrollAdvances"))*100)/100;
  const paid=val("staffPayrollPaid");
  const el=document.getElementById("staffPayrollNet");if(el)el.textContent=net.toFixed(2);
  return {net,paid};
}
async function saveStaffPayroll(){
  if(!isYesbossOffice()||!currentUser||String(currentProfile?.role||"").toLowerCase()==="staff")return;
  const staffId=document.getElementById("staffPayrollPerson").value,month=document.getElementById("staffPayrollMonth").value,msg=document.getElementById("staffPayrollMessage");
  const {net,paid}=staffPayrollAmounts();
  if(!staffId||!month){msg.textContent="Select staff and payroll month.";return;}
  if(net<0||paid>net){msg.textContent="Paid amount cannot exceed net payable. Check salary amounts.";return;}
  const payload={staff_id:staffId,pay_period:month+"-01",basic_salary:Number(document.getElementById("staffPayrollBasic").value||0),
    bonus:Number(document.getElementById("staffPayrollBonus").value||0),deductions:Number(document.getElementById("staffPayrollDeductions").value||0),
    advances:Number(document.getElementById("staffPayrollAdvances").value||0),net_payable:net,amount_paid:paid,
    notes:document.getElementById("staffPayrollNotes").value.trim()||null,created_by:currentUser.id};
  const {error}=await db.from("staff_payroll").upsert(payload,{onConflict:"staff_id,pay_period"});
  if(error){msg.textContent="Payroll not saved: "+error.message;return;}
  msg.textContent="Staff payroll saved.";await loadStaffPayrollRows();
}
async function loadStaffPayrollRows(){
  if(!isYesbossOffice()||String(currentProfile?.role||"").toLowerCase()==="staff")return;
  const month=document.getElementById("staffPayrollMonth")?.value,target=document.getElementById("staffPayrollRows");
  if(!month||!target)return;
  const {data,error}=await db.from("staff_payroll").select("staff_id,pay_period,basic_salary,bonus,deductions,advances,net_payable,amount_paid,notes").eq("pay_period",month+"-01").order("staff_id",{ascending:true});
  if(error){target.innerHTML='<tr><td colspan="5">'+escapeText(error.message)+'</td></tr>';return;}
  yesbossStaffPayrollRows=data||[];
  const map=new Map(yesbossOfficeStaff.map(s=>[s.id,s]));
  target.innerHTML=yesbossStaffPayrollRows.length?yesbossStaffPayrollRows.map(x=>{
    const net=Number(x.net_payable||0),paid=Number(x.amount_paid||0),balance=Math.max(0,net-paid);
    return '<tr><td>'+escapeText(map.get(x.staff_id)?.full_name||"Staff")+'</td><td>'+escapeText(x.pay_period)+'</td><td>'+net.toFixed(2)+'</td><td>'+paid.toFixed(2)+'</td><td>'+balance.toFixed(2)+'</td></tr>';
  }).join(""):'<tr><td colspan="5">No staff payroll for this month.</td></tr>';
}
function exportStaffPayroll(){
  if(!isYesbossOffice()||String(currentProfile?.role||"").toLowerCase()==="staff")return;
  const month=document.getElementById("staffPayrollMonth")?.value;
  if(!month){alert("Choose a staff salary month.");return;}
  const map=new Map(yesbossOfficeStaff.map(s=>[s.id,s]));
  const columns=["Month","Staff Member","Basic Salary AED","Bonus AED","Deductions AED","Advances AED","Net Payable AED","Paid AED","Balance AED","Status","Notes"];
  const rows=yesbossStaffPayrollRows.map(x=>{
    const net=Number(x.net_payable||0),paid=Number(x.amount_paid||0),balance=Math.max(0,net-paid);
    return [month,map.get(x.staff_id)?.full_name||"Staff",x.basic_salary,x.bonus,x.deductions,x.advances,net,paid,balance,paid<=0?"Pending":balance<=0?"Paid":"Part Paid",x.notes||""];
  });
  yesbossExportExcel("YESBOSS-Staff-Salary-"+month+".xlsx","Staff Payroll",columns,rows);
}


/* YESBOSS invoice register and UAE VAT calculation controls. */
let yesbossInvoices = [];
let yesbossInvoiceCustomers = [];
let yesbossInvoiceBookings = [];
function isYesbossInvoiceManager() {
  return ["admin","manager"].includes(String(currentProfile?.role || "").toLowerCase()) && currentProfile?.is_active === true;
}
function invoiceMoney(value) {
  return Number(value || 0).toLocaleString("en-AE",{minimumFractionDigits:2,maximumFractionDigits:2});
}
function updateInvoiceTotals() {
  const subtotal = Math.max(0,Number(document.getElementById("invoiceSubtotal")?.value || 0));
  const rate = Math.min(100,Math.max(0,Number(document.getElementById("invoiceVatRate")?.value || 0)));
  const vat = Math.round(subtotal * rate) / 100;
  const total = Math.round((subtotal + vat) * 100) / 100;
  const vatInput = document.getElementById("invoiceVatAmount");
  const totalInput = document.getElementById("invoiceTotalAmount");
  if(vatInput) vatInput.value = vat.toFixed(2);
  if(totalInput) totalInput.value = total.toFixed(2);
  return {subtotal:Math.round(subtotal*100)/100,rate,vat:Math.round(vat*100)/100,total};
}
let yesbossCompanyBillingSettings = null;
async function loadCompanyBillingSettings() {
  if(!isYesbossInvoiceManager()) return;
  const {data,error} = await db.from("company_settings")
    .select("id,legal_name,trn,registered_address,phone,email,website,default_vat_rate,updated_at")
    .eq("id",1).maybeSingle();
  const message = document.getElementById("companyBillingMessage");
  if(error) {
    if(message) message.textContent = "Company settings unavailable: " + error.message;
    return;
  }
  yesbossCompanyBillingSettings = data || null;
  const values = {
    companyLegalName:data?.legal_name || "YESBOSS Luxury Transport LLC",
    companyTRN:data?.trn || "",
    companyAddress:data?.registered_address || "",
    companyPhone:data?.phone || "",
    companyEmail:data?.email || "",
    companyWebsite:data?.website || "",
    companyDefaultVatRate:data?.default_vat_rate ?? 5
  };
  Object.entries(values).forEach(([id,value]) => {
    const el = document.getElementById(id);
    if(el) el.value = value;
  });
  const isAdmin = String(currentProfile?.role || "").toLowerCase() === "admin";
  ["companyLegalName","companyTRN","companyAddress","companyPhone","companyEmail","companyWebsite","companyDefaultVatRate"].forEach(id => {
    const el = document.getElementById(id);
    if(el) el.disabled = !isAdmin;
  });
  const save = document.getElementById("companyBillingSaveButton");
  if(save) save.disabled = !isAdmin;
  if(message) message.textContent = isAdmin ? "Admin-only editing. Supplier details are snapshotted onto each new invoice." : "Read-only company billing identity. Contact an admin to change these details.";
  const vat = document.getElementById("invoiceVatRate");
  if(vat && vat.dataset.userEdited !== "1") vat.value = String(data?.default_vat_rate ?? 5);
}
async function saveCompanyBillingSettings(event) {
  event.preventDefault();
  if(String(currentProfile?.role || "").toLowerCase() !== "admin" || !currentUser) return;
  const message = document.getElementById("companyBillingMessage");
  const button = document.getElementById("companyBillingSaveButton");
  const payload = {
    id:1,
    legal_name:document.getElementById("companyLegalName").value.trim(),
    trn:document.getElementById("companyTRN").value.trim() || null,
    registered_address:document.getElementById("companyAddress").value.trim() || null,
    phone:document.getElementById("companyPhone").value.trim() || null,
    email:document.getElementById("companyEmail").value.trim() || null,
    website:document.getElementById("companyWebsite").value.trim() || null,
    default_vat_rate:Number(document.getElementById("companyDefaultVatRate").value || 5),
    updated_by:currentUser.id,
    updated_at:new Date().toISOString()
  };
  if(payload.legal_name.length<2 || payload.default_vat_rate<0 || payload.default_vat_rate>100) {
    message.textContent = "Enter a valid legal company name and VAT rate.";
    return;
  }
  button.disabled = true;
  const {error} = await db.from("company_settings").upsert(payload,{onConflict:"id"});
  button.disabled = false;
  if(error) { message.textContent = "Company settings were not saved: " + error.message; return; }
  message.textContent = "Company billing identity saved. New invoices will use this supplier snapshot.";
  await loadCompanyBillingSettings();
}
async function loadInvoiceOptions() {
  if(!isYesbossInvoiceManager()) return;
  await loadCompanyBillingSettings();
  const customerSelect = document.getElementById("invoiceCustomer");
  const bookingSelect = document.getElementById("invoiceBooking");
  if(!customerSelect || !bookingSelect) return;
  const [customers,bookings] = await Promise.all([
    db.from("customers").select("id,full_name,phone,company_name").eq("status","active").order("full_name").limit(500),
    db.from("bookings").select("id,booking_reference,booking_date,customer_id,guest_name,customer_name,guest_phone,pickup_location,dropoff_location").order("booking_date",{ascending:false}).limit(500)
  ]);
  if(customers.error || bookings.error) {
    document.getElementById("invoiceMessage").textContent = "Invoice options unavailable: " + (customers.error?.message || bookings.error?.message);
    return;
  }
  yesbossInvoiceCustomers = customers.data || [];
  yesbossInvoiceBookings = bookings.data || [];
  const invoiceDateInput = document.getElementById("invoiceDate");
  if(invoiceDateInput && !invoiceDateInput.value) invoiceDateInput.value = new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
  updateInvoiceTotals();
  customerSelect.innerHTML = '<option value="">Select customer</option>' + yesbossInvoiceCustomers.map(c => '<option value="'+escapeText(c.id)+'">'+escapeText(c.full_name)+' · '+escapeText(c.phone)+'</option>').join("");
  bookingSelect.innerHTML = '<option value="">No linked booking</option>' + yesbossInvoiceBookings.map(b => '<option value="'+escapeText(b.id)+'">'+escapeText(b.booking_reference)+' · '+escapeText(b.booking_date)+' · '+escapeText(b.guest_name || b.customer_name || "Guest")+'</option>').join("");
}
function applyInvoiceCustomer() {
  const id = document.getElementById("invoiceCustomer")?.value;
  const c = yesbossInvoiceCustomers.find(x => x.id === id);
  if(!c) return;
  document.getElementById("invoiceCustomerName").value = c.full_name || "";
  document.getElementById("invoiceCustomerPhone").value = c.phone || "";
  document.getElementById("invoiceCompany").value = c.company_name || "";
}
function applyInvoiceBooking() {
  const id = document.getElementById("invoiceBooking")?.value;
  const b = yesbossInvoiceBookings.find(x => x.id === id);
  if(!b) return;
  if(b.customer_id) {
    const customer = yesbossInvoiceCustomers.find(x => x.id === b.customer_id);
    if(customer) {
      document.getElementById("invoiceCustomer").value = customer.id;
      applyInvoiceCustomer();
    }
  }
  document.getElementById("invoiceCustomerName").value ||= b.guest_name || b.customer_name || "";
  document.getElementById("invoiceCustomerPhone").value ||= b.guest_phone || "";
  document.getElementById("invoiceDescription").value = "Chauffeur transfer: " + (b.pickup_location || "Pickup") + " to " + (b.dropoff_location || "Destination") + " · Booking " + (b.booking_reference || "");
}
async function loadInvoices() {
  if(!isYesbossInvoiceManager()) {
    const message = document.getElementById("invoiceMessage");
    if(message) message.textContent = "Invoice access is restricted to active administrators and managers.";
    return;
  }
  const rows = document.getElementById("invoiceRows");
  if(!rows) return;
  rows.innerHTML = '<tr><td colspan="8">Loading invoices...</td></tr>';
  const {data,error} = await db.from("invoices")
    .select("id,invoice_number,invoice_date,due_date,customer_id,booking_id,customer_name,customer_phone,billing_company,description,subtotal,vat_rate,vat_amount,total_amount,currency,status,payment_method,payment_reference,paid_at,notes,supplier_legal_name,supplier_trn,supplier_address,supplier_phone,supplier_email,created_at")
    .order("invoice_date",{ascending:false}).limit(1000);
  if(error) {
    rows.innerHTML = '<tr><td colspan="8">'+escapeText(error.message)+'</td></tr>';
    document.getElementById("invoiceMessage").textContent = "Could not load invoices.";
    return;
  }
  yesbossInvoices = data || [];
  const paid = yesbossInvoices.filter(x => x.status === "paid").reduce((sum,x)=>sum+Number(x.total_amount||0),0);
  const outstanding = yesbossInvoices.filter(x => ["draft","sent"].includes(x.status)).reduce((sum,x)=>sum+Number(x.total_amount||0),0);
  document.getElementById("invoiceCount").textContent = yesbossInvoices.length;
  document.getElementById("invoicePaidTotal").textContent = invoiceMoney(paid);
  document.getElementById("invoiceOutstandingTotal").textContent = invoiceMoney(outstanding);
  const status = document.getElementById("invoiceFilterStatus")?.value || "all";
  const term = String(document.getElementById("invoiceSearch")?.value || "").trim().toLowerCase();
  const visible = yesbossInvoices.filter(x => (status === "all" || x.status === status) &&
    [x.invoice_number,x.customer_name,x.customer_phone,x.billing_company,x.booking_id,x.description].join(" ").toLowerCase().includes(term));
  rows.innerHTML = visible.length ? visible.map(x => {
    const actions = [
      '<button type="button" class="secondary" data-invoice-print="'+escapeText(x.id)+'">PRINT</button><button type="button" class="secondary" data-invoice-history="'+escapeText(x.id)+'">HISTORY</button>',
      x.status === "draft" ? '<button type="button" class="secondary" data-invoice-status="sent" data-invoice-id="'+escapeText(x.id)+'">MARK SENT</button>' : "",
      ["draft","sent"].includes(x.status) ? '<button type="button" data-invoice-status="paid" data-invoice-id="'+escapeText(x.id)+'">MARK PAID</button><button type="button" class="secondary" data-invoice-status="void" data-invoice-id="'+escapeText(x.id)+'">VOID</button>' : ""
    ].join(" ");
    return '<tr><td><strong>'+escapeText(x.invoice_number)+'</strong><br><small>'+(x.booking_id?"Booking linked":"Standalone")+'</small></td>' +
      '<td>'+escapeText(x.invoice_date)+(x.due_date?'<br><small>Due '+escapeText(x.due_date)+'</small>':'')+'</td>' +
      '<td>'+escapeText(x.customer_name)+(x.billing_company?'<br><small>'+escapeText(x.billing_company)+'</small>':'')+'</td>' +
      '<td>'+invoiceMoney(x.subtotal)+'</td><td>'+invoiceMoney(x.vat_amount)+'<br><small>'+Number(x.vat_rate).toFixed(2)+'%</small></td>' +
      '<td><strong>'+invoiceMoney(x.total_amount)+' '+escapeText(x.currency)+'</strong></td><td>'+escapeText(x.status.toUpperCase())+'</td><td>'+actions+'</td></tr>';
  }).join("") : '<tr><td colspan="8">No invoices match this filter.</td></tr>';
  rows.querySelectorAll("[data-invoice-status]").forEach(button => button.addEventListener("click",()=>updateInvoiceStatus(button.dataset.invoiceId,button.dataset.invoiceStatus)));
  rows.querySelectorAll("[data-invoice-print]").forEach(button => button.addEventListener("click",()=>printYesbossInvoice(button.dataset.invoicePrint)));
  rows.querySelectorAll("[data-invoice-history]").forEach(button => button.addEventListener("click",()=>loadInvoiceAuditHistory(button.dataset.invoiceHistory)));
  document.getElementById("invoiceMessage").textContent = visible.length + " invoice(s) shown. UAE VAT calculation is applied using the rate saved on each invoice.";
}
async function saveYesbossInvoice(event) {
  event.preventDefault();
  if(!isYesbossInvoiceManager() || !currentUser) return;
  const message = document.getElementById("invoiceMessage");
  const button = document.getElementById("invoiceSaveButton");
  const totals = updateInvoiceTotals();
  const invoiceDate = document.getElementById("invoiceDate").value;
  const dueDate = document.getElementById("invoiceDueDate").value || null;
  const status = document.getElementById("invoiceStatus").value;
  const payload = {
    invoice_date:invoiceDate,due_date:dueDate,
    customer_id:document.getElementById("invoiceCustomer").value || null,
    booking_id:document.getElementById("invoiceBooking").value || null,
    customer_name:document.getElementById("invoiceCustomerName").value.trim(),
    customer_phone:document.getElementById("invoiceCustomerPhone").value.trim() || null,
    billing_company:document.getElementById("invoiceCompany").value.trim() || null,
    description:document.getElementById("invoiceDescription").value.trim(),
    subtotal:totals.subtotal,vat_rate:totals.rate,vat_amount:totals.vat,total_amount:totals.total,
    currency:"AED",status,notes:document.getElementById("invoiceNotes").value.trim() || null,
    supplier_legal_name:yesbossCompanyBillingSettings?.legal_name || "YESBOSS Luxury Transport LLC",
    supplier_trn:yesbossCompanyBillingSettings?.trn || null,
    supplier_address:yesbossCompanyBillingSettings?.registered_address || null,
    supplier_phone:yesbossCompanyBillingSettings?.phone || null,
    supplier_email:yesbossCompanyBillingSettings?.email || null,
    created_by:currentUser.id,updated_at:new Date().toISOString()
  };
  if(!invoiceDate || !payload.customer_name || payload.description.length<3 || !(payload.subtotal>0)) {
    message.textContent = "Enter invoice date, customer name, service description and a subtotal greater than zero.";
    return;
  }
  if(dueDate && dueDate<invoiceDate) {
    message.textContent = "Due date cannot be earlier than invoice date.";
    return;
  }
  button.disabled = true;
  button.textContent = "CREATING...";
  const {data,error} = await db.from("invoices").insert(payload).select("invoice_number").single();
  button.disabled = false;
  button.textContent = "CREATE INVOICE";
  if(error) {
    message.textContent = "Invoice not saved: " + error.message;
    return;
  }
  document.getElementById("invoiceForm").reset();
  document.getElementById("invoiceVatRate").value = String(yesbossCompanyBillingSettings?.default_vat_rate ?? 5);
  document.getElementById("invoiceVatRate").dataset.userEdited = "";
  const today = new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
  document.getElementById("invoiceDate").value = today;
  updateInvoiceTotals();
  message.textContent = "Invoice created: " + data.invoice_number;
  await loadInvoices();
}
async function updateInvoiceStatus(id,status) {
  if(!isYesbossInvoiceManager()) return;
  const item = yesbossInvoices.find(x=>x.id===id);
  if(!item || !["sent","paid","void"].includes(status)) return;
  if(status==="void" && !confirm("Void invoice "+item.invoice_number+"? The invoice record will be retained.")) return;
  let paymentMethod = null;
  if(status==="paid") {
    paymentMethod = window.prompt("Payment method (cash, card, bank transfer, online):","bank transfer");
    if(paymentMethod===null) return;
    paymentMethod = paymentMethod.trim().slice(0,80) || "Not specified";
  }
  const patch = {status,updated_at:new Date().toISOString()};
  if(status==="paid") { patch.paid_at=new Date().toISOString(); patch.payment_method=paymentMethod; }
  const {error} = await db.from("invoices").update(patch).eq("id",id);
  if(error) { alert("Invoice update failed: "+error.message); return; }
  await loadInvoices();
}
function printYesbossInvoice(id) {
  const x = yesbossInvoices.find(item=>item.id===id);
  if(!x) return;
  const w = window.open("","_blank","width=900,height=720");
  if(!w) { alert("Allow pop-ups to print this invoice."); return; }
  const supplierName = x.supplier_legal_name || "YESBOSS Luxury Transport LLC";
  const supplierMeta = [
    x.supplier_trn ? "TRN: " + escapeText(x.supplier_trn) : "",
    x.supplier_address ? escapeText(x.supplier_address) : "",
    x.supplier_phone ? "Phone: " + escapeText(x.supplier_phone) : "",
    x.supplier_email ? "Email: " + escapeText(x.supplier_email) : ""
  ].filter(Boolean).join("<br>");
  const missingTaxDetails = !x.supplier_trn || !x.supplier_address;
  w.document.write('<!doctype html><html><head><meta charset="utf-8"><title>'+escapeText(x.invoice_number)+'</title><style>body{font:15px Arial,sans-serif;color:#17212b;padding:36px;max-width:850px;margin:auto}h1{letter-spacing:2px;color:#10283b}table{width:100%;border-collapse:collapse;margin-top:28px}td,th{padding:12px;border-bottom:1px solid #ccd4da;text-align:left}.right{text-align:right}.muted{color:#5d6b75}.total{font-size:20px;font-weight:bold}</style></head><body><h1>'+escapeText(supplierName)+'</h1><p>'+supplierMeta+'</p><h2>INVOICE</h2><p><strong>'+escapeText(x.invoice_number)+'</strong><br>Invoice date: '+escapeText(x.invoice_date)+'<br>Due date: '+escapeText(x.due_date||"—")+'</p><hr><h3>Bill To</h3><p>'+escapeText(x.customer_name)+'<br>'+escapeText(x.billing_company||"")+'<br>'+escapeText(x.customer_phone||"")+'</p><table><thead><tr><th>Description</th><th class="right">Amount (AED)</th></tr></thead><tbody><tr><td>'+escapeText(x.description)+'</td><td class="right">'+invoiceMoney(x.subtotal)+'</td></tr></tbody></table><table><tbody><tr><td>Subtotal</td><td class="right">'+invoiceMoney(x.subtotal)+'</td></tr><tr><td>VAT ('+Number(x.vat_rate).toFixed(2)+'%)</td><td class="right">'+invoiceMoney(x.vat_amount)+'</td></tr><tr class="total"><td>Total AED</td><td class="right">'+invoiceMoney(x.total_amount)+'</td></tr></tbody></table><p>Status: '+escapeText(x.status.toUpperCase())+'</p>'+(missingTaxDetails?'<p class="muted">Supplier TRN and registered address are not both configured. Do not use this document as an official UAE tax invoice until the registered supplier details are completed.</p>':'')+'<p class="muted">Thank you for choosing YESBOSS Luxury Transport LLC.</p><script>window.onload=()=>window.print();<\/script></body></html>');
  w.document.close();
}
function exportInvoices() {
  if(!isYesbossInvoiceManager() || !yesbossInvoices.length) { alert("No invoice records are loaded."); return; }
  const rows = yesbossInvoices.map(x=>[x.invoice_number,x.invoice_date,x.due_date,x.customer_name,x.customer_phone,x.billing_company,x.description,x.subtotal,x.vat_rate,x.vat_amount,x.total_amount,x.currency,x.status,x.payment_method,x.payment_reference,x.paid_at]);
  yesbossExportExcel("YESBOSS-Invoice-Register.xlsx","Invoices",["Invoice No","Date","Due Date","Customer","Phone","Company","Description","Subtotal","VAT Rate","VAT Amount","Total","Currency","Status","Payment Method","Payment Ref","Paid At"],rows);
}
let yesbossInvoiceSearchTimer = null;
document.addEventListener("submit",event=>{
  if(event.target?.id==="invoiceForm")saveYesbossInvoice(event);
  if(event.target?.id==="companyBillingForm")saveCompanyBillingSettings(event);
});
document.addEventListener("input",event=>{
  if(event.target?.id==="invoiceSubtotal"||event.target?.id==="invoiceVatRate")updateInvoiceTotals();
  if(event.target?.id==="invoiceVatRate")event.target.dataset.userEdited="1";
  if(event.target?.id==="invoiceSearch"){
    clearTimeout(yesbossInvoiceSearchTimer);
    yesbossInvoiceSearchTimer=setTimeout(()=>loadInvoices(),300);
  }
});
document.addEventListener("change",event=>{
  if(event.target?.id==="invoiceCustomer")applyInvoiceCustomer();
  if(event.target?.id==="invoiceBooking")applyInvoiceBooking();
  if(event.target?.id==="invoiceFilterStatus")loadInvoices();
});
document.addEventListener("DOMContentLoaded",()=>{
  const date=document.getElementById("invoiceDate");
  if(date&&!date.value)date.value=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
  updateInvoiceTotals();
});


async function loadInvoiceAuditHistory(invoiceId) {
  if(!isYesbossInvoiceManager()) return;
  const invoice = yesbossInvoices.find(x=>x.id===invoiceId);
  const panel = document.getElementById("invoiceAuditPanel");
  if(!invoice || !panel) return;
  panel.style.display = "block";
  panel.innerHTML = '<h3>'+escapeText(invoice.invoice_number)+' — Audit History</h3><p class="muted">Loading events...</p>';
  const {data,error} = await db.from("invoice_events")
    .select("id,actor_user_id,event_type,previous_status,new_status,details,created_at")
    .eq("invoice_id",invoiceId).order("created_at",{ascending:false}).limit(100);
  if(error) {
    panel.innerHTML = '<h3>Audit history unavailable</h3><p>'+escapeText(error.message)+'</p>';
    return;
  }
  const actorIds = [...new Set((data||[]).map(x=>x.actor_user_id).filter(Boolean))];
  let actors = [];
  if(actorIds.length) {
    const result = await db.from("profiles").select("id,full_name").in("id",actorIds);
    actors = result.data || [];
  }
  const actorMap = new Map(actors.map(x=>[x.id,x.full_name]));
  panel.innerHTML = '<div class="topline"><h3>'+escapeText(invoice.invoice_number)+' — Audit History</h3><button type="button" class="secondary" onclick="document.getElementById(\'invoiceAuditPanel\').style.display=\'none\'">CLOSE</button></div>' +
    ((data||[]).length ? '<div class="table-wrap"><table><thead><tr><th>Event</th><th>Previous</th><th>New</th><th>By</th><th>Date / Time</th></tr></thead><tbody>' +
    data.map(x=>'<tr><td>'+escapeText(String(x.event_type).replaceAll("_"," ").toUpperCase())+'</td><td>'+escapeText(x.previous_status||"—")+'</td><td>'+escapeText(x.new_status||"—")+'</td><td>'+escapeText(actorMap.get(x.actor_user_id)||"System")+'</td><td>'+escapeText(new Date(x.created_at).toLocaleString())+'</td></tr>').join("") +
    '</tbody></table></div>' : '<p class="muted">No audit events recorded.</p>');
  panel.scrollIntoView({behavior:"smooth",block:"nearest"});
}

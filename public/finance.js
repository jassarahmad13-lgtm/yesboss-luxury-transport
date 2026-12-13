/* YESBOSS extended finance, income, fuel and maintenance ledger. */
async function loadFinanceLedger() {
  if (!isYesbossOffice()) return;
  const start = document.getElementById("ledgerStart")?.value;
  const end = document.getElementById("ledgerEnd")?.value;
  const message = document.getElementById("ledgerMessage");
  if (!start || !end || start > end) { if(message) message.textContent = "Choose a valid date range."; return; }
  const [tx, vehicles, drivers] = await Promise.all([
    db.from("finance_transactions").select("id,transaction_date,transaction_type,category,amount,description,counterparty,payment_method,reference_number").gte("transaction_date",start).lte("transaction_date",end).order("transaction_date",{ascending:false}),
    db.from("vehicles").select("id,make_model,plate_number").order("make_model"),
    db.from("profiles").select("id,full_name,driver_id").eq("role","driver").order("full_name")
  ]);
  if(tx.error){message.textContent="Finance ledger error: "+tx.error.message;return;}
  const rows=tx.data||[];
  const income=rows.filter(x=>x.transaction_type==="income").reduce((n,x)=>n+Number(x.amount),0);
  const outgoing=rows.filter(x=>["bill","driver_payout","other"].includes(x.transaction_type)).reduce((n,x)=>n+Number(x.amount),0);
  const refunds=rows.filter(x=>x.transaction_type==="refund").reduce((n,x)=>n+Number(x.amount),0);
  document.getElementById("ledgerIncome").textContent=income.toFixed(2);
  document.getElementById("ledgerOutgoing").textContent=outgoing.toFixed(2);
  document.getElementById("ledgerNet").textContent=(income-outgoing-refunds).toFixed(2);
  const target=document.getElementById("ledgerRows");
  target.innerHTML=rows.length?rows.map(x=>'<tr><td>'+escapeText(x.transaction_date)+'</td><td>'+escapeText(x.transaction_type.toUpperCase())+'</td><td>'+escapeText(x.category)+'</td><td>'+escapeText(x.description)+'</td><td>'+escapeText(x.counterparty||"—")+'</td><td>'+Number(x.amount).toFixed(2)+'</td><td>'+escapeText(x.payment_method)+'</td></tr>').join(""):'<tr><td colspan="7">No ledger entries for this period.</td></tr>';
  document.getElementById("ledgerExport").onclick=()=>yesbossExportExcel("YESBOSS-Finance-Ledger-"+start+"-to-"+end+".xlsx","Ledger",["Date","Type","Category","Description","Counterparty","Amount AED","Payment"],rows.map(x=>[x.transaction_date,x.transaction_type,x.category,x.description,x.counterparty,x.amount,x.payment_method]));
  if(vehicles.error||drivers.error){message.textContent="Ledger loaded, but vehicle or driver lists could not be loaded.";return;}
  const vehicleOptions=(vehicles.data||[]).map(v=>'<option value="'+escapeText(v.id)+'">'+escapeText(v.make_model+" · "+v.plate_number)+'</option>').join("");
  const driverOptions=(drivers.data||[]).map(d=>'<option value="'+escapeText(d.id)+'">'+escapeText(d.full_name||d.driver_id)+'</option>').join("");
  for(const id of ["fuelVehicle","serviceVehicle"]){const el=document.getElementById(id);if(el)el.innerHTML='<option value="">Select vehicle</option>'+vehicleOptions;}
  const driver=document.getElementById("fuelDriver");if(driver)driver.innerHTML='<option value="">Select driver (optional)</option>'+driverOptions;
  message.textContent=rows.length+" ledger entries loaded. All amounts are AED.";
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
  db.from("fuel_logs").select("fuel_date,amount,quantity_liters,odometer_km,station,vehicles(make_model,plate_number)").order("fuel_date",{ascending:false}).limit(100),
  db.from("maintenance_records").select("service_date,service_type,amount,odometer_km,workshop,next_service_date,vehicles(make_model,plate_number)").order("service_date",{ascending:false}).limit(100)
 ]);
 const fuelRows=document.getElementById("fuelRows"),serviceRows=document.getElementById("maintenanceRows");
 if(fuelRows)fuelRows.innerHTML=fuel.error?'<tr><td colspan="5">'+escapeText(fuel.error.message)+'</td></tr>':(fuel.data||[]).map(x=>'<tr><td>'+escapeText(x.fuel_date)+'</td><td>'+escapeText(x.vehicles?.make_model||"Vehicle")+'</td><td>'+Number(x.quantity_liters||0).toFixed(2)+'</td><td>'+Number(x.amount).toFixed(2)+'</td><td>'+escapeText(x.station||"—")+'</td></tr>').join("")||'<tr><td colspan="5">No fuel logs.</td></tr>';
 if(serviceRows)serviceRows.innerHTML=service.error?'<tr><td colspan="6">'+escapeText(service.error.message)+'</td></tr>':(service.data||[]).map(x=>'<tr><td>'+escapeText(x.service_date)+'</td><td>'+escapeText(x.vehicles?.make_model||"Vehicle")+'</td><td>'+escapeText(x.service_type)+'</td><td>'+Number(x.amount).toFixed(2)+'</td><td>'+escapeText(x.workshop||"—")+'</td><td>'+escapeText(x.next_service_date||"—")+'</td></tr>').join("")||'<tr><td colspan="6">No maintenance records.</td></tr>';
}

async function saveFuelLog(event){
 event.preventDefault();if(!isYesbossOffice()||!currentUser)return;
 const payload={fuel_date:document.getElementById("fuelDate").value,vehicle_id:document.getElementById("fuelVehicle").value,driver_id:document.getElementById("fuelDriver").value||null,quantity_liters:Number(document.getElementById("fuelLiters").value)||null,amount:Number(document.getElementById("fuelAmount").value),odometer_km:Number(document.getElementById("fuelOdometer").value)||null,station:document.getElementById("fuelStation").value.trim()||null,payment_method:document.getElementById("fuelPayment").value,created_by:currentUser.id};
 const msg=document.getElementById("fuelMessage");if(!payload.vehicle_id||!(payload.amount>0)){msg.textContent="Select a vehicle and enter a valid amount.";return;}
 const {error}=await db.from("fuel_logs").insert(payload);if(error){msg.textContent=error.message;return;}
 document.getElementById("fuelForm").reset();document.getElementById("fuelDate").value=new Date().toLocaleDateString("en-CA");msg.textContent="Fuel log saved.";await loadFleetCostLogs();
}

async function saveMaintenanceRecord(event){
 event.preventDefault();if(!isYesbossOffice()||!currentUser)return;
 const payload={service_date:document.getElementById("serviceDate").value,vehicle_id:document.getElementById("serviceVehicle").value,service_type:document.getElementById("serviceType").value.trim(),amount:Number(document.getElementById("serviceAmount").value)||0,odometer_km:Number(document.getElementById("serviceOdometer").value)||null,workshop:document.getElementById("serviceWorkshop").value.trim()||null,next_service_date:document.getElementById("serviceNextDate").value||null,notes:document.getElementById("serviceNotes").value.trim()||null,created_by:currentUser.id};
 const msg=document.getElementById("serviceMessage");if(!payload.vehicle_id||!payload.service_type){msg.textContent="Select a vehicle and enter service type.";return;}
 const {error}=await db.from("maintenance_records").insert(payload);if(error){msg.textContent=error.message;return;}
 document.getElementById("serviceForm").reset();document.getElementById("serviceDate").value=new Date().toLocaleDateString("en-CA");msg.textContent="Maintenance record saved.";await loadFleetCostLogs();
}

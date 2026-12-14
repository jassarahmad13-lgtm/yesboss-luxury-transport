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

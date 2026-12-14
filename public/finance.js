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
function yesbossAmount(value) {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  const n = Number(String(value ?? "").replace(/[,\sAED$]/gi, "").replace(/[()]/g, "-"));
  return Number.isFinite(n) ? Math.abs(n) : 0;
}
function yesbossDate(value, timeValue) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const d = new Date(value.getTime());
    if (timeValue) {
      const tm = String(timeValue).match(/(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?/i);
      if (tm) {
        let h = Number(tm[1]);
        if (tm[4]?.toUpperCase() === "PM" && h < 12) h += 12;
        if (tm[4]?.toUpperCase() === "AM" && h === 12) h = 0;
        d.setUTCHours(h - 4, Number(tm[2]), Number(tm[3] || 0), 0);
      }
    }
    return d.toISOString();
  }
  if (typeof value === "number" && window.XLSX?.SSF) {
    const parsed = window.XLSX.SSF.parse_date_code(value);
    if (parsed) return new Date(Date.UTC(parsed.y, parsed.m - 1, parsed.d, parsed.H || 0, parsed.M || 0, parsed.S || 0) - 4 * 3600000).toISOString();
  }
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  let d = new Date(raw);
  if (Number.isNaN(d.getTime())) {
    const m = raw.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})$/);
    if (m) {
      const year = Number(m[3]) < 100 ? 2000 + Number(m[3]) : Number(m[3]);
      d = new Date(year, Number(m[2]) - 1, Number(m[1]), 12, 0, 0);
    }
  }
  if (Number.isNaN(d.getTime())) return null;
  if (timeValue && !/[T ]\d{1,2}:\d{2}/.test(raw)) {
    const tm = String(timeValue).match(/(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?/i);
    if (tm) {
      let h = Number(tm[1]);
      if (tm[4]?.toUpperCase() === "PM" && h < 12) h += 12;
      if (tm[4]?.toUpperCase() === "AM" && h === 12) h = 0;
      d.setHours(h, Number(tm[2]), Number(tm[3] || 0), 0);
    }
  }
  return d.toISOString();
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
async function yesbossReadStatement(file) {
  if (!file) throw new Error("Choose a statement file first.");
  if (!window.XLSX) throw new Error("Excel/CSV reader is unavailable. Reload with internet.");
  const buffer = await file.arrayBuffer();
  const workbook = window.XLSX.read(buffer, { type: "array", cellDates: true });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  // Some fuel-card and fleet exports have a title block above the actual column headers.
  const matrix = window.XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "", raw: true });
  const headerRow = matrix.findIndex(row => {
    const keys = row.map(yesbossHeaderKey);
    const hasDate = keys.some(k => ["date","transactiondate","transactiondatetime","tripdate","fueldate"].includes(k));
    const hasValue = keys.some(k => ["amount","totalamount","totalamountaed","grossfare","fare","netearnings","tollamount","transactionamount"].includes(k));
    return hasDate && hasValue;
  });
  const rows = window.XLSX.utils.sheet_to_json(sheet, { range: headerRow >= 0 ? headerRow : 0, defval: "", raw: true });
  if (!rows.length) throw new Error("The selected statement has no data rows.");
  return rows;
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
    x=>new Date(x.transaction_at).toLocaleString(),x=>x.plate_number,x=>x.toll_gate,x=>x.direction, x=>Number(x.amount||0).toFixed(2),x=>x.transaction_reference
  ],"No Salik transactions yet.");
  yesbossRenderRows("fuelImportRows",fRows.slice(0,100),[
    x=>new Date(x.transaction_at).toLocaleString(),x=>String(x.provider).replace(/_/g," ").toUpperCase(),x=>x.plate_number,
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
    const rows = await yesbossReadStatement(file), lookups = await yesbossImportLookups();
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
        platform, transaction_date:date.slice(0,10), platform_trip_id:tripId, driver_id:yesbossResolveDriver(row,lookups),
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
    const rows=await yesbossReadStatement(file),lookups=await yesbossImportLookups(),records=[];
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
    const rows=await yesbossReadStatement(file),lookups=await yesbossImportLookups(),records=[];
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
function staffPayrollAmounts(){
  const val=id=>Math.max(0,Number(document.getElementById(id)?.value||0));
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
  const {data,error}=await db.from("staff_payroll").select("staff_id,pay_period,net_payable,amount_paid").eq("pay_period",month+"-01").order("updated_at",{ascending:false});
  if(error){target.innerHTML='<tr><td colspan="5">'+escapeText(error.message)+'</td></tr>';return;}
  const map=new Map(yesbossOfficeStaff.map(s=>[s.id,s]));
  target.innerHTML=(data||[]).length?data.map(x=>'<tr><td>'+escapeText(map.get(x.staff_id)?.full_name||"Staff")+'</td><td>'+escapeText(x.pay_period)+'</td><td>'+Number(x.net_payable).toFixed(2)+'</td><td>'+Number(x.amount_paid).toFixed(2)+'</td><td>'+Math.max(0,Number(x.net_payable)-Number(x.amount_paid)).toFixed(2)+'</td></tr>').join(""):'<tr><td colspan="5">No staff payroll for this month.</td></tr>';
}

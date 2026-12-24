/* YESBOSS Stage 5: vehicle fuel, maintenance and Salik operations. */
(() => {
  "use strict";

  let panel = null;
  let vehicles = [];
  let drivers = [];
  let fuelRows = [];
  let maintenanceRows = [];
  let salikRows = [];
  let dueServiceCount = null;
  let dueServiceCountCapped = false;
  let busy = false;
  let saving = false;

  const allowed = () => typeof currentProfile !== "undefined" &&
    currentProfile?.is_active === true &&
    ["admin", "manager"].includes(String(currentProfile.role || "").toLowerCase());

  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[char]));
  }
  function money(value) {
    return Number(value || 0).toLocaleString("en-AE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function todayDubai() {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dubai", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  }
  function currentMonth() {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dubai", year: "numeric", month: "2-digit" }).format(new Date());
  }
  function nowDubaiLocal() {
    return new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString().slice(0,16);
  }
  function validDate(value) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || "");
    if (!match) return false;
    const date = new Date(Date.UTC(+match[1], +match[2] - 1, +match[3]));
    return date.getUTCFullYear() === +match[1] && date.getUTCMonth() === +match[2] - 1 && date.getUTCDate() === +match[3];
  }
  function validDecimal(value, scale, max, allowZero) {
    const raw = String(value ?? "").trim();
    if (!/^(?:\d+|\d*\.\d+)$/.test(raw)) return false;
    const decimals = (raw.split(".")[1] || "").length;
    const number = Number(raw);
    return Number.isFinite(number) && decimals <= scale && number <= max &&
      (allowZero ? number >= 0 : number > 0);
  }
  function validDateTime(value) {
    const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})$/.exec(value || "");
    return Boolean(match && validDate(match[1]) && Number(match[2]) <= 23 && Number(match[3]) <= 59);
  }
  function countDueServices(rows, today) {
    const latestByVehicle = new Map();
    for (const row of rows || []) {
      if (row?.vehicle_id && !latestByVehicle.has(row.vehicle_id)) {
        latestByVehicle.set(row.vehicle_id, row);
      }
    }
    return [...latestByVehicle.values()].filter(row =>
      row.next_service_date && row.next_service_date <= today
    ).length;
  }

  function vehicleLabel(vehicle) {
    return [vehicle.make_model, vehicle.plate_number].filter(Boolean).join(" · ");
  }

  function ensurePanel() {
    if (!allowed() || document.getElementById("fleetCostOperationsWorkspace")) return;
    const anchor = document.getElementById("payrollManagementWorkspace") ||
      document.getElementById("invoiceManagementWorkspace") ||
      document.getElementById("customerCRMWorkspace") ||
      document.getElementById("financeManagement");
    if (!anchor) return;
    panel = document.createElement("section");
    panel.className = "card";
    panel.id = "fleetCostOperationsWorkspace";
    panel.style.marginTop = "18px";
    panel.innerHTML = `
      <div class="topline"><div><p class="eyebrow">FLEET · COST CONTROL</p><h3>Fuel, Maintenance & Salik Operations</h3><p class="muted">Record vehicle costs and upcoming service dates in one place.</p></div>
        <button type="button" class="secondary" id="fleetOpsRefresh">REFRESH</button></div>
      <div class="form-grid"><div><label for="fleetOpsMonth">Reporting month</label><input id="fleetOpsMonth" type="month"></div></div>
      <div class="stats" id="fleetOpsStats">
        <div class="stat"><span>Manual Fuel (AED)</span><strong>—</strong></div><div class="stat"><span>Maintenance (AED)</span><strong>—</strong></div><div class="stat"><span>Salik (AED)</span><strong>—</strong></div><div class="stat"><span>Service Due</span><strong>—</strong></div>
      </div>
      <p class="message" id="fleetOpsMessage">Loading fleet cost records…</p>
      <div class="form-grid">
        <form id="fuelLogForm" class="card" style="padding:14px">
          <h3>Manual Fuel Log</h3>
          <label for="fuelVehicle">Vehicle *</label><select id="fuelVehicle" required><option value="">Select vehicle</option></select>
          <label for="fuelDriver">Driver</label><select id="fuelDriver"><option value="">Not specified</option></select>
          <label for="fuelDate">Fuel date *</label><input id="fuelDate" type="date" required>
          <div class="form-grid"><div><label for="fuelAmount">Amount (AED) *</label><input id="fuelAmount" type="number" min="0.01" step="0.01" required></div><div><label for="fuelLitres">Litres</label><input id="fuelLitres" type="number" min="0" max="99999999.99" step="0.01"></div></div>
          <div class="form-grid"><div><label for="fuelOdometer">Odometer (km)</label><input id="fuelOdometer" type="number" min="0" max="99999999999.9" step="0.1"></div><div><label for="fuelPayment">Payment method</label><select id="fuelPayment"><option>Card</option><option>Cash</option><option>Fuel Card</option><option>Other</option></select></div></div>
          <label for="fuelStation">Station</label><input id="fuelStation" maxlength="160">
          <label for="fuelNotes">Notes</label><textarea id="fuelNotes" rows="2" maxlength="1000"></textarea>
          <button type="submit" id="fuelSave">SAVE FUEL LOG</button>
        </form>
        <form id="maintenanceLogForm" class="card" style="padding:14px">
          <h3>Maintenance Record</h3>
          <label for="maintenanceVehicle">Vehicle *</label><select id="maintenanceVehicle" required><option value="">Select vehicle</option></select>
          <label for="maintenanceDate">Service date *</label><input id="maintenanceDate" type="date" required>
          <label for="maintenanceType">Service type *</label><select id="maintenanceType"><option>Scheduled Service</option><option>Oil & Filter</option><option>Tyres</option><option>Brakes</option><option>Battery</option><option>Repair</option><option>Inspection</option><option>Other</option></select>
          <div class="form-grid"><div><label for="maintenanceAmount">Amount (AED)</label><input id="maintenanceAmount" type="number" min="0" max="9999999999.99" step="0.01" value="0" required></div><div><label for="maintenanceOdometer">Odometer (km)</label><input id="maintenanceOdometer" type="number" min="0" max="99999999999.9" step="0.1"></div></div>
          <label for="maintenanceWorkshop">Workshop / Supplier</label><input id="maintenanceWorkshop" maxlength="160">
          <div class="form-grid"><div><label for="maintenanceNextDate">Next service date</label><input id="maintenanceNextDate" type="date"></div><div><label for="maintenanceNextOdometer">Next service km</label><input id="maintenanceNextOdometer" type="number" min="0" max="99999999999.9" step="0.1"></div></div>
          <label for="maintenanceNotes">Notes</label><textarea id="maintenanceNotes" rows="2" maxlength="1000"></textarea>
          <button type="submit" id="maintenanceSave">SAVE MAINTENANCE</button>
        </form>
      </div>
      <form id="salikLogForm" class="card" style="padding:14px;margin-top:14px">
        <h3>Manual Salik Transaction</h3>
        <div class="form-grid">
          <div><label for="salikVehicle">Vehicle *</label><select id="salikVehicle" required><option value="">Select vehicle</option></select></div>
          <div><label for="salikDateTime">Transaction date & time *</label><input id="salikDateTime" type="datetime-local" required></div>
          <div><label for="salikAmount">Amount (AED) *</label><input id="salikAmount" type="number" min="0.01" step="0.01" required></div>
          <div><label for="salikReference">Transaction reference</label><input id="salikReference" maxlength="120"></div>
          <div><label for="salikGate">Toll gate</label><input id="salikGate" maxlength="100"></div>
          <div><label for="salikDirection">Direction</label><input id="salikDirection" maxlength="80"></div>
        </div>
        <button type="submit" id="salikSave">SAVE SALIK RECORD</button>
      </form>
      <div class="table-wrap" style="margin-top:14px"><h3>Monthly Fleet Cost Records</h3><table><thead><tr><th>Date</th><th>Type</th><th>Vehicle</th><th>Driver / Supplier</th><th>Details</th><th>Amount (AED)</th></tr></thead><tbody id="fleetOpsRows"><tr><td colspan="6">Loading…</td></tr></tbody></table></div>
      <p class="muted">Records are append-only in this workspace. Corrections should be entered as a new record with an explanatory note; no existing fleet-cost records are deleted here.</p>
    `;
    anchor.insertAdjacentElement("afterend", panel);
    panel.querySelector("#fleetOpsRefresh")?.addEventListener("click", load);
    panel.querySelector("#fleetOpsMonth")?.addEventListener("change", load);
    panel.querySelector("#fuelLogForm")?.addEventListener("submit", saveFuel);
    panel.querySelector("#maintenanceLogForm")?.addEventListener("submit", saveMaintenance);
    panel.querySelector("#salikLogForm")?.addEventListener("submit", saveSalik);
    panel.querySelector("#fleetOpsMonth").value = currentMonth();
    panel.querySelector("#fuelDate").value = todayDubai();
    panel.querySelector("#maintenanceDate").value = todayDubai();
    panel.querySelector("#salikDateTime").value = nowDubaiLocal();
    load();
  }

  function fillSelects() {
    const options = '<option value="">Select vehicle</option>' + vehicles.map(vehicle =>
      '<option value="' + esc(vehicle.id) + '">' + esc(vehicleLabel(vehicle)) + '</option>'
    ).join("");
    ["fuelVehicle","maintenanceVehicle","salikVehicle"].forEach(id => { panel.querySelector("#" + id).innerHTML = options; });
    panel.querySelector("#fuelDriver").innerHTML = '<option value="">Not specified</option>' + drivers.map(driver =>
      '<option value="' + esc(driver.id) + '">' + esc(driver.full_name || "Driver") + '</option>'
    ).join("");
  }

  function monthRange() {
    const month = panel.querySelector("#fleetOpsMonth").value;
    if (!/^\d{4}-\d{2}$/.test(month)) return null;
    const [year, m] = month.split("-").map(Number);
    if (m < 1 || m > 12) return null;
    const startDate = month + "-01";
    const nextMonth = new Date(Date.UTC(year, m, 1)).toISOString().slice(0,10);
    const endDate = new Date(Date.UTC(year, m, 1) - 86400000).toISOString().slice(0,10);
    const startTs = new Date(month + "-01T00:00:00+04:00").toISOString();
    const endTs = new Date(Date.parse(nextMonth + "T00:00:00+04:00") - 1).toISOString();
    return { startDate, endDate, startTs, endTs };
  }

  async function load() {
    if (!allowed() || !panel || busy || !db) return;
    const range = monthRange();
    if (!range) {
      panel.querySelector("#fleetOpsMessage").textContent = "Choose a valid reporting month.";
      return;
    }
    busy = true;
    panel.querySelector("#fleetOpsMessage").textContent = "Loading fleet cost records…";
    try {
      const [vehicleResult, driverResult, fuelResult, maintenanceResult, salikResult, dueResult] = await Promise.all([
        db.from("vehicles").select("id,make_model,plate_number,vehicle_type,status,driver_id").order("plate_number"),
        db.from("profiles").select("id,full_name,role").eq("role","driver").order("full_name"),
        db.from("fuel_logs").select("id,fuel_date,vehicle_id,driver_id,quantity_liters,amount,odometer_km,station,payment_method,notes").gte("fuel_date",range.startDate).lte("fuel_date",range.endDate).order("fuel_date",{ascending:false}).limit(500),
        db.from("maintenance_records").select("id,service_date,vehicle_id,service_type,amount,odometer_km,workshop,next_service_date,next_service_odometer_km,notes").gte("service_date",range.startDate).lte("service_date",range.endDate).order("service_date",{ascending:false}).limit(500),
        db.from("salik_transactions").select("id,transaction_at,transaction_reference,plate_number,vehicle_id,driver_id,toll_gate,direction,amount").gte("transaction_at",range.startTs).lte("transaction_at",range.endTs).order("transaction_at",{ascending:false}).limit(500),
        db.from("maintenance_records").select("id,vehicle_id,service_date,next_service_date,created_at").order("service_date",{ascending:false}).order("created_at",{ascending:false}).limit(1000)
      ]);
      if (vehicleResult.error) throw vehicleResult.error;
      if (driverResult.error) throw driverResult.error;
      if (fuelResult.error) throw fuelResult.error;
      if (maintenanceResult.error) throw maintenanceResult.error;
      if (salikResult.error) throw salikResult.error;
      vehicles = vehicleResult.data || [];
      drivers = driverResult.data || [];
      fuelRows = fuelResult.data || [];
      maintenanceRows = maintenanceResult.data || [];
      salikRows = salikResult.data || [];
      dueServiceCount = dueResult.error ? null : countDueServices(dueResult.data || [], todayDubai());
      dueServiceCountCapped = !dueResult.error && (dueResult.data || []).length === 1000;
      fillSelects();
      render();
      const capped = [fuelRows,maintenanceRows,salikRows].some(rows => rows.length === 500);
      panel.querySelector("#fleetOpsMessage").textContent =
        fuelRows.length + " fuel logs, " + maintenanceRows.length + " maintenance records and " + salikRows.length + " Salik records loaded." +
        (capped ? " A 500-record display cap was reached for at least one ledger." : "") +
        (dueResult.error ? " Service due count is unavailable." : dueServiceCountCapped ? " Service due count is based on the newest 1,000 maintenance records." : "");
    } catch (error) {
      panel.querySelector("#fleetOpsMessage").textContent = "Fleet operations could not load: " + (error?.message || String(error));
    } finally {
      busy = false;
    }
  }

  function render() {
    const fuel = fuelRows.reduce((sum,row) => sum + Number(row.amount || 0),0);
    const maintenance = maintenanceRows.reduce((sum,row) => sum + Number(row.amount || 0),0);
    const salik = salikRows.reduce((sum,row) => sum + Number(row.amount || 0),0);
    panel.querySelector("#fleetOpsStats").innerHTML = [
      ["Manual Fuel (AED)",money(fuel)],["Maintenance (AED)",money(maintenance)],["Salik (AED)",money(salik)],["Service Due",dueServiceCount === null ? "Unavailable" : dueServiceCount]
    ].map(([label,value]) => '<div class="stat"><span>' + esc(label) + '</span><strong>' + esc(value) + '</strong></div>').join("");
    const vehicle = id => vehicles.find(row => row.id === id);
    const driver = id => drivers.find(row => row.id === id);
    const records = [
      ...fuelRows.map(row => ({date:row.fuel_date,type:"Fuel",vehicle:vehicle(row.vehicle_id),person:driver(row.driver_id)?.full_name || row.station,details:(row.quantity_liters ? row.quantity_liters + " L · " : "") + (row.payment_method || ""),amount:row.amount})),
      ...maintenanceRows.map(row => ({date:row.service_date,type:"Maintenance",vehicle:vehicle(row.vehicle_id),person:row.workshop,details:row.service_type + (row.next_service_date ? " · Next: " + row.next_service_date : ""),amount:row.amount})),
      ...salikRows.map(row => ({date:String(row.transaction_at || "").slice(0,16).replace("T"," "),type:"Salik",vehicle:vehicle(row.vehicle_id),person:driver(row.driver_id)?.full_name,details:[row.toll_gate,row.direction,row.transaction_reference].filter(Boolean).join(" · "),amount:row.amount}))
    ].sort((a,b) => String(b.date).localeCompare(String(a.date)));
    panel.querySelector("#fleetOpsRows").innerHTML = records.length ? records.map(row =>
      '<tr><td>' + esc(row.date) + '</td><td>' + esc(row.type) + '</td><td>' + esc(row.vehicle ? vehicleLabel(row.vehicle) : "—") +
      '</td><td>' + esc(row.person || "—") + '</td><td>' + esc(row.details || "—") + '</td><td>' + money(row.amount) + '</td></tr>'
    ).join("") : '<tr><td colspan="6">No fleet cost records for this month.</td></tr>';
  }

  async function saveFuel(event) {
    event.preventDefault();
    if (!allowed() || !currentUser) return;
    const vehicleId = panel.querySelector("#fuelVehicle").value;
    const fuelDate = panel.querySelector("#fuelDate").value;
    const amountRaw = panel.querySelector("#fuelAmount").value;
    const amount = Number(amountRaw);
    const litresRaw = panel.querySelector("#fuelLitres").value;
    const odometerRaw = panel.querySelector("#fuelOdometer").value;
    if (!vehicleId || !validDate(fuelDate) || !validDecimal(amountRaw,2,9999999999.99,false) ||
        (litresRaw && !validDecimal(litresRaw,2,99999999.99,false)) ||
        (odometerRaw && !validDecimal(odometerRaw,1,99999999999.9,true))) {
      panel.querySelector("#fleetOpsMessage").textContent = "Enter a vehicle, valid date, positive amount and valid optional litres/odometer.";
      return;
    }
    const payload = {
      vehicle_id:vehicleId, driver_id:panel.querySelector("#fuelDriver").value || null,
      fuel_date:fuelDate, amount,
      quantity_liters:litresRaw ? Number(litresRaw) : null,
      odometer_km:odometerRaw ? Number(odometerRaw) : null,
      station:panel.querySelector("#fuelStation").value.trim() || null,
      payment_method:panel.querySelector("#fuelPayment").value,
      notes:panel.querySelector("#fuelNotes").value.trim() || null,
      created_by:currentUser.id
    };
    const saved = await insertRecord("fuel_logs",payload,"Fuel log saved.");
    if (saved) {
      panel.querySelector("#fuelLogForm").reset();
      panel.querySelector("#fuelDate").value = todayDubai();
    }
  }

  async function saveMaintenance(event) {
    event.preventDefault();
    if (!allowed() || !currentUser) return;
    const vehicleId = panel.querySelector("#maintenanceVehicle").value;
    const serviceDate = panel.querySelector("#maintenanceDate").value;
    const amountRaw = panel.querySelector("#maintenanceAmount").value;
    const amount = Number(amountRaw);
    const nextDate = panel.querySelector("#maintenanceNextDate").value || null;
    const odometerRaw = panel.querySelector("#maintenanceOdometer").value;
    const nextOdoRaw = panel.querySelector("#maintenanceNextOdometer").value;
    if (!vehicleId || !validDate(serviceDate) || !validDecimal(amountRaw,2,9999999999.99,true) ||
        (nextDate && (!validDate(nextDate) || nextDate < serviceDate)) ||
        (odometerRaw && !validDecimal(odometerRaw,1,99999999999.9,true)) ||
        (nextOdoRaw && !validDecimal(nextOdoRaw,1,99999999999.9,true))) {
      panel.querySelector("#fleetOpsMessage").textContent = "Enter a vehicle, valid service date and non-negative costs/odometer values. Next service cannot be earlier than this service.";
      return;
    }
    const payload = {
      vehicle_id:vehicleId, service_date:serviceDate,
      service_type:panel.querySelector("#maintenanceType").value,
      amount, odometer_km:odometerRaw ? Number(odometerRaw) : null,
      workshop:panel.querySelector("#maintenanceWorkshop").value.trim() || null,
      next_service_date:nextDate,
      next_service_odometer_km:nextOdoRaw ? Number(nextOdoRaw) : null,
      notes:panel.querySelector("#maintenanceNotes").value.trim() || null,
      created_by:currentUser.id
    };
    const saved = await insertRecord("maintenance_records",payload,"Maintenance record saved.");
    if (saved) {
      panel.querySelector("#maintenanceLogForm").reset();
      panel.querySelector("#maintenanceDate").value = todayDubai();
    }
  }

  async function saveSalik(event) {
    event.preventDefault();
    if (!allowed() || !currentUser) return;
    const vehicle = vehicles.find(row => row.id === panel.querySelector("#salikVehicle").value);
    const localDateTime = panel.querySelector("#salikDateTime").value;
    const amountRaw = panel.querySelector("#salikAmount").value;
    const amount = Number(amountRaw);
    if (!vehicle || !validDateTime(localDateTime) || !validDecimal(amountRaw,2,9999999999.99,false)) {
      panel.querySelector("#fleetOpsMessage").textContent = "Select a vehicle, transaction date/time and positive Salik amount.";
      return;
    }
    const date = new Date(localDateTime + "+04:00");
    if (!Number.isFinite(date.getTime())) {
      panel.querySelector("#fleetOpsMessage").textContent = "Enter a valid Salik transaction date and time.";
      return;
    }
    const payload = {
      transaction_at:date.toISOString(),
      transaction_reference:panel.querySelector("#salikReference").value.trim() || null,
      plate_number:vehicle.plate_number, vehicle_id:vehicle.id,
      driver_id:vehicle.driver_id || null, toll_gate:panel.querySelector("#salikGate").value.trim() || null,
      direction:panel.querySelector("#salikDirection").value.trim() || null,
      amount, source_file:null, source_row:{}, imported_by:currentUser.id
    };
    const saved = await insertRecord("salik_transactions",payload,"Salik record saved.");
    if (saved) {
      panel.querySelector("#salikLogForm").reset();
      panel.querySelector("#salikDateTime").value = nowDubaiLocal();
    }
  }

  async function insertRecord(table,payload,successMessage) {
    const message = panel.querySelector("#fleetOpsMessage");
    if (saving) {
      if (message) message.textContent = "A fleet cost record is already being saved. Please wait.";
      return false;
    }

    saving = true;
    const submitButtons = [...panel.querySelectorAll('form button[type="submit"]')];
    submitButtons.forEach(button => { button.disabled = true; });

    try {
      const {data,error} = await db.from(table).insert(payload).select("id").maybeSingle();
      if (error || !data?.id) {
        if (message) message.textContent = "Could not save " + table + ": " + (error?.message || "Database did not confirm the new record.");
        return false;
      }

      await load();
      if (message) message.textContent = successMessage;
      return true;
    } catch (error) {
      if (message) message.textContent = "Could not save " + table + ": " + (error?.message || String(error));
      return false;
    } finally {
      saving = false;
      submitButtons.forEach(button => { button.disabled = false; });
    }
  }

  function checkDashboard() {
    if (allowed()) ensurePanel();
  }
  document.addEventListener("DOMContentLoaded", () => {
    const observer = new MutationObserver(checkDashboard);
    observer.observe(document.body,{childList:true,subtree:true});
    checkDashboard();
  });
})();

/* YESBOSS Stage 5: Admin/Manager payroll workspace. */
(() => {
  "use strict";

  let panel = null;
  let drivers = [];
  let staff = [];
  let driverRows = [];
  let staffRows = [];
  let activeEdit = null;
  let busy = false;

  const role = () => String(currentProfile?.role || "").toLowerCase();
  const allowed = () => typeof currentProfile !== "undefined" &&
    currentProfile?.is_active === true && ["admin", "manager"].includes(role());
  const isAdmin = () => allowed() && role() === "admin";

  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[char]));
  }
  function money(value) {
    return Number(value || 0).toLocaleString("en-AE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function currentMonth() {
    const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dubai", year: "numeric", month: "2-digit" }).format(new Date());
    return parts;
  }
  function monthStart() {
    return panel?.querySelector("#payrollMonth")?.value + "-01";
  }
  function amount(id) {
    const value = Number(panel?.querySelector("#" + id)?.value || 0);
    return Number.isFinite(value) ? value : NaN;
  }
  function netPayable(kind) {
    const basic = amount(kind + "Basic");
    const bonus = amount(kind + "Bonus");
    const deductions = amount(kind + "Deductions");
    const advances = amount(kind + "Advances");
    const commission = kind === "driver" ? amount("driverCommission") : 0;
    const values = [basic, bonus, deductions, advances, commission];
    if (values.some(value => !Number.isFinite(value) || value < 0)) return null;
    return Math.round((basic + bonus + commission - deductions - advances) * 100) / 100;
  }

  function ensurePanel() {
    if (!allowed() || document.getElementById("payrollManagementWorkspace")) return;
    const anchor = document.getElementById("invoiceManagementWorkspace") ||
      document.getElementById("customerCRMWorkspace") ||
      document.getElementById("financeManagement");
    if (!anchor) return;
    panel = document.createElement("section");
    panel.className = "card";
    panel.id = "payrollManagementWorkspace";
    panel.style.marginTop = "18px";
    panel.innerHTML = `
      <div class="topline"><div><p class="eyebrow">FINANCE · HUMAN RESOURCES</p><h3>Payroll & Salary Management</h3><p class="muted">Monthly driver and staff salary sheets. Payment amounts are capped at net payable.</p></div>
        <button type="button" class="secondary" id="payrollRefresh">REFRESH</button></div>
      <div class="form-grid"><div><label for="payrollMonth">Pay period</label><input id="payrollMonth" type="month" required></div></div>
      <p class="message" id="payrollMessage">Select a month to load salary records.</p>
      <div id="driverPayrollSection" style="display:none">
        <h3>Driver Salary Sheet <small>(Admin only)</small></h3>
        <form id="driverPayrollForm" class="card" style="padding:14px;margin:12px 0">
          <input id="driverPayrollId" type="hidden">
          <div class="form-grid">
            <div><label for="driverPayrollPerson">Driver *</label><select id="driverPayrollPerson" required><option value="">Select driver</option></select></div>
            <div><label for="driverBasic">Basic salary (AED)</label><input id="driverBasic" type="number" min="0" step="0.01" required></div>
            <div><label for="driverCommission">Trip commission (AED)</label><input id="driverCommission" type="number" min="0" step="0.01" value="0" required></div>
            <div><label for="driverBonus">Bonus (AED)</label><input id="driverBonus" type="number" min="0" step="0.01" value="0" required></div>
            <div><label for="driverDeductions">Deductions (AED)</label><input id="driverDeductions" type="number" min="0" step="0.01" value="0" required></div>
            <div><label for="driverAdvances">Advances (AED)</label><input id="driverAdvances" type="number" min="0" step="0.01" value="0" required></div>
            <div><label for="driverPaid">Amount paid (AED)</label><input id="driverPaid" type="number" min="0" step="0.01" value="0" required></div>
            <div><label for="driverNet">Net payable (AED)</label><input id="driverNet" readonly></div>
          </div>
          <label for="driverPayrollNotes">Notes</label><textarea id="driverPayrollNotes" rows="2" maxlength="1000"></textarea>
          <div class="topline"><button type="submit" id="driverPayrollSave">SAVE DRIVER PAYROLL</button><button type="button" class="secondary" id="driverPayrollClear">CLEAR</button></div>
        </form>
        <div class="table-wrap"><table><thead><tr><th>Driver</th><th>Basic</th><th>Commission</th><th>Bonus</th><th>Deductions</th><th>Advances</th><th>Net</th><th>Paid</th><th>Due</th><th>Action</th></tr></thead><tbody id="driverPayrollRows"><tr><td colspan="10">Loading…</td></tr></tbody></table></div>
      </div>
      <div id="staffPayrollSection">
        <h3>Staff Salary Sheet</h3>
        <form id="staffPayrollForm" class="card" style="padding:14px;margin:12px 0">
          <input id="staffPayrollId" type="hidden">
          <div class="form-grid">
            <div><label for="staffPayrollPerson">Staff member *</label><select id="staffPayrollPerson" required><option value="">Select staff</option></select></div>
            <div><label for="staffBasic">Basic salary (AED)</label><input id="staffBasic" type="number" min="0" step="0.01" required></div>
            <div><label for="staffBonus">Bonus (AED)</label><input id="staffBonus" type="number" min="0" step="0.01" value="0" required></div>
            <div><label for="staffDeductions">Deductions (AED)</label><input id="staffDeductions" type="number" min="0" step="0.01" value="0" required></div>
            <div><label for="staffAdvances">Advances (AED)</label><input id="staffAdvances" type="number" min="0" step="0.01" value="0" required></div>
            <div><label for="staffPaid">Amount paid (AED)</label><input id="staffPaid" type="number" min="0" step="0.01" value="0" required></div>
            <div><label for="staffNet">Net payable (AED)</label><input id="staffNet" readonly></div>
          </div>
          <label for="staffPayrollNotes">Notes</label><textarea id="staffPayrollNotes" rows="2" maxlength="1000"></textarea>
          <div class="topline"><button type="submit" id="staffPayrollSave">SAVE STAFF PAYROLL</button><button type="button" class="secondary" id="staffPayrollClear">CLEAR</button></div>
        </form>
        <div class="table-wrap"><table><thead><tr><th>Staff</th><th>Basic</th><th>Bonus</th><th>Deductions</th><th>Advances</th><th>Net</th><th>Paid</th><th>Due</th><th>Action</th></tr></thead><tbody id="staffPayrollRows"><tr><td colspan="9">Loading…</td></tr></tbody></table></div>
      </div>
      <div class="topline"><button type="button" class="secondary" id="payrollExport">EXPORT MONTHLY PAYROLL CSV</button></div>
    `;
    anchor.insertAdjacentElement("afterend", panel);
    panel.querySelector("#payrollRefresh")?.addEventListener("click", load);
    panel.querySelector("#payrollMonth")?.addEventListener("change", load);
    panel.querySelector("#driverPayrollForm")?.addEventListener("submit", event => save(event, "driver"));
    panel.querySelector("#staffPayrollForm")?.addEventListener("submit", event => save(event, "staff"));
    panel.querySelector("#driverPayrollClear")?.addEventListener("click", () => resetForm("driver"));
    panel.querySelector("#staffPayrollClear")?.addEventListener("click", () => resetForm("staff"));
    panel.querySelector("#driverPayrollRows")?.addEventListener("click", event => onEdit(event, "driver"));
    panel.querySelector("#staffPayrollRows")?.addEventListener("click", event => onEdit(event, "staff"));
    panel.querySelector("#payrollExport")?.addEventListener("click", exportCSV);
    ["driverBasic","driverCommission","driverBonus","driverDeductions","driverAdvances","staffBasic","staffBonus","staffDeductions","staffAdvances"].forEach(id => {
      panel.querySelector("#" + id)?.addEventListener("input", () => updateNet(id.startsWith("driver") ? "driver" : "staff"));
    });
    panel.querySelector("#driverPaid")?.addEventListener("input", () => validatePaid("driver"));
    panel.querySelector("#staffPaid")?.addEventListener("input", () => validatePaid("staff"));
    panel.querySelector("#payrollMonth").value = currentMonth();
    if (!isAdmin()) panel.querySelector("#driverPayrollSection").style.display = "none";
    else panel.querySelector("#driverPayrollSection").style.display = "";
    load();
  }

  function updateNet(kind) {
    const net = netPayable(kind);
    const node = panel?.querySelector("#" + kind + "Net");
    if (node) node.value = net === null ? "" : net.toFixed(2);
    validatePaid(kind);
  }
  function validatePaid(kind) {
    const net = netPayable(kind);
    const paid = amount(kind + "Paid");
    const button = panel?.querySelector("#" + kind + "PayrollSave");
    const valid = net !== null && net >= 0 && Number.isFinite(paid) && paid >= 0 && paid <= net;
    if (button) button.disabled = !valid;
    const message = panel?.querySelector("#payrollMessage");
    if (!valid && message) message.textContent = "Amount paid cannot exceed net payable; all salary values must be non-negative.";
    return valid;
  }

  function resetForm(kind) {
    if (!panel) return;
    panel.querySelector("#" + kind + "PayrollForm")?.reset();
    panel.querySelector("#" + kind + "PayrollId").value = "";
    if (kind === "driver") {
      panel.querySelector("#driverCommission").value = "0";
      panel.querySelector("#driverBonus").value = "0";
      panel.querySelector("#driverDeductions").value = "0";
      panel.querySelector("#driverAdvances").value = "0";
      panel.querySelector("#driverPaid").value = "0";
    } else {
      panel.querySelector("#staffBonus").value = "0";
      panel.querySelector("#staffDeductions").value = "0";
      panel.querySelector("#staffAdvances").value = "0";
      panel.querySelector("#staffPaid").value = "0";
    }
    panel.querySelector("#" + kind + "PayrollSave").textContent = kind === "driver" ? "SAVE DRIVER PAYROLL" : "SAVE STAFF PAYROLL";
    updateNet(kind);
  }

  async function load() {
    if (!allowed() || !panel || busy || !db) return;
    const period = monthStart();
    if (!/^\d{4}-\d{2}-01$/.test(period || "")) {
      panel.querySelector("#payrollMessage").textContent = "Choose a valid payroll month.";
      return;
    }
    busy = true;
    panel.querySelector("#payrollMessage").textContent = "Loading monthly payroll…";
    try {
      const tasks = [
        db.from("profiles").select("id,full_name,driver_id,role").eq("role", "driver").order("full_name"),
        db.from("profiles").select("id,full_name,driver_id,role").eq("role", "staff").order("full_name"),
        db.from("staff_payroll").select("id,staff_id,pay_period,basic_salary,bonus,deductions,advances,net_payable,amount_paid,notes,created_by").eq("pay_period", period).order("staff_id")
      ];
      if (isAdmin()) tasks.push(
        db.from("driver_payroll").select("id,driver_id,pay_period,basic_salary,trip_commission,bonus,deductions,advances,net_payable,amount_paid,notes,created_by").eq("pay_period", period).order("driver_id")
      );
      const results = await Promise.all(tasks);
      const [driverProfiles, staffProfiles, staffResult] = results;
      if (driverProfiles.error) throw driverProfiles.error;
      if (staffProfiles.error) throw staffProfiles.error;
      if (staffResult.error) throw staffResult.error;
      drivers = driverProfiles.data || [];
      staff = staffProfiles.data || [];
      staffRows = staffResult.data || [];
      driverRows = isAdmin() ? (results[3]?.data || []) : [];
      if (isAdmin() && results[3]?.error) throw results[3].error;
      fillPeople();
      render();
      panel.querySelector("#payrollMessage").textContent = "Payroll loaded for " + period + ". Driver payroll is Admin-only; staff payroll is Admin/Manager.";
      resetForm("staff");
      if (isAdmin()) resetForm("driver");
    } catch (error) {
      panel.querySelector("#payrollMessage").textContent = "Payroll could not be loaded: " + (error?.message || String(error));
    } finally {
      busy = false;
    }
  }

  function fillPeople() {
    const driverSelect = panel.querySelector("#driverPayrollPerson");
    const staffSelect = panel.querySelector("#staffPayrollPerson");
    if (driverSelect) driverSelect.innerHTML = '<option value="">Select driver</option>' + drivers.map(row =>
      '<option value="' + esc(row.id) + '">' + esc(row.full_name || row.driver_id || "Driver") + '</option>'
    ).join("");
    if (staffSelect) staffSelect.innerHTML = '<option value="">Select staff</option>' + staff.map(row =>
      '<option value="' + esc(row.id) + '">' + esc(row.full_name || "Staff") + '</option>'
    ).join("");
  }

  function render() {
    const driverTarget = panel.querySelector("#driverPayrollRows");
    if (driverTarget && isAdmin()) driverTarget.innerHTML = driverRows.length ? driverRows.map(row => {
      const person = drivers.find(item => item.id === row.driver_id);
      const due = Math.max(0, Number(row.net_payable || 0) - Number(row.amount_paid || 0));
      const canEdit = row.created_by === currentUser?.id;
      return '<tr><td>' + esc(person?.full_name || "Unknown driver") + '</td><td>' + money(row.basic_salary) + '</td><td>' + money(row.trip_commission) + '</td><td>' + money(row.bonus) + '</td><td>' + money(row.deductions) + '</td><td>' + money(row.advances) + '</td><td>' + money(row.net_payable) + '</td><td>' + money(row.amount_paid) + '</td><td>' + money(due) + '</td><td>' + (canEdit ? '<button type="button" class="secondary" data-payroll-edit="' + esc(row.id) + '">EDIT</button>' : '<small>Creator-only edit</small>') + '</td></tr>';
    }).join("") : '<tr><td colspan="10">No driver payroll records for this month.</td></tr>';
    const staffTarget = panel.querySelector("#staffPayrollRows");
    if (staffTarget) staffTarget.innerHTML = staffRows.length ? staffRows.map(row => {
      const person = staff.find(item => item.id === row.staff_id);
      const due = Math.max(0, Number(row.net_payable || 0) - Number(row.amount_paid || 0));
      return '<tr><td>' + esc(person?.full_name || "Unknown staff") + '</td><td>' + money(row.basic_salary) + '</td><td>' + money(row.bonus) + '</td><td>' + money(row.deductions) + '</td><td>' + money(row.advances) + '</td><td>' + money(row.net_payable) + '</td><td>' + money(row.amount_paid) + '</td><td>' + money(due) + '</td><td><button type="button" class="secondary" data-payroll-edit="' + esc(row.id) + '">EDIT</button></td></tr>';
    }).join("") : '<tr><td colspan="9">No staff payroll records for this month.</td></tr>';
  }

  function onEdit(event, kind) {
    const button = event.target.closest("[data-payroll-edit]");
    if (!button) return;
    const rows = kind === "driver" ? driverRows : staffRows;
    const row = rows.find(item => item.id === button.dataset.payrollEdit);
    if (!row) return;
    if (kind === "driver" && row.created_by !== currentUser?.id) {
      panel.querySelector("#payrollMessage").textContent = "This driver payroll record can only be edited by the Admin who created it, as required by its database policy.";
      return;
    }
    activeEdit = { kind, id: row.id };
    const values = kind === "driver" ? {
      driverPayrollId: row.id, driverPayrollPerson: row.driver_id, driverBasic: row.basic_salary,
      driverCommission: row.trip_commission, driverBonus: row.bonus, driverDeductions: row.deductions,
      driverAdvances: row.advances, driverPaid: row.amount_paid, driverPayrollNotes: row.notes || ""
    } : {
      staffPayrollId: row.id, staffPayrollPerson: row.staff_id, staffBasic: row.basic_salary,
      staffBonus: row.bonus, staffDeductions: row.deductions, staffAdvances: row.advances,
      staffPaid: row.amount_paid, staffPayrollNotes: row.notes || ""
    };
    Object.entries(values).forEach(([id, value]) => { panel.querySelector("#" + id).value = value ?? ""; });
    updateNet(kind);
    panel.querySelector("#" + kind + "PayrollSave").textContent = "UPDATE " + kind.toUpperCase() + " PAYROLL";
    panel.querySelector("#" + kind + "PayrollForm").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function save(event, kind) {
    event.preventDefault();
    if (!allowed() || (kind === "driver" && !isAdmin()) || !currentUser) return;
    const personId = panel.querySelector("#" + kind + "PayrollPerson").value;
    const net = netPayable(kind);
    const paid = amount(kind + "Paid");
    if (!personId || net === null || net < 0 || !Number.isFinite(paid) || paid < 0 || paid > net) {
      panel.querySelector("#payrollMessage").textContent = "Select a person and enter valid non-negative salary amounts. Paid cannot exceed net payable.";
      return;
    }
    const period = monthStart();
    const payload = kind === "driver" ? {
      driver_id: personId, pay_period: period,
      basic_salary: amount("driverBasic"), trip_commission: amount("driverCommission"),
      bonus: amount("driverBonus"), deductions: amount("driverDeductions"),
      advances: amount("driverAdvances"), net_payable: net, amount_paid: paid,
      notes: panel.querySelector("#driverPayrollNotes").value.trim() || null
    } : {
      staff_id: personId, pay_period: period,
      basic_salary: amount("staffBasic"), bonus: amount("staffBonus"),
      deductions: amount("staffDeductions"), advances: amount("staffAdvances"),
      net_payable: net, amount_paid: paid,
      notes: panel.querySelector("#staffPayrollNotes").value.trim() || null
    };
    const sourceRows = kind === "driver" ? driverRows : staffRows;
    const existing = sourceRows.find(row => row.id === (kind === "driver" ? panel.querySelector("#driverPayrollId").value : panel.querySelector("#staffPayrollId").value)) ||
      sourceRows.find(row => (kind === "driver" ? row.driver_id : row.staff_id) === personId);
    if (kind === "driver" && existing && existing.created_by !== currentUser.id) {
      panel.querySelector("#payrollMessage").textContent = "This driver payroll record was created by another Admin and cannot be changed under the current database policy.";
      return;
    }
    payload.created_by = existing?.created_by || currentUser.id;
    const button = panel.querySelector("#" + kind + "PayrollSave");
    button.disabled = true;
    button.textContent = "SAVING…";
    try {
      const conflict = kind === "driver" ? "driver_id,pay_period" : "staff_id,pay_period";
      const { data, error } = await db.from(kind === "driver" ? "driver_payroll" : "staff_payroll")
        .upsert(payload, { onConflict: conflict }).select("id").maybeSingle();
      if (error) throw error;
      if (!data?.id) throw new Error("The payroll row was not confirmed.");
      panel.querySelector("#payrollMessage").textContent = (existing ? "Payroll updated for " : "Payroll saved for ") + period + ".";
      resetForm(kind);
      await load();
    } catch (error) {
      panel.querySelector("#payrollMessage").textContent = "Could not save payroll: " + (error?.message || String(error));
    } finally {
      button.disabled = false;
      button.textContent = kind === "driver" ? "SAVE DRIVER PAYROLL" : "SAVE STAFF PAYROLL";
    }
  }

  function exportCSV() {
    if (!allowed()) return;
    const rows = [];
    if (isAdmin()) driverRows.forEach(row => {
      const person = drivers.find(item => item.id === row.driver_id);
      rows.push(["Driver", person?.full_name || "", row.pay_period, row.basic_salary, row.trip_commission, row.bonus, row.deductions, row.advances, row.net_payable, row.amount_paid, Math.max(0, Number(row.net_payable) - Number(row.amount_paid))]);
    });
    staffRows.forEach(row => {
      const person = staff.find(item => item.id === row.staff_id);
      rows.push(["Staff", person?.full_name || "", row.pay_period, row.basic_salary, 0, row.bonus, row.deductions, row.advances, row.net_payable, row.amount_paid, Math.max(0, Number(row.net_payable) - Number(row.amount_paid))]);
    });
    const csv = [["Role","Name","Pay Period","Basic","Commission","Bonus","Deductions","Advances","Net Payable","Paid","Outstanding"], ...rows]
      .map(row => row.map(value => {
        let text = String(value ?? "");
        if (/^[\s\u0000-\u001f]*[=+@-]/.test(text)) text = "'" + text;
        return '"' + text.replace(/"/g, '""') + '"';
      }).join(",")).join("\r\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a"); link.href = url;
    link.download = "YESBOSS-Payroll-" + (panel.querySelector("#payrollMonth").value || "month") + ".csv";
    document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
  }

  function checkDashboard() {
    if (allowed()) ensurePanel();
  }
  document.addEventListener("DOMContentLoaded", () => {
    const observer = new MutationObserver(checkDashboard);
    observer.observe(document.body, { childList: true, subtree: true });
    checkDashboard();
  });
})();

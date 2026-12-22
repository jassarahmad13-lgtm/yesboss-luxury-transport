/* YESBOSS Company Audit Trail — admin-only read view of database audit events. */
(() => {
  "use strict";
  const PAGE_SIZE = 50;
  let offset = 0;
  let rows = [];
  let busy = false;

  const esc = (value) => typeof escapeText === "function"
    ? escapeText(String(value ?? ""))
    : String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

  function isAdmin() {
    return !!(typeof currentProfile !== "undefined" && currentProfile && currentProfile.role === "admin" && currentProfile.is_active !== false);
  }

  function install() {
    const overview = document.getElementById("officeOverview");
    if (!overview || document.getElementById("yesbossAuditTrail")) return false;
    const card = document.createElement("section");
    card.className = "card";
    card.id = "yesbossAuditTrail";
    card.style.display = "none";
    card.innerHTML = `
      <div class="topline"><div><p class="eyebrow">SECURITY & ACCOUNTABILITY</p><h2>Company Audit Trail</h2><p class="muted">Review who changed company records, when the change happened, and the before/after values.</p></div><button type="button" class="secondary" id="ybAuditRefresh">↻ REFRESH</button></div>
      <div class="stats">
        <div class="stat"><span>Events on this page</span><strong id="ybAuditCount">—</strong></div>
        <div class="stat"><span>Current page</span><strong id="ybAuditPage">1</strong></div>
        <div class="stat"><span>Access</span><strong>ADMIN</strong></div>
      </div>
      <div class="dispatch-filter-row">
        <label class="yb-audit-filter">From <input id="ybAuditFrom" type="date"></label>
        <label class="yb-audit-filter">To <input id="ybAuditTo" type="date"></label>
        <label class="yb-audit-filter">Module <select id="ybAuditTable"><option value="">All modules</option></select></label>
        <label class="yb-audit-filter">Action <select id="ybAuditAction"><option value="">All actions</option><option>INSERT</option><option>UPDATE</option><option>DELETE</option></select></label>
        <button type="button" id="ybAuditApply">APPLY FILTERS</button>
      </div>
      <div class="table-wrap"><table><thead><tr><th>Date / Time</th><th>Module</th><th>Action</th><th>Record</th><th>Actor</th><th>Details</th></tr></thead><tbody id="ybAuditRows"><tr><td colspan="6">Load audit events to begin.</td></tr></tbody></table></div>
      <div class="quick-nav"><button type="button" class="secondary" id="ybAuditBack">BACK TO DASHBOARD</button><button type="button" class="secondary" id="ybAuditPrev">← PREVIOUS</button><button type="button" class="secondary" id="ybAuditNext">NEXT →</button></div>
      <p class="message" id="ybAuditMessage">Audit records are visible to active administrators only.</p>
    `;
    overview.insertAdjacentElement("afterend", card);

    const actions = document.querySelector(".dashboard-actions");
    if (isAdmin() && actions && !document.getElementById("ybAuditOpen")) {
      const button = document.createElement("button");
      button.type = "button";
      button.id = "ybAuditOpen";
      button.className = "secondary";
      button.textContent = "▤ COMPANY AUDIT TRAIL";
      button.addEventListener("click", open);
      actions.appendChild(button);
    }
    document.getElementById("ybAuditRefresh").addEventListener("click", load);
    document.getElementById("ybAuditApply").addEventListener("click", () => { offset = 0; load(); });
    document.getElementById("ybAuditPrev").addEventListener("click", () => { offset = Math.max(0, offset - PAGE_SIZE); load(); });
    document.getElementById("ybAuditNext").addEventListener("click", () => { if (rows.length === PAGE_SIZE) { offset += PAGE_SIZE; load(); } });
    document.getElementById("ybAuditBack").addEventListener("click", () => {
      card.style.display = "none";
      if (typeof showOfficeSection === "function") showOfficeSection("officeOverview");
    });
    document.getElementById("ybAuditTable").innerHTML += [
      "booking_events","bookings","customer_booking_requests","customers","driver_attendance","driver_leave_requests",
      "driver_payroll","driver_shifts","driver_device_access","expenses","finance_transactions","fuel_logs","fuel_transactions",
      "invoices","maintenance_records","office_access_requests","platform_trip_transactions","profiles","salik_transactions",
      "staff_attendance","staff_payroll","vehicles","whatsapp_inbox"
    ].map(name => '<option value="' + name + '">' + name.replace(/_/g," ") + '</option>').join("");
    return true;
  }

  function open() {
    if (!isAdmin()) {
      alert("The Company Audit Trail is restricted to active administrators.");
      return;
    }
    ["officeOverview","accessRequestsCard","addDriverAccountCard","businessReports","customerRequestsCard","financeManagement","financeLedgerCard","vehicleManagement","driverManagement","globalSearchCard","liveLocationMonitor","driverDeviceManagement","bulkBookingImport","bookingFormCard","dailySchedule","recentBookingsCard","yesbossOpsCenter"].forEach(id => {
      const node = document.getElementById(id);
      if (node) node.style.display = "none";
    });
    const card = document.getElementById("yesbossAuditTrail");
    if (card) card.style.display = "";
    if (typeof toggleOfficeMenu === "function") toggleOfficeMenu(false);
    card?.scrollIntoView({behavior:"smooth",block:"start"});
    offset = 0;
    load();
  }

  function maskPhone(value) {
    const digits = String(value ?? "").replace(/\D/g,"");
    return digits ? "•••• " + digits.slice(-4) : "[REDACTED]";
  }

  function maskEmail(value) {
    const parts = String(value ?? "").split("@");
    if (parts.length !== 2) return "[REDACTED]";
    return (parts[0].slice(0,1) || "*") + "***@" + parts[1];
  }

  function redactAuditObject(value, key = "") {
    if (value == null) return value;
    if (/(password|secret|token|api.?key|authorization|device.?id|private.?key|refresh.?token|access.?token)/i.test(key)) return "[REDACTED]";
    if (/(phone|mobile|guest_phone)/i.test(key)) return maskPhone(value);
    if (/(email)/i.test(key)) return maskEmail(value);
    if (Array.isArray(value)) return value.map(item => redactAuditObject(item,key));
    if (typeof value === "object") {
      const output = {};
      Object.keys(value).forEach(childKey => { output[childKey] = redactAuditObject(value[childKey],childKey); });
      return output;
    }
    return value;
  }

  function jsonSummary(value) {
    if (value == null) return "—";
    try {
      let parsed = value;
      if (typeof value === "string") {
        try { parsed = JSON.parse(value); } catch (_) { parsed = value; }
      }
      const safeValue = parsed && typeof parsed === "object"
        ? redactAuditObject(parsed)
        : parsed;
      const raw = typeof safeValue === "string"
        ? safeValue
        : JSON.stringify(safeValue, null, 2);
      return raw.length > 12000 ? raw.slice(0,12000) + "\n… truncated for display" : raw;
    } catch (_) { return "[Unable to render audit details]"; }
  }

  async function load() {
    if (busy) return;
    if (!isAdmin()) {
      const msg = document.getElementById("ybAuditMessage");
      if (msg) msg.textContent = "Administrator access is required to view audit events.";
      return;
    }
    if (typeof db === "undefined") return;
    busy = true;
    const message = document.getElementById("ybAuditMessage");
    const body = document.getElementById("ybAuditRows");
    if (message) message.textContent = "Loading protected audit records…";
    if (body) body.innerHTML = '<tr><td colspan="6">Loading…</td></tr>';
    try {
      let query = db.from("company_audit_log")
        .select("id,actor_user_id,action,table_name,record_key,before_data,after_data,created_at")
        .order("created_at", {ascending:false})
        .range(offset, offset + PAGE_SIZE - 1);
      const from = document.getElementById("ybAuditFrom")?.value;
      const to = document.getElementById("ybAuditTo")?.value;
      const table = document.getElementById("ybAuditTable")?.value;
      const action = document.getElementById("ybAuditAction")?.value;
      if (from) query = query.gte("created_at", new Date(from + "T00:00:00+04:00").toISOString());
      if (to) query = query.lt("created_at", new Date(new Date(to + "T00:00:00+04:00").getTime() + 86400000).toISOString());
      if (table) query = query.eq("table_name", table);
      if (action) query = query.eq("action", action);
      const result = await query;
      if (result.error) throw result.error;
      rows = result.data || [];
      const actorIds = [...new Set(rows.map(x => x.actor_user_id).filter(Boolean))];
      let actors = new Map();
      if (actorIds.length) {
        const people = await db.from("profiles").select("id,full_name,driver_id").in("id", actorIds);
        if (!people.error) actors = new Map((people.data || []).map(p => [p.id, p.full_name || p.driver_id || p.id]));
      }
      if (body) body.innerHTML = rows.length ? rows.map((row,index) => {
        const detailId = "ybAuditDetail" + index;
        const when = row.created_at ? new Date(row.created_at).toLocaleString() : "—";
        const actor = actors.get(row.actor_user_id) || (row.actor_user_id ? row.actor_user_id.slice(0,8) : "System / unknown");
        const details = "BEFORE:\n" + jsonSummary(row.before_data) + "\n\nAFTER:\n" + jsonSummary(row.after_data);
        return '<tr><td>' + esc(when) + '</td><td>' + esc(row.table_name) + '</td><td><strong>' + esc(row.action) + '</strong></td><td>' + esc(row.record_key || row.id) + '</td><td>' + esc(actor) + '</td><td><details><summary>VIEW CHANGE</summary><pre class="yb-audit-json">' + esc(details) + '</pre></details></td></tr>';
      }).join("") : '<tr><td colspan="6">No audit events match these filters.</td></tr>';
      const count = document.getElementById("ybAuditCount");
      const page = document.getElementById("ybAuditPage");
      if (count) count.textContent = String(rows.length);
      if (page) page.textContent = String(Math.floor(offset / PAGE_SIZE) + 1);
      document.getElementById("ybAuditPrev").disabled = offset === 0;
      document.getElementById("ybAuditNext").disabled = rows.length < PAGE_SIZE;
      if (message) message.textContent = "Loaded " + rows.length + " event(s). The database enforces administrator-only access; an empty result may simply mean no changes have been recorded yet.";
    } catch (error) {
      if (body) body.innerHTML = '<tr><td colspan="6">Audit records could not be loaded.</td></tr>';
      if (message) message.textContent = "Audit access error: " + (error?.message || "Unknown error") + ". Confirm the audit migration and administrator session.";
      console.error("YESBOSS audit trail:", error);
    } finally { busy = false; }
  }

  function boot() {
    if (install()) return;
    const observer = new MutationObserver(() => { if (install()) observer.disconnect(); });
    observer.observe(document.body, {childList:true,subtree:true});
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, {once:true});
  else boot();
})();

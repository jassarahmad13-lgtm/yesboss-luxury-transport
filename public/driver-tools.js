/* YESBOSS driver self-service: schedule, attendance and leave requests. */
(() => {
  "use strict";
  const esc = value => typeof escapeText === "function"
    ? escapeText(String(value ?? ""))
    : String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  let loadVersion = 0;
  let submitting = false;

  function canUse() {
    return !!currentUser && !!currentProfile && currentProfile.is_active !== false &&
      String(currentProfile.role || "").toLowerCase() === "driver";
  }
  function dubaiToday() {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone:"Asia/Dubai",year:"numeric",month:"2-digit",day:"2-digit"
    }).format(new Date());
  }
  function fmt(value) {
    if (!value) return "—";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("en-AE",{timeZone:"Asia/Dubai",dateStyle:"medium",timeStyle:"short"});
  }
  function install() {
    const workspace = document.querySelector(".driver-workspace");
    if (!workspace || document.getElementById("ybDriverSelfService")) return false;
    if (!canUse()) return false;
    const card = document.createElement("section");
    card.className = "card yb-driver-self-service";
    card.id = "ybDriverSelfService";
    card.innerHTML = `
      <div class="topline yb-driver-self-head"><div><p class="eyebrow">YOUR WORK, YOUR PLAN</p><h3>My Schedule & Leave</h3><p class="muted">See assigned shifts, attendance records and submit leave requests.</p></div><button type="button" class="secondary" id="ybDriverSelfRefresh">↻ REFRESH</button></div>
      <div class="yb-driver-self-grid">
        <div><h4>Upcoming Shifts</h4><div id="ybDriverShifts" class="yb-driver-self-list"><p class="muted">Loading shifts…</p></div></div>
        <div><h4>Recent Attendance</h4><div id="ybDriverAttendance" class="yb-driver-self-list"><p class="muted">Loading attendance…</p></div></div>
      </div>
      <div class="yb-driver-leave-panel">
        <h4>Request Time Off</h4>
        <form id="ybDriverLeaveForm">
          <div class="yb-driver-leave-fields">
            <label>From date<input id="ybDriverLeaveStart" type="date" required></label>
            <label>To date<input id="ybDriverLeaveEnd" type="date" required></label>
            <label>Leave type<select id="ybDriverLeaveType" required><option value="annual">Annual</option><option value="sick">Sick</option><option value="emergency">Emergency</option><option value="unpaid">Unpaid</option><option value="other">Other</option></select></label>
          </div>
          <label>Reason<textarea id="ybDriverLeaveReason" rows="2" maxlength="500" required placeholder="Add a short reason for your request"></textarea></label>
          <button type="submit" id="ybDriverLeaveSubmit">SEND LEAVE REQUEST</button>
          <p id="ybDriverLeaveMessage" class="message" role="status"></p>
        </form>
      </div>
      <div class="yb-driver-leave-history"><h4>My Leave Requests</h4><div id="ybDriverLeaveRows" class="yb-driver-self-list"><p class="muted">Loading leave requests…</p></div></div>
    `;
    const tools = workspace.querySelector(".driver-tools");
    if (tools) tools.insertAdjacentElement("afterend",card);
    else workspace.appendChild(card);
    const today = dubaiToday();
    const start = document.getElementById("ybDriverLeaveStart");
    const end = document.getElementById("ybDriverLeaveEnd");
    if (start) start.min = today;
    if (end) end.min = today;
    start?.addEventListener("change",() => { if (end) { end.min = start.value || today; if (end.value && end.value < end.min) end.value = end.min; } });
    document.getElementById("ybDriverSelfRefresh").addEventListener("click",load);
    document.getElementById("ybDriverLeaveForm").addEventListener("submit",submitLeave);
    load();
    return true;
  }

  async function load() {
    if (!canUse()) return;
    const requestVersion = ++loadVersion;
    const shiftsNode = document.getElementById("ybDriverShifts");
    const attendanceNode = document.getElementById("ybDriverAttendance");
    const leaveNode = document.getElementById("ybDriverLeaveRows");
    try {
      const [shifts,attendance,leaves] = await Promise.all([
        db.from("driver_shifts").select("id,shift_start,shift_end,status,notes")
          .eq("driver_id",currentUser.id).gte("shift_end",new Date().toISOString())
          .order("shift_start",{ascending:true}).limit(30),
        db.from("driver_attendance").select("id,work_date,clock_in,clock_out,attendance_status,notes")
          .eq("driver_id",currentUser.id).order("work_date",{ascending:false}).limit(14),
        db.from("driver_leave_requests").select("id,start_date,end_date,leave_type,status,reason,review_note,created_at")
          .eq("driver_id",currentUser.id).order("created_at",{ascending:false}).limit(20)
      ]);
      if (requestVersion !== loadVersion || !shiftsNode?.isConnected || !attendanceNode?.isConnected || !leaveNode?.isConnected) return;
      if (shifts.error) throw shifts.error;
      if (attendance.error) throw attendance.error;
      if (leaves.error) throw leaves.error;
      shiftsNode.innerHTML = shifts.data?.length ? shifts.data.map(row =>
        '<article class="yb-driver-self-row"><div><strong>' + esc(fmt(row.shift_start)) + '</strong><span>Until ' + esc(fmt(row.shift_end)) + '</span>' +
        (row.notes ? '<small>' + esc(row.notes) + '</small>' : '') + '</div><b class="yb-driver-state">' + esc(String(row.status||"scheduled").toUpperCase()) + '</b></article>'
      ).join("") : '<p class="yb-driver-self-empty">No upcoming shifts are scheduled.</p>';
      attendanceNode.innerHTML = attendance.data?.length ? attendance.data.map(row =>
        '<article class="yb-driver-self-row"><div><strong>' + esc(row.work_date) + '</strong><span>In: ' + esc(fmt(row.clock_in)) + ' · Out: ' + esc(fmt(row.clock_out)) + '</span>' +
        (row.notes ? '<small>' + esc(row.notes) + '</small>' : '') + '</div><b class="yb-driver-state">' + esc(String(row.attendance_status||"—").toUpperCase()) + '</b></article>'
      ).join("") : '<p class="yb-driver-self-empty">No attendance records are available yet.</p>';
      leaveNode.innerHTML = leaves.data?.length ? leaves.data.map(row =>
        '<article class="yb-driver-self-row"><div><strong>' + esc(row.start_date) + ' → ' + esc(row.end_date) + '</strong><span>' + esc(String(row.leave_type||"other").toUpperCase()) + '</span>' +
        (row.reason ? '<small>' + esc(row.reason) + '</small>' : '') +
        (row.review_note ? '<small>Office: ' + esc(row.review_note) + '</small>' : '') + '</div><b class="yb-driver-state yb-driver-state-' + esc(row.status) + '">' + esc(String(row.status||"pending").toUpperCase()) + '</b></article>'
      ).join("") : '<p class="yb-driver-self-empty">You have not submitted a leave request.</p>';
    } catch (error) {
      if (requestVersion !== loadVersion || !shiftsNode?.isConnected || !attendanceNode?.isConnected || !leaveNode?.isConnected) return;
      console.error("YESBOSS driver self-service:",error);
      for (const node of [shiftsNode,attendanceNode,leaveNode]) if (node) node.innerHTML = '<p class="yb-driver-self-error">Could not load this section. Refresh when your connection is available.</p>';
    }
  }

  async function submitLeave(event) {
    event.preventDefault();
    if (!canUse() || submitting) return;
    const start = document.getElementById("ybDriverLeaveStart").value;
    const end = document.getElementById("ybDriverLeaveEnd").value;
    const type = document.getElementById("ybDriverLeaveType").value;
    const reason = document.getElementById("ybDriverLeaveReason").value.trim();
    const message = document.getElementById("ybDriverLeaveMessage");
    const button = document.getElementById("ybDriverLeaveSubmit");
    const validTypes = ["annual","sick","emergency","unpaid","other"];
    if (!start || !end || start < dubaiToday() || end < start || !validTypes.includes(type) || reason.length < 3 || reason.length > 500) {
      message.textContent = "Choose valid future dates and enter a short reason.";
      return;
    }
    submitting = true;
    button.disabled = true;
    button.textContent = "SENDING…";
    message.textContent = "Sending your request to the office…";
    try {
      const { error } = await db.from("driver_leave_requests").insert({
        driver_id:currentUser.id,start_date:start,end_date:end,leave_type:type,reason
      });
      if (error) throw error;
      document.getElementById("ybDriverLeaveForm").reset();
      const today = dubaiToday();
      document.getElementById("ybDriverLeaveStart").min = today;
      document.getElementById("ybDriverLeaveEnd").min = today;
      message.textContent = "Leave request sent. The office will review it.";
      await load();
    } catch (error) {
      console.error("YESBOSS driver leave request:",error);
      message.textContent = "Could not send the request. Check your connection and try again.";
    } finally {
      submitting = false;
      button.disabled = false;
      button.textContent = "SEND LEAVE REQUEST";
    }
  }

  function boot() {
    if (install()) return;
    const observer = new MutationObserver(() => { if (install()) observer.disconnect(); });
    observer.observe(document.body,{childList:true,subtree:true});
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded",boot,{once:true});
  else boot();
})();

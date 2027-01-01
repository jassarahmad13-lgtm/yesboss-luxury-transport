/* YESBOSS Operations Command Center — read-only operational intelligence. */
(() => {
  "use strict";

  const ACTIVE_STATUSES = new Set(["pending", "assigned", "accepted", "arrived", "guest_received", "in_progress"]);
  const SECTION_IDS = ["officeOverview","accessRequestsCard","addDriverAccountCard","businessReports","customerRequestsCard","financeManagement","financeLedgerCard","vehicleManagement","driverManagement","globalSearchCard","liveLocationMonitor","driverDeviceManagement","bulkBookingImport","bookingFormCard","dailySchedule","recentBookingsCard"];
  let lastSnapshot = null;
  let loadVersion = 0;
  let loadInProgress = false;
  let refreshTimer = null;

  const esc = (value) => typeof escapeText === "function"
    ? escapeText(String(value ?? ""))
    : String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

  function localDate(offsetDays = 0) {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Dubai", year: "numeric", month: "2-digit", day: "2-digit"
    }).formatToParts(new Date());
    const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
    const base = values.year + "-" + values.month + "-" + values.day;
    return new Date(Date.parse(base + "T00:00:00Z") + offsetDays * 86400000).toISOString().slice(0,10);
  }

  function yesbossMaintenanceDue(nextServiceDate, today) {
    const due = String(nextServiceDate || "").trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(due)) return {status:"invalid",days:null};
    const dueMs = Date.parse(due + "T00:00:00Z");
    const todayMs = Date.parse(String(today || "") + "T00:00:00Z");
    if (!Number.isFinite(dueMs) || !Number.isFinite(todayMs) ||
        new Date(dueMs).toISOString().slice(0,10) !== due) return {status:"invalid",days:null};
    const days = Math.round((dueMs - todayMs) / 86400000);
    if (days < 0) return {status:"overdue",days};
    if (days <= 30) return {status:"due_soon",days};
    return {status:"ok",days};
  }

  function install() {
    if (!document.getElementById("officeOverview") || document.getElementById("yesbossOpsCenter")) return false;
    const overview = document.getElementById("officeOverview");
    const card = document.createElement("section");
    card.className = "card";
    card.id = "yesbossOpsCenter";
    card.style.display = "none";
    card.innerHTML = `
      <div class="topline"><div><p class="eyebrow">LIVE OPERATIONS INTELLIGENCE</p><h2>Operations Command Center</h2><p class="muted">Upcoming dispatch risks, driver workload and fleet compliance in one view.</p></div><button type="button" class="secondary" id="ybOpsRefresh">↻ REFRESH</button></div>
      <div class="stats" id="ybOpsStats">
        <div class="stat"><span>Upcoming Trips · 24h</span><strong id="ybOpsUpcoming">—</strong></div>
        <div class="stat"><span>Unassigned · 24h</span><strong id="ybOpsUnassigned">—</strong></div>
        <div class="stat"><span>Overdue Active</span><strong id="ybOpsOverdue">—</strong></div>
        <div class="stat"><span>Schedule Conflicts</span><strong id="ybOpsConflicts">—</strong></div>
      </div>
      <div class="stats">
        <div class="stat"><span>Active Drivers</span><strong id="ybOpsDrivers">—</strong></div>
        <div class="stat"><span>Active Fleet</span><strong id="ybOpsFleet">—</strong></div>
        <div class="stat"><span>Compliance Due · 30d</span><strong id="ybOpsCompliance">—</strong></div>
        <div class="stat"><span>Trips · Next 7d</span><strong id="ybOpsWeek">—</strong></div>
      </div>
      <h3>Live Driver Locations · Opt-in</h3>
      <p class="muted">Only drivers who started sharing for an active trip appear here. Locations older than 15 minutes are excluded. This view refreshes every 30 seconds while open.</p>
      <div id="ybOpsLiveLocations" class="yb-ops-live-locations"><p class="muted">Refresh to load active shared locations.</p></div>
            <h3>Dispatch Risk Queue</h3>
      <div class="table-wrap"><table><thead><tr><th>Pickup</th><th>Reference</th><th>Guest</th><th>Driver</th><th>Risk</th></tr></thead><tbody id="ybOpsRiskRows"><tr><td colspan="5">Press refresh to analyse dispatch.</td></tr></tbody></table></div>
      <h3>Driver Workload · Next 7 Days</h3>
      <div class="table-wrap"><table><thead><tr><th>Driver</th><th>Upcoming Trips</th><th>Active Trips</th></tr></thead><tbody id="ybOpsDriverRows"><tr><td colspan="3">Loading...</td></tr></tbody></table></div>
      <h3>Fleet Compliance Watch</h3>
      <div class="table-wrap"><table><thead><tr><th>Vehicle</th><th>Plate</th><th>Registration</th><th>Insurance</th><th>Alert</th></tr></thead><tbody id="ybOpsFleetRows"><tr><td colspan="5">Loading...</td></tr></tbody></table></div>
      <div class="stats"><div class="stat"><span>Vehicle Services Due · 30d</span><strong id="ybOpsMaintenanceDue">—</strong></div></div>
      <h3>Maintenance & Service Due Queue</h3>
      <div class="table-wrap"><table><thead><tr><th>Vehicle</th><th>Plate</th><th>Service</th><th>Last Service</th><th>Next Due</th><th>Status</th></tr></thead><tbody id="ybOpsMaintenanceRows"><tr><td colspan="6">Loading...</td></tr></tbody></table></div>
      <p class="message" id="ybOpsMessage">Operational analysis has not started.</p>
      <div class="quick-nav"><button type="button" class="secondary" id="ybOpsBack">BACK TO DASHBOARD</button><button type="button" id="ybOpsExport">EXPORT RISK REPORT · CSV</button></div>
    `;
    overview.insertAdjacentElement("afterend", card);
    const actions = document.querySelector(".dashboard-actions");
    if (actions && !document.getElementById("ybOpsOpen")) {
      const button = document.createElement("button");
      button.type = "button";
      button.id = "ybOpsOpen";
      button.className = "secondary";
      button.textContent = "⌁ OPERATIONS CONTROL";
      button.addEventListener("click", open);
      actions.appendChild(button);
    }
    document.getElementById("ybOpsRefresh").addEventListener("click", load);
    document.getElementById("ybOpsBack").addEventListener("click", () => {
      stopAutoRefresh();
      card.style.display = "none";
      if (typeof showOfficeSection === "function") showOfficeSection("officeOverview");
    });
    document.getElementById("ybOpsExport").addEventListener("click", exportCsv);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && isOpen()) load();
    });
    window.addEventListener("pagehide", stopAutoRefresh, {once:true});
    window.addEventListener("pageshow", () => {
      if (isOpen()) { startAutoRefresh(); load(); }
    });
    return true;
  }

  function isOpen() {
    const card = document.getElementById("yesbossOpsCenter");
    return !!card && card.style.display !== "none";
  }

  function stopAutoRefresh() {
    if (refreshTimer !== null) {
      window.clearInterval(refreshTimer);
      refreshTimer = null;
    }
  }

  function startAutoRefresh() {
    if (refreshTimer !== null) return;
    refreshTimer = window.setInterval(() => {
      const card = document.getElementById("yesbossOpsCenter");
      if (!card) { stopAutoRefresh(); return; }
      if (document.hidden || card.style.display === "none") return;
      load();
    }, 30000);
  }

  function open() {
    if (typeof isYesbossOffice === "function" && !isYesbossOffice()) return;
    SECTION_IDS.forEach(id => { const node = document.getElementById(id); if (node) node.style.display = "none"; });
    const card = document.getElementById("yesbossOpsCenter");
    if (card) card.style.display = "";
    if (typeof toggleOfficeMenu === "function") toggleOfficeMenu(false);
    card?.scrollIntoView({behavior:"smooth",block:"start"});
    startAutoRefresh();
    load();
  }

  function timeOf(b) {
    const date = String(b.booking_date || "");
    const time = String(b.pickup_time || "00:00").slice(0,8);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}(:\d{2})?$/.test(time)) return null;
    const dateCheck = new Date(date + "T00:00:00Z");
    if (!Number.isFinite(dateCheck.getTime()) || dateCheck.toISOString().slice(0,10) !== date) return null;
    const [hour, minute, second = "00"] = time.split(":").map(Number);
    if (hour > 23 || minute > 59 || second > 59) return null;
    const value = new Date(date + "T" + time + "+04:00");
    return Number.isNaN(value.getTime()) ? null : value;
  }

  async function fetchAllRows(buildQuery, pageSize = 500, maxRows = 10000) {
    const rows = [];
    for (let offset = 0; offset < maxRows; offset += pageSize) {
      const { data, error } = await buildQuery().range(offset, offset + pageSize - 1);
      if (error) return { data: null, error };
      const page = data || [];
      rows.push(...page);
      if (page.length < pageSize) return { data: rows, error: null };
    }
    const { data: overflow, error: overflowError } = await buildQuery().range(maxRows, maxRows);
    if (overflowError) return { data: null, error: overflowError };
    if ((overflow || []).length) {
      return {
        data: null,
        error: new Error("Operational dataset exceeded the safe 10,000-row analysis window. Narrow the date range before refreshing.")
      };
    }
    return { data: rows, error: null };
  }

  function labelOf(driver, profiles) {
    const p = profiles.get(driver);
    return p ? (p.full_name || p.driver_id || "Driver") : "Driver";
  }

  async function load() {
    if (typeof isYesbossOffice === "function" && !isYesbossOffice()) return;
    if (loadInProgress) return;
    loadInProgress = true;
    const requestVersion = ++loadVersion;
    const message = document.getElementById("ybOpsMessage");
    if (message) message.textContent = "Analysing live bookings, driver schedules and fleet compliance…";
    try {
      if (typeof db === "undefined") throw new Error("Database connection is not available.");
      const today = localDate(0);
      const yesterday = localDate(-1);
      const horizon = localDate(30);
      const week = localDate(7);
      const locationSince = new Date(Date.now()-15*60*1000).toISOString();
      const [bookingResult, driverResult, vehicleResult, maintenanceResult, fuelOdometerResult, importedOdometerResult, serviceOdometerResult, locationResult] = await Promise.all([
        fetchAllRows(() => db.from("bookings")
          .select("id,booking_reference,guest_name,customer_name,booking_date,pickup_time,assigned_driver,assigned_vehicle_id,required_vehicle_type,status")
          .gte("booking_date", yesterday).lte("booking_date", horizon)
          .order("booking_date",{ascending:true}).order("pickup_time",{ascending:true}).order("id",{ascending:true})),
        db.from("profiles").select("id,full_name,driver_id,is_active,role").eq("role","driver").eq("is_active",true),
        db.from("vehicles").select("id,make_model,plate_number,vehicle_type,color,status,registration_expiry,insurance_expiry,driver_id").eq("status","active"),
        fetchAllRows(() => db.from("maintenance_records")
          .select("id,vehicle_id,service_date,service_type,next_service_date,next_service_odometer_km,odometer_km,vehicles(make_model,plate_number)")
          .order("service_date",{ascending:false}).order("id",{ascending:false})),
        fetchAllRows(() => db.from("fuel_logs").select("id,vehicle_id,odometer_km")
          .not("odometer_km","is",null).order("odometer_km",{ascending:false}).order("id",{ascending:false})),
        fetchAllRows(() => db.from("fuel_transactions").select("id,vehicle_id,plate_number,odometer_km")
          .not("odometer_km","is",null).order("odometer_km",{ascending:false}).order("id",{ascending:false})),
        fetchAllRows(() => db.from("maintenance_records").select("id,vehicle_id,odometer_km")
          .not("odometer_km","is",null).order("odometer_km",{ascending:false}).order("id",{ascending:false})),
        db.from("driver_live_locations").select("driver_user_id,booking_id,latitude,longitude,accuracy_m,recorded_at,bookings(booking_reference,guest_name,customer_name,pickup_location,dropoff_location)").eq("sharing_active",true).gte("recorded_at",locationSince).order("recorded_at",{ascending:false}).limit(100)
      ]);
      if (requestVersion !== loadVersion) return;
      const errors = [bookingResult.error,driverResult.error,vehicleResult.error,maintenanceResult.error,fuelOdometerResult.error,importedOdometerResult.error,serviceOdometerResult.error,locationResult.error].filter(Boolean);
      if (errors.length) throw new Error(errors.map(e=>e.message).join(" · "));
      const bookings = bookingResult.data || [];
      const drivers = driverResult.data || [];
      const vehicles = vehicleResult.data || [];
      const maintenance = maintenanceResult.data || [];
      const odometerByVehicle = new Map();
      const recordOdometer = (vehicleId,value) => {
        const n=Number(value);
        if(vehicleId&&Number.isFinite(n)&&n>=0)odometerByVehicle.set(vehicleId,Math.max(odometerByVehicle.get(vehicleId)||0,n));
      };
      for(const x of (fuelOdometerResult.data||[]))recordOdometer(x.vehicle_id,x.odometer_km);
      for(const x of (importedOdometerResult.data||[]))recordOdometer(x.vehicle_id||vehicles.find(v=>String(v.plate_number||"").trim().toLowerCase()===String(x.plate_number||"").trim().toLowerCase())?.id,x.odometer_km);
      for(const x of (serviceOdometerResult.data||[]))recordOdometer(x.vehicle_id,x.odometer_km);
      const profileMap = new Map(drivers.map(d=>[d.id,d]));
      const now = new Date();
      const in24 = new Date(now.getTime()+24*60*60*1000);
      const weekTrips = bookings.filter(b=>b.booking_date>=today && b.booking_date<=week && ACTIVE_STATUSES.has(String(b.status||"").toLowerCase()));
      const upcoming24 = bookings.filter(b=>{const t=timeOf(b);return t && t>=now && t<=in24 && ACTIVE_STATUSES.has(String(b.status||"").toLowerCase());});
      const unassigned24 = upcoming24.filter(b=>!b.assigned_driver);
      const overdue = bookings.filter(b=>{const t=timeOf(b);return t && t<now && b.booking_date>=today && ACTIVE_STATUSES.has(String(b.status||"").toLowerCase());});
      const scheduled = bookings.filter(b=>b.booking_date>=today && b.booking_date<=week && b.assigned_driver && ACTIVE_STATUSES.has(String(b.status||"").toLowerCase()));
      const byDriver = new Map();
      scheduled.forEach(b=>{const list=byDriver.get(b.assigned_driver)||[];list.push(b);byDriver.set(b.assigned_driver,list);});
      const conflicts = [];
      byDriver.forEach((list,driverId)=>{
        list.sort((a,b)=>(timeOf(a)?.getTime()||0)-(timeOf(b)?.getTime()||0));
        for(let i=1;i<list.length;i++){
          const a=timeOf(list[i-1]), b=timeOf(list[i]);
          if(a&&b&&list[i-1].booking_date===list[i].booking_date&&(b-a)<90*60*1000){
            conflicts.push({booking:list[i],driver:labelOf(driverId,profileMap),gap:Math.max(0,Math.round((b-a)/60000))});
          }
        }
      });
      const due = [];
      const todayStart = new Date(today+"T00:00:00+04:00");
      const cutoff = new Date(todayStart.getTime()+30*86400000);
      vehicles.forEach(v=>{
        ["registration_expiry","insurance_expiry"].forEach(field=>{
          if(!v[field]) return;
          const d=new Date(v[field]+"T00:00:00+04:00");
          if(!Number.isNaN(d.getTime())&&d<=cutoff) due.push({vehicle:v,field,date:v[field],expired:d<todayStart});
        });
      });
      const latestServiceByVehicle=new Map();
      for(const record of maintenance)if(!latestServiceByVehicle.has(record.vehicle_id))latestServiceByVehicle.set(record.vehicle_id,record);
      const maintenanceDue = [...latestServiceByVehicle.values()].map(record => {
        const dateDue=record.next_service_date?yesbossMaintenanceDue(record.next_service_date,today):{status:"none",days:null};
        const nextKm=record.next_service_odometer_km===null?null:Number(record.next_service_odometer_km);
        const currentKm=odometerByVehicle.get(record.vehicle_id);
        const kmDue=Number.isFinite(nextKm)&&currentKm!==undefined&&currentKm>=nextKm;
        const missingOdometer=Number.isFinite(nextKm)&&currentKm===undefined;
        const overdue=dateDue.status==="overdue"||(kmDue&&currentKm>nextKm);
        const status=overdue?"overdue":dateDue.status==="due_soon"||kmDue?"due_soon":missingOdometer?"missing_odometer":dateDue.status==="invalid"?"invalid":"ok";
        return {record,due:{status,days:dateDue.days,currentKm,nextKm}};
      }).filter(item => item.due.status !== "ok");
      const riskItems = [];
      unassigned24.forEach(b=>riskItems.push({b,risk:"UNASSIGNED",rank:1}));
      overdue.forEach(b=>riskItems.push({b,risk:"PAST PICKUP TIME",rank:0}));
      conflicts.forEach(c=>riskItems.push({b:c.booking,risk:"DRIVER GAP "+c.gap+" MIN",rank:2}));
      const unique = new Map();
      riskItems.sort((a,b)=>a.rank-b.rank).forEach(x=>unique.set(x.b.id,x));
      const risks=[...unique.values()].slice(0,80);
      const liveLocations = locationResult.data || [];
      const liveTarget = document.getElementById("ybOpsLiveLocations");
      if (liveTarget) liveTarget.innerHTML = liveLocations.length ? liveLocations.map(row => {
        const profile = profileMap.get(row.driver_user_id);
        const booking = row.bookings || {};
        const point = Number.isFinite(Number(row.latitude)) && Number.isFinite(Number(row.longitude))
          ? Number(row.latitude).toFixed(5) + "," + Number(row.longitude).toFixed(5) : "";
        const mapUrl = point ? "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(point) : "";
        const routeUrl = point && booking.pickup_location && booking.dropoff_location
          ? "https://www.google.com/maps/dir/?api=1&origin=" + encodeURIComponent(point) + "&destination=" + encodeURIComponent(booking.dropoff_location) + "&waypoints=" + encodeURIComponent(booking.pickup_location) + "&travelmode=driving"
          : mapUrl;
        const recorded = new Date(row.recorded_at);
        const age = Number.isNaN(recorded.getTime()) ? "Unknown" : Math.max(0,Math.round((Date.now()-recorded.getTime())/60000)) + " min ago";
        const embeddedMapUrl = point ? "https://maps.google.com/maps?q=" + encodeURIComponent(point) + "&z=15&output=embed" : "";
        return '<article class="yb-ops-live-row"><div><strong>' + esc(profile?.full_name || profile?.driver_id || "Driver") + '</strong><span>' + esc(booking.booking_reference || "Active trip") + ' · ' + esc(booking.guest_name || booking.customer_name || "Guest") + '</span><small>' + esc(booking.pickup_location || "Pickup") + ' → ' + esc(booking.dropoff_location || "Destination") + '</small><small>Accuracy ±' + esc(Math.round(Number(row.accuracy_m)||0)) + ' m · ' + esc(age) + '</small>' + (embeddedMapUrl ? '<iframe title="Live driver location map" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="' + esc(embeddedMapUrl) + '" width="100%" height="190" style="border:0;border-radius:12px;margin-top:10px" allowfullscreen></iframe>' : '') + '</div>' + (routeUrl ? '<a href="' + esc(routeUrl) + '" target="_blank" rel="noopener noreferrer">' + (routeUrl !== mapUrl ? 'OPEN ROUTE + ETA ↗' : 'OPEN MAP ↗') + '</a>' : '<span class="muted">Map unavailable</span>') + '</article>';
      }).join("") : '<div class="yb-ops-live-empty">No drivers are currently sharing a recent live location. Drivers control when sharing starts and stops.</div>';
      document.getElementById("ybOpsUpcoming").textContent=upcoming24.length;
      document.getElementById("ybOpsUnassigned").textContent=unassigned24.length;
      document.getElementById("ybOpsOverdue").textContent=overdue.length;
      document.getElementById("ybOpsConflicts").textContent=conflicts.length;
      document.getElementById("ybOpsDrivers").textContent=drivers.length;
      document.getElementById("ybOpsFleet").textContent=vehicles.length;
      document.getElementById("ybOpsCompliance").textContent=due.length;
      document.getElementById("ybOpsWeek").textContent=weekTrips.length;
      document.getElementById("ybOpsMaintenanceDue").textContent=maintenanceDue.length;
      document.getElementById("ybOpsRiskRows").innerHTML=risks.length?risks.map(x=>{
        const b=x.b;const t=timeOf(b);
        return "<tr><td>"+esc(t?t.toLocaleString("en-AE",{timeZone:"Asia/Dubai"}):"—")+"</td><td>"+esc(b.booking_reference||b.id?.slice(0,8)||"—")+"</td><td>"+esc(b.guest_name||b.customer_name||"—")+"</td><td>"+esc(b.assigned_driver?labelOf(b.assigned_driver,profileMap):"Unassigned")+"</td><td class=\"status\">"+esc(x.risk)+"</td></tr>";
      }).join(""):'<tr><td colspan="5">No dispatch risks detected in the current window.</td></tr>';
      const workload=[...byDriver.entries()].map(([id,list])=>({id,name:labelOf(id,profileMap),total:list.length,active:list.filter(b=>["accepted","arrived","guest_received","in_progress"].includes(String(b.status||"").toLowerCase())).length})).sort((a,b)=>b.total-a.total);
      document.getElementById("ybOpsDriverRows").innerHTML=workload.length?workload.map(x=>"<tr><td>"+esc(x.name)+"</td><td>"+x.total+"</td><td>"+x.active+"</td></tr>").join(""):'<tr><td colspan="3">No assigned upcoming trips.</td></tr>';
      document.getElementById("ybOpsFleetRows").innerHTML=due.length?due.map(x=>"<tr><td>"+esc(x.vehicle.make_model||"Vehicle")+"</td><td>"+esc(x.vehicle.plate_number||"—")+"</td><td>"+esc(x.vehicle.registration_expiry||"—")+"</td><td>"+esc(x.vehicle.insurance_expiry||"—")+"</td><td class=\"status\">"+(x.expired?"EXPIRED":"DUE SOON")+" · "+esc(x.field.replace("_"," "))+"</td></tr>").join(""):'<tr><td colspan="5">No registration or insurance expiry due within 30 days.</td></tr>';
      document.getElementById("ybOpsMaintenanceRows").innerHTML=maintenanceDue.length?maintenanceDue.map(x=>{
        const r=x.record;const v=r.vehicles||{};
        const label=x.due.status==="overdue"?"OVERDUE":x.due.status==="due_soon"?"DUE SOON":x.due.status==="missing_odometer"?"MISSING ODOMETER":"CHECK DATE";
        const kmText=x.due.nextKm===null?"":(x.due.currentKm===undefined?" · Current KM not recorded":" · "+Math.max(0,x.due.nextKm-x.due.currentKm).toLocaleString()+" km remaining");
        return "<tr><td>"+esc(v.make_model||"Vehicle")+"</td><td>"+esc(v.plate_number||"—")+"</td><td>"+esc(r.service_type||"Service")+"</td><td>"+esc(r.service_date||"—")+"</td><td>"+esc(r.next_service_date||"—")+(x.due.nextKm===null?"":" · "+x.due.nextKm.toLocaleString()+" km")+"</td><td class=\"status\">"+label+(x.due.days===null?"":" · "+Math.abs(x.due.days)+" days")+kmText+"</td></tr>";
      }).join(""):'<tr><td colspan="6">No vehicle services due by date or odometer.</td></tr>';
      lastSnapshot={risks,bookings,drivers,vehicles,due,maintenanceDue,generatedAt:new Date().toISOString()};
      message.textContent="Analysis complete · "+bookings.length+" bookings checked · refreshed "+new Date().toLocaleTimeString("en-AE",{timeZone:"Asia/Dubai"})+". Conflicts are flagged using a 90-minute planning buffer; verify real journey duration before changing assignments.";
    } catch(error) {
      if (requestVersion !== loadVersion) return;
      if(message) message.textContent="Operations analysis failed: "+(error?.message||"Unknown error");
      console.error("YESBOSS Operations Command Center:",error);
    } finally {
      loadInProgress = false;
    }
  }

  function exportCsv() {
    if(!lastSnapshot){alert("Refresh the Operations Command Center before exporting.");return;}
    const rows=[["Pickup","Reference","Guest","Driver","Risk"]];
    lastSnapshot.risks.forEach(x=>{const b=x.b;rows.push([b.booking_date+" "+(b.pickup_time||""),b.booking_reference||b.id,b.guest_name||b.customer_name||"",b.assigned_driver||"Unassigned",x.risk]);});
    (lastSnapshot.maintenanceDue||[]).forEach(x=>{const r=x.record;rows.push([r.next_service_date||"",r.id,r.service_type||"Vehicle service",r.vehicles?.plate_number||"",x.due.status==="overdue"?"SERVICE OVERDUE":"SERVICE DUE SOON"]);});
    const csv=rows.map(row=>row.map(value=>'"'+String(value??"").replace(/"/g,'""')+'"').join(",")).join("\r\n");
    const url=URL.createObjectURL(new Blob(["\uFEFF"+csv],{type:"text/csv;charset=utf-8"}));
    const a=document.createElement("a");a.href=url;a.download="YESBOSS-Operations-Risk-Report-"+localDate()+".csv";a.click();URL.revokeObjectURL(url);
  }

  function boot() {
    if (install()) return;
    const observer=new MutationObserver(()=>{if(install())observer.disconnect();});
    observer.observe(document.body,{childList:true,subtree:true});
    setTimeout(()=>observer.disconnect(),30000);
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot,{once:true});else boot();
})();

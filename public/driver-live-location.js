/* YESBOSS driver opt-in live location for an assigned active trip only. */
(() => {
  "use strict";
  const ACTIVE = new Set(["accepted","arrived","guest_received"]);
  let watchId = null;
  let selectedBookingId = "";
  let lastSentAt = 0;
  let lastPoint = null;
  let sending = false;
  let sharing = false;
  let sharingSession = 0;
  let locationRefreshTimer = null;
  let refreshingGps = false;
  let nativeWatcherId = null;
  let nativeWatcherStarting = false;

  const esc = value => typeof escapeText === "function"
    ? escapeText(String(value ?? ""))
    : String(value ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const canUse = () => !!currentUser && !!currentProfile &&
    currentProfile.is_active !== false && String(currentProfile.role || "").toLowerCase() === "driver";

  function install() {
    const workspace = document.querySelector(".driver-workspace");
    if (!workspace || document.getElementById("ybDriverLocationCard") || !canUse()) return false;
    const card = document.createElement("section");
    card.className = "card yb-driver-location";
    card.id = "ybDriverLocationCard";
    card.innerHTML = `
      <div class="topline yb-driver-location-head"><div><p class="eyebrow">OPT-IN TRIP LOCATION</p><h3>Share Live Location</h3><p class="muted">Your location is shared with the YESBOSS office only while you choose to share it for an active trip.</p></div><span id="ybDriverLocationState" class="yb-location-state">OFF</span></div>
      <label for="ybDriverLocationBooking">Active trip</label>
      <select id="ybDriverLocationBooking"><option value="">Loading your active trips…</option></select>
      <div class="yb-driver-location-actions"><button type="button" id="ybDriverLocationStart">START SHARING</button><button type="button" class="secondary" id="ybDriverLocationStop" disabled>STOP SHARING</button></div>
      <p id="ybDriverLocationMessage" class="message" role="status">Location sharing is off. It will never start without your tap.</p>
    `;
    const self = document.getElementById("ybDriverSelfService");
    const tools = workspace.querySelector(".driver-tools");
    if (self) self.insertAdjacentElement("afterend",card);
    else if (tools) tools.insertAdjacentElement("afterend",card);
    else workspace.appendChild(card);
    document.getElementById("ybDriverLocationBooking").addEventListener("change",event=>{
      if(sharing) stopSharing("Trip changed. Location sharing stopped.");
      selectedBookingId=event.target.value;
    });
    document.getElementById("ybDriverLocationStart").addEventListener("click",startSharing);
    document.getElementById("ybDriverLocationStop").addEventListener("click",()=>stopSharing("You stopped location sharing."));
    document.addEventListener("visibilitychange",()=>{
      if(document.hidden && sharing && nativeWatcherId === null && !nativeWatcherStarting) stopSharing("App moved to the background. Sharing paused for privacy.");
    });
    window.addEventListener("pagehide",()=>{
      if(sharing && nativeWatcherId === null && !nativeWatcherStarting) stopSharing("App closed. Location sharing stopped.");
      else if(watchId!==null && navigator.geolocation) navigator.geolocation.clearWatch(watchId);
      watchId=null;
    });
    loadActiveTrips();
    return true;
  }

  async function loadActiveTrips() {
    if(!canUse()) return;
    const select=document.getElementById("ybDriverLocationBooking");
    const message=document.getElementById("ybDriverLocationMessage");
    if(!select) return;
    try {
      const {data,error}=await db.from("bookings")
        .select("id,booking_reference,status,booking_date,pickup_time,pickup_location,dropoff_location")
        .eq("assigned_driver",currentUser.id).in("status",["accepted","arrived","guest_received"])
        .order("booking_date",{ascending:true}).limit(20);
      if(error) throw error;
      const rows=data||[];
      select.innerHTML='<option value="">Choose an active trip</option>'+rows.map(row=>
        '<option value="'+esc(row.id)+'">'+esc(row.booking_reference||"YESBOSS trip")+' · '+esc(String(row.status||"").replaceAll("_"," "))+' · '+esc(row.pickup_location||"")+'</option>'
      ).join("");
      if(!rows.length && message) message.textContent="No active trip is eligible for location sharing. Start is available only after you accept an assigned booking.";
    } catch(error) {
      console.error("YESBOSS active trip location list:",error);
      select.innerHTML='<option value="">Active trips unavailable</option>';
      if(message) message.textContent="Could not load active trips. Refresh your dashboard and try again.";
    }
  }

  function distanceMeters(a,b) {
    const rad=value=>value*Math.PI/180;
    const dLat=rad(b.latitude-a.latitude),dLon=rad(b.longitude-a.longitude);
    const x=Math.sin(dLat/2)**2+Math.cos(rad(a.latitude))*Math.cos(rad(b.latitude))*Math.sin(dLon/2)**2;
    return 6371000*2*Math.atan2(Math.sqrt(x),Math.sqrt(1-x));
  }

  async function persistPosition(position, session) {
    if(!sharing || session !== sharingSession || sending || !selectedBookingId) return;
    const bookingId = selectedBookingId;
    const now=Date.now();
    const point={latitude:position.coords.latitude,longitude:position.coords.longitude};
    if(lastPoint && now-lastSentAt<30000 && distanceMeters(lastPoint,point)<25) return;
    sending=true;
    try {
      const {data:booking,error:bookingError}=await db.from("bookings").select("status")
        .eq("id",bookingId).eq("assigned_driver",currentUser.id).maybeSingle();
      if(bookingError) throw bookingError;
      if(!sharing || session !== sharingSession) return;
      if(!booking || !ACTIVE.has(String(booking.status||"").toLowerCase())) {
        stopSharing("This trip is no longer active. Location sharing stopped.");
        return;
      }
      const {error}=await db.from("driver_live_locations").upsert({
        driver_user_id:currentUser.id,booking_id:bookingId,
        latitude:point.latitude,longitude:point.longitude,
        accuracy_m:Number.isFinite(position.coords.accuracy)?position.coords.accuracy:null,
        sharing_active:true,recorded_at:new Date().toISOString()
      },{onConflict:"driver_user_id"});
      if(error) throw error;
      if(!sharing || session !== sharingSession) {
        const {error:stopError}=await db.from("driver_live_locations")
          .update({sharing_active:false,recorded_at:new Date().toISOString()})
          .eq("driver_user_id",currentUser.id).eq("booking_id",bookingId);
        if(stopError) console.warn("YESBOSS late location write stop:",stopError);
        return;
      }
      lastPoint=point;lastSentAt=now;
      const message=document.getElementById("ybDriverLocationMessage");
      if(message) message.textContent="Sharing is active for this trip · accuracy ±"+Math.round(position.coords.accuracy||0)+" m · last update "+new Date().toLocaleTimeString("en-AE",{timeZone:"Asia/Dubai"});
    } catch(error) {
      console.error("YESBOSS live location update:",error);
      stopSharing("Location could not be saved. Sharing has been stopped; check GPS permission and connection.");
    } finally { sending=false; }
  }

  function requestCurrentPosition(session) {
    if (!sharing || session !== sharingSession || refreshingGps || !navigator.geolocation?.getCurrentPosition) return;
    refreshingGps = true;
    navigator.geolocation.getCurrentPosition(
      position => {
        refreshingGps = false;
        void persistPosition(position, session);
      },
      error => {
        refreshingGps = false;
        if (!sharing || session !== sharingSession) return;
        console.warn("YESBOSS GPS refresh:", error);
        if (error.code === 1) {
          stopSharing("Location permission was revoked. Sharing has been stopped.");
          return;
        }
        const message = document.getElementById("ybDriverLocationMessage");
        if (message) message.textContent = "GPS refresh is temporarily unavailable. The last verified location remains timestamped; sharing will retry.";
      },
      {enableHighAccuracy:true,maximumAge:5000,timeout:20000}
    );
  }

  async function startNativeBackgroundWatcher(session) {
    const plugin = window.YESBOSSBackgroundGeolocation;
    if (!plugin || typeof plugin.addWatcher !== "function") {
      stopSharing("Native background location is unavailable in this build. Please use the foreground sharing mode after reopening the app.");
      return;
    }
    nativeWatcherStarting = true;
    try {
      const watcherId = await plugin.addWatcher({
        backgroundTitle: "YESBOSS trip location active",
        backgroundMessage: "Your location is shared with the YESBOSS office for this active trip. Stop sharing in the app at any time.",
        requestPermissions: true,
        stale: false,
        distanceFilter: 25
      }, (location, error) => {
        if (!sharing || session !== sharingSession) return;
        if (error) {
          console.warn("YESBOSS native background GPS:", error);
          if (error.code === "NOT_AUTHORIZED") {
            stopSharing("Location permission is unavailable. Sharing has been stopped.");
          } else {
            const message = document.getElementById("ybDriverLocationMessage");
            if (message) message.textContent = "Background GPS temporarily unavailable. Check device location permission and try again.";
          }
          return;
        }
        if (!location || !Number.isFinite(Number(location.latitude)) || !Number.isFinite(Number(location.longitude))) return;
        void persistPosition({
          coords: {
            latitude: Number(location.latitude),
            longitude: Number(location.longitude),
            accuracy: Number.isFinite(Number(location.accuracy)) ? Number(location.accuracy) : null
          }
        }, session);
      });
      if (!sharing || session !== sharingSession) {
        await plugin.removeWatcher({ id: watcherId });
        return;
      }
      nativeWatcherId = watcherId;
      const message = document.getElementById("ybDriverLocationMessage");
      if (message) message.textContent = "Background location is active for this trip. Android will show a persistent YESBOSS location notification while sharing.";
    } catch (error) {
      console.error("YESBOSS native background location start:", error);
      stopSharing("Could not start background GPS. Check location and notification permissions, then try again.");
    } finally {
      nativeWatcherStarting = false;
    }
  }

  async function startSharing() {
    if(!canUse() || sharing) return;
    const select=document.getElementById("ybDriverLocationBooking");
    const message=document.getElementById("ybDriverLocationMessage");
    if(!selectedBookingId || !select?.value) {
      if(message) message.textContent="Choose an active trip first.";
      return;
    }
    const isNative = !!window.Capacitor?.isNativePlatform?.();
    const hasNativeLocation = isNative && !!window.YESBOSSBackgroundGeolocation?.addWatcher;
    if(!navigator.geolocation && !hasNativeLocation) {
      if(message) message.textContent="This device does not provide location services to the app.";
      return;
    }
    selectedBookingId=select.value;
    sharing=true;const session=++sharingSession;lastSentAt=0;lastPoint=null;
    document.getElementById("ybDriverLocationStart").disabled=true;
    document.getElementById("ybDriverLocationStop").disabled=false;
    const state=document.getElementById("ybDriverLocationState");
    if(state){state.textContent="STARTING";state.classList.add("is-sharing");}
    if(message) message.textContent="Waiting for your device GPS permission and first location…";
    if (hasNativeLocation) {
      void startNativeBackgroundWatcher(session);
      return;
    }
    watchId=navigator.geolocation.watchPosition(
      position=>persistPosition(position,session),
      error=>{
        console.warn("YESBOSS geolocation:",error);
        stopSharing(error.code===1?"Location permission was denied. Enable permission only if you want to share this trip.":"GPS unavailable. Sharing has been stopped.");
      },
      {enableHighAccuracy:true,maximumAge:10000,timeout:20000}
    );
    locationRefreshTimer = window.setInterval(() => requestCurrentPosition(session), 30000);
  }

  async function stopSharing(reason) {
    const wasSharing=sharing;
    const bookingId=selectedBookingId;
    sharing=false;
    sharingSession++;
    if(nativeWatcherId !== null && window.YESBOSSBackgroundGeolocation?.removeWatcher) {
      const watcherId = nativeWatcherId;
      nativeWatcherId = null;
      void window.YESBOSSBackgroundGeolocation.removeWatcher({id:watcherId}).catch(error => {
        console.warn("YESBOSS native GPS watcher stop:", error);
      });
    }
    if(watchId!==null && navigator.geolocation) navigator.geolocation.clearWatch(watchId);
    watchId=null;
    if(locationRefreshTimer!==null) window.clearInterval(locationRefreshTimer);
    locationRefreshTimer=null;
    refreshingGps=false;
    const start=document.getElementById("ybDriverLocationStart");
    const stop=document.getElementById("ybDriverLocationStop");
    const state=document.getElementById("ybDriverLocationState");
    if(start) start.disabled=false;
    if(stop) stop.disabled=true;
    if(state){state.textContent="OFF";state.classList.remove("is-sharing");}
    const message=document.getElementById("ybDriverLocationMessage");
    if(message) message.textContent=reason||"Location sharing is off.";
    if(wasSharing && selectedBookingId && canUse()) {
      try {
        const {error}=await db.from("driver_live_locations")
          .update({sharing_active:false,recorded_at:new Date().toISOString()})
          .eq("driver_user_id",currentUser.id).eq("booking_id",bookingId);
        if(error) console.warn("YESBOSS location stop update:",error);
      } catch(error) { console.warn("YESBOSS location stop could not be confirmed:",error); }
    }
  }

  function boot() {
    if(install()) return;
    const observer=new MutationObserver(()=>{if(install())observer.disconnect();});
    observer.observe(document.body,{childList:true,subtree:true});
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot,{once:true});
  else boot();
})();

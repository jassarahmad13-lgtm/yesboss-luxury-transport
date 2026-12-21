
const SUPABASE_URL = "https://dotrvdjesmwsmokyzszp.supabase.co";
const SUPABASE_KEY = "sb_publishable_HX8WxtUnOkYA6RPo8o0YyA_tVcFKLCY";

if (!window.supabase || typeof window.supabase.createClient !== "function") {
  console.error("YESBOSS_STARTUP_SDK_MISSING");
  document.body.innerHTML = `
    <main style="min-height:100vh;display:grid;place-items:center;padding:24px;background:#071522;color:#edf3f7;font:16px system-ui,sans-serif;text-align:center">
      <section style="max-width:440px;padding:28px;border:1px solid #d8bd86;border-radius:18px;background:#10263a">
        <h1 style="color:#e9bd62">YESBOSS</h1>
        <h2>Secure connection could not start</h2>
        <p>The sign-in service library did not load. Check your internet connection, then retry. Your account and password have not been changed.</p>
        <button type="button" onclick="location.reload()" style="padding:13px 22px;border:0;border-radius:10px;background:#e9bd62;color:#071522;font-weight:800">RETRY</button>
      </section>
    </main>`;
  console.error("YESBOSS startup blocked: Supabase JavaScript SDK is unavailable.");
  throw new Error("Supabase JavaScript SDK failed to load; application startup stopped safely.");
}

console.log("YESBOSS_STARTUP_SDK_READY");
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
if (window.__yesbossStartup) window.__yesbossStartup.stage = "sdk-ready";

let yesbossPushReady = false;
let yesbossPushActiveUserId = null;
let yesbossPushLastToken = localStorage.getItem("yesboss_fcm_token") || null;

async function saveYesbossPushTokenForUser(userId, token) {
  if (!userId || !token) return;
  // Register through a narrowly scoped SECURITY DEFINER RPC so a shared phone
  // can transfer its unique FCM token between Office and Driver accounts.
  const { error } = await db.rpc("yesboss_register_push_device_token", {
    p_device_id: getPushDeviceId(),
    p_fcm_token: token,
    p_platform: "android"
  });
  if (error) console.error("YESBOSS push token save failed:", error.message);
}

function getPushDeviceId() {
  const key = "yesboss_push_device_id";
  let id = localStorage.getItem(key);
  if (!id) {
    id = (window.crypto && typeof window.crypto.randomUUID === "function")
      ? window.crypto.randomUUID()
      : "yb-push-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
    localStorage.setItem(key, id);
  }
  return id;
}

async function openYesbossBookingFromPush(data = {}) {
  const bookingId = String(data.booking_id || "");
  const bookingReference = String(data.booking_reference || "");
  if (currentProfile?.role === "driver") {
    const search = document.getElementById("myTripSearch");
    if (search && bookingReference) search.value = bookingReference;
    if (typeof loadDriverBookings === "function") await loadDriverBookings();
    return;
  }
  if (bookingId && document.getElementById("bookingDetails") &&
      typeof showBookingDetails === "function") {
    await showBookingDetails(bookingId);
  }
}

function showYesbossPushToast(notification = {}) {
  const data = notification?.data || {};
  const title = String(notification?.title || notification?.notification?.title || "YESBOSS Update");
  const body = String(notification?.body || notification?.notification?.body || "A booking has been updated.");
  let toast = document.getElementById("yesbossPushToast");
  if (!toast) {
    if (!document.getElementById("yesbossPushToastStyles")) {
      const style = document.createElement("style");
      style.id = "yesbossPushToastStyles";
      style.textContent = `
        #yesbossPushToast{position:fixed;z-index:10050;left:16px;right:16px;top:calc(14px + env(safe-area-inset-top));max-width:520px;margin:0 auto;display:flex;gap:12px;align-items:flex-start;padding:15px 16px;border:1px solid rgba(216,189,134,.55);border-radius:16px;background:#10263a;color:#f5f7fa;box-shadow:0 16px 44px rgba(0,0,0,.42);font:14px/1.45 system-ui,sans-serif}
        #yesbossPushToast .yb-push-copy{min-width:0;flex:1}
        #yesbossPushToast .yb-push-title{display:block;color:#d8bd86;font-weight:800;margin-bottom:3px}
        #yesbossPushToast .yb-push-body{display:block;overflow-wrap:anywhere}
        #yesbossPushToast .yb-push-open{margin-top:9px;border:0;border-radius:9px;padding:8px 13px;background:#d8bd86;color:#071522;font-weight:800}
        #yesbossPushToast .yb-push-close{border:0;background:transparent;color:#dce7ef;font-size:22px;line-height:1;padding:0 2px}
        @media(max-width:480px){#yesbossPushToast{left:10px;right:10px;top:calc(10px + env(safe-area-inset-top));padding:13px}}
      `;
      document.head.appendChild(style);
    }
    toast = document.createElement("section");
    toast.id = "yesbossPushToast";
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    const copy = document.createElement("div");
    copy.className = "yb-push-copy";
    const heading = document.createElement("strong");
    heading.className = "yb-push-title";
    const message = document.createElement("span");
    message.className = "yb-push-body";
    const open = document.createElement("button");
    open.className = "yb-push-open";
    open.type = "button";
    open.textContent = "OPEN BOOKING";
    const close = document.createElement("button");
    close.className = "yb-push-close";
    close.type = "button";
    close.setAttribute("aria-label", "Dismiss notification");
    close.textContent = "×";
    open.addEventListener("click", async () => {
      hideYesbossPushToast();
      await openYesbossBookingFromPush(data);
    });
    close.addEventListener("click", hideYesbossPushToast);
    copy.append(heading, message, open);
    toast.append(copy, close);
    document.body.appendChild(toast);
  }
  toast.querySelector(".yb-push-title").textContent = title;
  toast.querySelector(".yb-push-body").textContent = body;
  const openButton = toast.querySelector(".yb-push-open");
  openButton.style.display = data.booking_id || data.booking_reference ? "inline-block" : "none";
  if (window.yesbossPushToastTimer) window.clearTimeout(window.yesbossPushToastTimer);
  window.yesbossPushToastTimer = window.setTimeout(hideYesbossPushToast, 10000);
}

// Prime audio after the first real user interaction so foreground push alerts can sound on mobile.
let yesbossNotificationAudioContext = null;
function primeYesbossNotificationAudio() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;
  try {
    if (!yesbossNotificationAudioContext) yesbossNotificationAudioContext = new AudioContextClass();
    if (yesbossNotificationAudioContext.state === "suspended") {
      yesbossNotificationAudioContext.resume().catch(() => {});
    }
  } catch (error) {
    console.warn("YESBOSS notification audio is unavailable:", error);
  }
}
document.addEventListener("pointerdown", primeYesbossNotificationAudio, { once: true, passive: true });

function playYesbossNotificationSound() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;
  try {
    if (!yesbossNotificationAudioContext) yesbossNotificationAudioContext = new AudioContextClass();
    const context = yesbossNotificationAudioContext;
    if (context.state === "suspended") context.resume().catch(() => {});
    if (context.state !== "running") return;
    const now = context.currentTime;
    [880, 1174].forEach((frequency, index) => {
      const start = now + index * 0.16;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.16, start + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.14);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.15);
    });
  } catch (error) {
    console.warn("YESBOSS foreground notification sound failed:", error);
  }
}

function hideYesbossPushToast() {
  const toast = document.getElementById("yesbossPushToast");
  if (toast) toast.remove();
  if (window.yesbossPushToastTimer) {
    window.clearTimeout(window.yesbossPushToastTimer);
    window.yesbossPushToastTimer = null;
  }
}

async function registerYesbossPushNotifications(user, role) {
  // Do not invoke the native Firebase plugin unless this APK was built with
  // its matching google-services.json. On Android, FirebaseApp.getInstance()
  // can terminate the native process when the default app is not configured.
  if (window.__YESBOSS_FIREBASE_CONFIGURED !== true) {
    console.info("YESBOSS push notifications skipped: Firebase is not configured for this build.");
    return;
  }
  const plugin = window.Capacitor?.Plugins?.PushNotifications;
  const isNative = !!window.Capacitor?.isNativePlatform?.();
  if (!isNative || !plugin || !user?.id) return;

  // The same physical phone can be used by different staff/driver accounts.
  // Keep the registration callback bound to the currently signed-in account.
  yesbossPushActiveUserId = user.id;
  // Reuse this phone's last known FCM token immediately after an account switch.
  // The native registration callback may not fire again when the plugin is already initialized.
  if (yesbossPushLastToken) {
    await saveYesbossPushTokenForUser(user.id, yesbossPushLastToken);
  }
  if (yesbossPushReady) {
    try {
      await plugin.register();
    } catch (error) {
      console.error("YESBOSS push re-registration failed:", error);
    }
    return;
  }

  try {
    await plugin.addListener("registration", async (tokenResult) => {
      const token = tokenResult?.value || tokenResult?.token;
      if (!token) return;
      yesbossPushLastToken = token;
      try { localStorage.setItem("yesboss_fcm_token", token); } catch (storageError) {
        console.warn("YESBOSS could not cache the FCM token for account switching:", storageError);
      }
      const targetUserId = yesbossPushActiveUserId;
      if (!targetUserId) return;
      await saveYesbossPushTokenForUser(targetUserId, token);
    });

    await plugin.addListener("registrationError", (error) => {
      console.error("YESBOSS push registration failed:", error);
    });

    await plugin.addListener("pushNotificationReceived", (notification) => {
      window.dispatchEvent(new CustomEvent("yesboss:push-received", { detail: notification }));
      playYesbossNotificationSound();
      showYesbossPushToast(notification);
    });

    await plugin.addListener("pushNotificationActionPerformed", async (action) => {
      const data = action?.notification?.data || {};
      await openYesbossBookingFromPush(data);
    });

    if (role === "android" || role === "driver" || role === "admin" || role === "manager" || role === "staff") {
      try {
        await plugin.createChannel({
          id: "yesboss-bookings",
          name: "YESBOSS Bookings",
          description: "New bookings and trip status updates",
          importance: 5,
          sound: "default",
          vibration: true
        });
      } catch (channelError) {
        console.warn("YESBOSS notification channel setup:", channelError);
      }
    }

    let permission = await plugin.checkPermissions();
    if (permission.receive !== "granted") {
      permission = await plugin.requestPermissions();
    }
    if (permission.receive !== "granted") {
      console.warn("YESBOSS notifications are disabled by the device user.");
      return;
    }

    await plugin.register();
    yesbossPushReady = true;
  } catch (error) {
    console.error("YESBOSS push setup failed:", error);
  }
}

let currentUser = null;
let currentProfile = null;
let selectedLoginRole = "office";
let activeDrivers = [];
let bulkParsedBookings = [];
let pendingWhatsAppImportIds = [];
let driverLocationWatchId = null;
let driverBackgroundWatcherId = null;
let activeLocationBookingId = null;
let isPasswordRecovery = false;
let dailyScheduleBookings = [];
let dailyScheduleFilter = "all";

function yesbossDubaiPickupTimestamp(booking) {
  if (!booking?.booking_date || !booking?.pickup_time) return NaN;
  const time = String(booking.pickup_time).trim().slice(0, 8);
  const value = new Date(String(booking.booking_date) + "T" + time + "+04:00").getTime();
  return Number.isFinite(value) ? value : NaN;
}

function getYesbossDispatchHealth(bookings, now = new Date()) {
  const active = (bookings || []).filter(b => !["completed", "cancelled"].includes(String(b.status || "").toLowerCase()));
  const nowDate = now instanceof Date ? now : new Date(now);
  const nowMs = nowDate.getTime();
  const todayDubai = Number.isFinite(nowMs) ? nowDate.toLocaleDateString("en-CA", { timeZone: "Asia/Dubai" }) : "";
  let overdue = 0, dueSoon = 0;
  active.forEach(booking => {
    const pickup = yesbossDubaiPickupTimestamp(booking);
    if (!Number.isFinite(pickup) || !Number.isFinite(nowMs)) return;
    if (booking.booking_date === todayDubai && pickup <= nowMs - 15 * 60 * 1000) overdue++;
    else if (booking.booking_date === todayDubai && pickup >= nowMs && pickup <= nowMs + 60 * 60 * 1000) dueSoon++;
  });
  return {
    total: (bookings || []).length,
    active: active.length,
    unassigned: active.filter(b => !b.assigned_driver).length,
    missingVehicle: active.filter(b => !b.assigned_vehicle_id).length,
    overdue,
    dueSoon,
    assigned: active.filter(b => !!b.assigned_driver).length
  };
}

function filterYesbossDispatchBookings(bookings, filter, now = new Date()) {
  const active = (bookings || []).filter(b => !["completed", "cancelled"].includes(String(b.status || "").toLowerCase()));
  const nowDate = now instanceof Date ? now : new Date(now);
  const nowMs = nowDate.getTime();
  const todayDubai = Number.isFinite(nowMs) ? nowDate.toLocaleDateString("en-CA", { timeZone: "Asia/Dubai" }) : "";
  if (filter === "unassigned") return active.filter(b => !b.assigned_driver);
  if (filter === "missing-vehicle") return active.filter(b => !b.assigned_vehicle_id);
  if (filter === "at-risk") return active.filter(b => {
    const pickup = yesbossDubaiPickupTimestamp(b);
    return b.booking_date === todayDubai && Number.isFinite(pickup) && Number.isFinite(nowMs) && pickup <= nowMs - 15 * 60 * 1000;
  });
  return bookings || [];
}

function filterDailySchedule(filter) {
  dailyScheduleFilter = filter || "all";
  renderDailyScheduleRows();
}

function renderDailyScheduleRows() {
  const rows = document.getElementById("dailyScheduleRows");
  if (!rows) return;
  const visible = filterYesbossDispatchBookings(dailyScheduleBookings, dailyScheduleFilter);
  if (!visible.length) {
    rows.innerHTML = '<tr><td colspan="9">No bookings match this dispatch filter.</td></tr>';
    return;
  }
  rows.innerHTML = visible.map(b => '<tr><td>' + escapeText(b.pickup_time || "—") +
    '</td><td>' + escapeText(b.booking_reference || "—") +
    '</td><td>' + escapeText(b.guest_name || b.customer_name || "—") +
    '</td><td>' + escapeText(b.trip_type || "—") +
    '</td><td>' + escapeText(b.pickup_location || "—") +
    '</td><td>' + escapeText(b.assigned_driver ? (b._dispatchDriverName || "Assigned") : "Unassigned") +
    '</td><td>' + escapeText(b.assigned_vehicle_id ? (b._dispatchVehicleLabel || b.required_vehicle_type || "Vehicle assigned") : (b.required_vehicle_type || "—") + " · Unassigned") +
    '</td><td class="status">' + escapeText(b.status || "—") +
    '</td><td><button type="button" data-schedule-booking="' + escapeText(b.id) + '">VIEW</button>' +
    (!b.assigned_driver && !["completed","cancelled"].includes(String(b.status||"").toLowerCase()) ? ' <button type="button" class="secondary" data-smart-dispatch="' + escapeText(b.id) + '">SUGGEST & ASSIGN</button>' : "") +
    '</td></tr>').join("");
  rows.querySelectorAll("[data-schedule-booking]").forEach(button => {
    button.addEventListener("click", () => showBookingDetails(button.getAttribute("data-schedule-booking")));
  });
  rows.querySelectorAll("[data-smart-dispatch]").forEach(button => {
    button.addEventListener("click", async () => {
      button.disabled = true;
      button.textContent = "CHECKING...";
      try { await suggestAndAssignDriver(button.getAttribute("data-smart-dispatch")); }
      finally { button.disabled = false; button.textContent = "SUGGEST & ASSIGN"; }
    });
  });
}

function renderYesbossDispatchHealth(bookings) {
  const health = getYesbossDispatchHealth(bookings);
  const set = (id, value) => { const node = document.getElementById(id); if (node) node.textContent = String(value); };
  set("dispatchHealthTotal", health.total);
  set("dispatchHealthUnassigned", health.unassigned);
  set("dispatchHealthOverdue", health.overdue);
  set("dispatchHealthDueSoon", health.dueSoon);
  set("dispatchHealthMissingVehicle", health.missingVehicle);
  set("dispatchHealthAssigned", health.assigned);
  const note = document.getElementById("dispatchHealthSummary");
  if (note) {
    const alerts = [];
    if (health.overdue) alerts.push(health.overdue + " pickup(s) overdue by 15+ minutes");
    if (health.unassigned) alerts.push(health.unassigned + " active booking(s) need a driver");
    if (health.missingVehicle) alerts.push(health.missingVehicle + " active booking(s) need a vehicle");
    note.textContent = alerts.length ? "Attention required: " + alerts.join(" · ") + "." : "No dispatch exceptions detected in this date's bookings.";
  }
}

const recoveryHashParams = new URLSearchParams(
  window.location.hash.replace(/^#/, "")
);

const recoverySearchParams = new URLSearchParams(
  window.location.search
);

isPasswordRecovery =
  recoveryHashParams.get("type") === "recovery" ||
  recoverySearchParams.get("type") === "recovery" ||
  recoverySearchParams.has("code") ||
  recoverySearchParams.has("token_hash");

db.auth.onAuthStateChange((event) => {
  if (event === "PASSWORD_RECOVERY") {
    isPasswordRecovery = true;
    appStyles();
    showResetForm();
  }
});

document.addEventListener("DOMContentLoaded", async () => {
  if (window.__yesbossStartup) window.__yesbossStartup.stage = "app-dom-initializing";
  appStyles();

  // Keep the installable app shell fresh; authentication and Supabase data stay network-only.
  if ("serviceWorker" in navigator && window.isSecureContext) {
    navigator.serviceWorker.register("/service-worker.js", { updateViaCache: "none" }).then((registration) => registration.update()).catch((error) => {
      console.warn("YESBOSS offline shell registration failed:", error);
    });
  }

  if (isPasswordRecovery) {
    showResetForm();
    return;
  }

  const { data: { session }, error } = await db.auth.getSession();

  if (isPasswordRecovery) {
    showResetForm();
    return;
  }

  if (error) {
    showLogin(error.message);
    return;
  }

  if (session) {
    await loadUserProfile(session.user);
  } else {
    showLogin();
    showBrandExperience();
    if (window.__yesbossStartup) window.__yesbossStartup.stage = "login-rendered";
  }
  if (window.__yesbossStartup && window.__yesbossStartup.stage !== "login-rendered") {
    window.__yesbossStartup.stage = "app-ready";
  }
});


function appStyles() {
  if (document.getElementById("yesboss-styles-v4")) return;
  const style = document.createElement("style");
  style.id = "yesboss-styles-v4";
  style.textContent = `
    *{box-sizing:border-box}
    :root{color-scheme:dark;--yb-bg:#071522;--yb-panel:#10263a;--yb-gold:#d8bd86;--yb-silver:#dce7ef;--yb-accent:#77c7df}
    html{-webkit-text-size-adjust:100%;scroll-behavior:smooth}
    body{margin:0;min-height:100vh;min-height:100dvh;background:radial-gradient(ellipse at 50% -18%,#24445b 0%,#0c2031 46%,#06111d 100%);color:#edf3f7;font-family:Inter,system-ui,-apple-system,"Segoe UI",sans-serif;letter-spacing:.1px}
    .header{display:flex;flex-direction:column;align-items:center;gap:8px;padding:18px 14px 15px;background:linear-gradient(135deg,#050d16,#132b3c 55%,#07131f);border-bottom:1px solid rgba(216,189,134,.62);box-shadow:0 8px 28px #0004}
    .login-role-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px;margin:18px 0 22px}
    .login-role-option{min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;padding:13px 6px;background:#0a1a29;border:1px solid #3b5367;border-radius:14px;color:#eaf1f6;cursor:pointer}
    .login-role-option span{font-size:24px;color:var(--yb-gold)}
    .login-role-option strong{font-size:12px;text-align:center}
    .login-role-option small{font-size:10px;color:#a9bdcc;text-align:center;line-height:1.3}
    .login-role-option.active{border-color:var(--yb-gold);background:linear-gradient(145deg,#253b4b,#102436);box-shadow:0 0 0 1px #d8bd8630}
    @media(max-width:380px){.login-role-grid{gap:5px}.login-role-option{padding:10px 3px}.login-role-option strong{font-size:11px}.login-role-option small{font-size:9px}}
    .brand-home-button{border:0;background:transparent;padding:0;margin:0;min-height:0;color:inherit;cursor:pointer}
    .brand-home-button:focus-visible{outline:2px solid var(--yb-gold);outline-offset:5px}
    .yb-brand-experience{position:fixed;inset:0;z-index:100000;background:#030a12;display:grid;place-items:center;padding:16px;animation:ybFadeIn .35s ease}
    .yb-experience-scene{position:relative;overflow:hidden;width:min(100%,900px);min-height:min(680px,92vh);border:1px solid #b99b6155;border-radius:26px;background:radial-gradient(ellipse at 50% 25%,#28485b 0%,#102536 42%,#050d17 100%);display:grid;place-items:center;text-align:center}
    .yb-experience-glow{position:absolute;width:65vw;height:65vw;max-width:520px;max-height:520px;border-radius:50%;background:#d8bd8610;filter:blur(25px);animation:ybPulse 4s ease-in-out infinite}
    .yb-experience-copy{position:relative;z-index:3;padding:30px 18px 150px}
    .yb-experience-mark{width:min(250px,78vw);height:64px;margin:0 auto 24px;border:2px solid #d8bd86;border-radius:16px;display:grid;place-items:center;color:#f4f8fb;font:900 25px/1 system-ui,sans-serif;letter-spacing:4px;box-shadow:0 0 40px #d8bd8630}
    .yb-experience-copy h1{font-size:clamp(28px,6vw,52px);letter-spacing:3px;margin:12px 0;color:#f4ead5}
    .yb-experience-copy h1 span{color:#dfc28d}
    .yb-experience-copy>p:not(.eyebrow){color:#c0d0da;letter-spacing:3px}
    .yb-experience-copy button{margin-top:24px;min-width:180px}
    .yb-experience-close{position:absolute;right:16px;top:14px;z-index:5;background:#183348;color:#fff;border:1px solid #7890a0;font-size:25px;min-width:44px}
    .yb-experience-road{position:absolute;bottom:0;left:0;right:0;height:180px;background:linear-gradient(180deg,#142a38,#050a10);clip-path:polygon(35% 0,65% 0,100% 100%,0 100%)}
    .yb-road-lines{position:absolute;left:49%;top:35px;width:3px;height:145px;background:repeating-linear-gradient(to bottom,#d8bd86 0 22px,transparent 22px 42px);opacity:.8;animation:ybRoadMove 1.2s linear infinite}
    .yb-experience-car{position:absolute;z-index:2;bottom:74px;left:50%;width:230px;height:62px;transform:translateX(-50%);border:1px solid #d8bd86;border-radius:55px 70px 18px 18px;background:linear-gradient(160deg,#d7e0e5,#5f7481 45%,#162a38 80%);box-shadow:0 14px 36px #000b;animation:ybCarArrive 2.4s cubic-bezier(.2,.7,.2,1) both}
    .yb-car-window{position:absolute;left:56px;top:7px;width:115px;height:25px;border-radius:50px 55px 5px 5px;background:linear-gradient(120deg,#a9c1ce,#172e40);border:1px solid #d6c18e}
    .yb-car-wheel{position:absolute;bottom:-10px;width:34px;height:34px;border-radius:50%;background:#080d12;border:5px solid #778894}
    .yb-car-wheel.one{left:34px}.yb-car-wheel.two{right:34px}
    @keyframes ybFadeIn{from{opacity:0}to{opacity:1}}@keyframes ybPulse{50%{transform:scale(1.12);opacity:.55}}@keyframes ybRoadMove{to{background-position:0 42px}}@keyframes ybCarArrive{from{transform:translate(-50%,70px);opacity:0}to{transform:translate(-50%,0);opacity:1}}
    .yb-postlogin{background:#030a12}.yb-cinematic-scene{background:linear-gradient(180deg,#173449,#0b1d2d 53%,#050b12);isolation:isolate}
    .yb-cinematic-horizon{position:absolute;inset:12% 0 35%;background:radial-gradient(ellipse at 50% 75%,#d8bd8628,transparent 58%);animation:ybHorizon 5s ease-in-out infinite alternate}
    .yb-cinematic-road{position:absolute;bottom:-2px;left:0;right:0;height:48%;background:linear-gradient(180deg,#172a36,#03070c);clip-path:polygon(40% 0,60% 0,100% 100%,0 100%);overflow:hidden}
    .yb-cinematic-road i{position:absolute;left:50%;width:4px;height:35%;background:#e7d3a1;transform:translateX(-50%);animation:ybRoadDash 1.1s linear infinite}
    .yb-cinematic-road i:nth-child(1){top:8%}.yb-cinematic-road i:nth-child(2){top:48%;animation-delay:-.35s}.yb-cinematic-road i:nth-child(3){top:88%;animation-delay:-.7s}
    .yb-fleet-car{position:absolute;z-index:2;bottom:18%;left:50%;border-radius:60% 55% 18% 18%;transform:translateX(-50%);box-shadow:0 18px 35px #000a}
    .yb-fleet-car-front{width:min(46vw,300px);height:80px;background:linear-gradient(155deg,#edf1f0,#788995 45%,#172a38 82%);border:1px solid #d8bd86;animation:ybFleetArrive 2s cubic-bezier(.16,.7,.2,1) both}
    .yb-fleet-car-front span{position:absolute;left:24%;top:8px;width:52%;height:29px;border-radius:60% 60% 8px 8px;background:linear-gradient(110deg,#b9d0d9,#172d40);border:1px solid #d7c18e}
    .yb-fleet-car-front i,.yb-fleet-car-front b{position:absolute;bottom:-9px;width:34px;height:34px;border:5px solid #82919a;border-radius:50%;background:#080d12}
    .yb-fleet-car-front i{left:13%}.yb-fleet-car-front b{right:13%}
    .yb-fleet-car-back{width:min(36vw,235px);height:56px;bottom:25%;left:23%;opacity:.55;background:linear-gradient(150deg,#c6d1d6,#314b5d);animation:ybFleetBack 3s ease-out both}
    .yb-cinematic-copy{position:relative;z-index:4;text-align:center;padding:55px 18px 210px}
    .yb-cinematic-copy h1{font:700 clamp(36px,8vw,68px) Georgia,serif;letter-spacing:8px;margin:8px 0;color:#f2e6cc}.yb-cinematic-copy h1 span{color:#d8bd86}
    .yb-role-line{color:#f1d9a9;font-size:clamp(14px,3vw,20px);letter-spacing:3px;font-weight:800;margin:18px 0 8px}
    .yb-role-tagline{color:#c7d5de;letter-spacing:2px;font-size:12px}.yb-cinematic-copy small{display:block;color:#a8bbc8;letter-spacing:2px;margin-top:18px}
    .yb-skip-intro{position:absolute;z-index:8;right:18px;top:18px;background:#10283acc;border:1px solid #d8bd8670;color:#f1e4c8;font-size:11px;min-height:38px}
    .yb-intro-progress{position:absolute;z-index:8;bottom:0;left:0;right:0;height:3px;background:#ffffff18}.yb-intro-progress i{display:block;width:100%;height:100%;background:#d8bd86;transform-origin:left;animation:ybIntroProgress 12s linear forwards}
    @keyframes ybHorizon{to{opacity:.45;transform:scale(1.1)}}@keyframes ybRoadDash{to{transform:translate(0,150px)}}@keyframes ybFleetArrive{from{transform:translate(-50%,80px) scale(.7);opacity:0}to{transform:translate(-50%,0) scale(1);opacity:1}}@keyframes ybFleetBack{from{transform:translateX(-70px);opacity:0}to{transform:translateX(0);opacity:.55}}@keyframes ybIntroProgress{to{transform:scaleX(0)}}


    .brand-lockup{display:flex;align-items:center;gap:12px}
    .brand-mark{width:46px;height:46px;border:1.5px solid var(--yb-gold);border-radius:14px 5px 14px 5px;display:grid;place-items:center;position:relative;background:linear-gradient(145deg,#1b3a50,#091724);box-shadow:0 5px 20px #0005,inset 0 0 15px #d8bd861c}
    .brand-mark span{font-family:Georgia,serif;font-size:29px;font-weight:700;line-height:1;color:var(--yb-gold);transform:translateY(-1px)}
    .brand-mark i{position:absolute;width:19px;height:1px;background:var(--yb-accent);bottom:8px;right:7px;transform:rotate(-35deg)}
    .brand-copy h1{margin:0;color:#f1e4c8;font-size:23px;letter-spacing:3px;font-weight:750}
    .brand-copy p{margin:3px 0 0;color:#b8c8d4;font-size:9px;letter-spacing:2px}
    .brand-tagline{color:#9eb3c2;font-size:9px;letter-spacing:1.7px;text-align:center}
    .container{width:min(100%,1180px);margin:16px auto;padding:12px 15px 32px}
    .card{background:linear-gradient(145deg,rgba(20,46,66,.98),rgba(10,28,43,.99));border:1px solid rgba(164,190,205,.17);border-radius:18px;padding:19px;margin-bottom:15px;box-shadow:0 12px 30px #0003;min-width:0}
    h2,h3,.card h2,.card h3{color:#e7d5ad;letter-spacing:.2px}
    .eyebrow{color:#9fc5d4;font-size:10px;letter-spacing:2px;font-weight:700}
    .muted{color:#b4c4cf;font-size:13px}
    label{display:block;color:#d7e1e8;font-size:13px;margin-top:7px}
    input,select,textarea{width:100%;min-height:46px;padding:12px;margin:7px 0 13px;background:#081724;border:1px solid #40596a;border-radius:11px;color:#f4f7f9;font:inherit;font-size:16px}
    input:focus,select:focus,textarea:focus{outline:none;border-color:var(--yb-accent);box-shadow:0 0 0 3px #77c7df20}
    button{min-height:46px;padding:11px 15px;margin:4px 2px;background:linear-gradient(135deg,#e4d0a4,#b99b61);color:#142331;border:0;border-radius:11px;font:inherit;font-size:14px;font-weight:750;cursor:pointer;touch-action:manipulation}
    button.secondary{background:linear-gradient(135deg,#29465a,#1b3447);color:#e6edf2;border:1px solid #526b7c}
    button:disabled{opacity:.5;cursor:not-allowed}
    button:focus-visible{outline:3px solid var(--yb-accent);outline-offset:2px}
    .full{width:100%}
    .topline{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px}
    .stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:12px;margin-bottom:18px}
    .stat{background:linear-gradient(145deg,#18384e,#10283b);border:1px solid rgba(216,189,134,.28);border-radius:15px;padding:16px;min-width:0}
    .stat span{color:#b4c4cf;font-size:13px}
    .stat strong{display:block;color:#e5d2a8;font-size:27px;margin-top:8px;overflow-wrap:anywhere}
    .quick-nav{display:flex;gap:8px;overflow-x:auto;padding:3px 1px 12px;margin:0 0 12px;scrollbar-width:thin}
    .quick-nav button{flex:0 0 auto;min-height:42px;padding:9px 13px;font-size:12px;white-space:nowrap}
    .table-wrap{max-width:100%;overflow-x:auto;-webkit-overflow-scrolling:touch}
    table{width:100%;border-collapse:collapse;min-width:620px}
    th,td{padding:11px;border-bottom:1px solid #344c5d;text-align:left;font-size:13px}
    th{background:#142d40;color:#e7d5ad}
    td{color:#e0e6eb}
    .status{font-weight:700;color:#f0d18a;text-transform:capitalize}
    .message{background:#77c7df12;border-left:3px solid var(--yb-accent);border-radius:7px;padding:10px 12px;color:#dbeaf2;overflow-wrap:anywhere}
    .empty-state{text-align:center;padding:28px 16px;color:#d9e4eb;background:#0b1c2a;border:1px dashed #526b7c;border-radius:14px}
    .empty-state p{color:#aebfca;margin-bottom:0}
    .driver-welcome{border-color:#d8bd8655}
    .driver-category-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:0 0 14px}
    .driver-category-grid button{display:grid;grid-template-columns:38px 1fr;grid-template-rows:auto auto;align-items:center;text-align:left;gap:2px 10px;min-height:76px;margin:0;padding:12px;background:linear-gradient(120deg,#17364c,#0d2233);border:1px solid #476175;color:#eaf0f4}
    .driver-category-grid button>span{grid-row:1/3;font-size:24px;color:#e0c48f}
    .driver-category-grid button strong{font-size:13px}
    .driver-category-grid button small{font-size:10px;color:#aec1ce;font-weight:400}
    .driver-tools-row{display:flex;gap:8px;margin-bottom:12px}
    .driver-tools-row input{flex:1;min-width:0;margin:0}
    .driver-tools-row button{margin:0}
    @media(max-width:700px){.driver-category-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.driver-tools-row button{padding:8px;font-size:11px}}

    .driver-nav{margin-bottom:14px}
    #bookingFormCard{scroll-margin-top:12px}
    #yesbossNotificationHost{position:fixed;top:12px;right:12px;z-index:99999;width:min(360px,calc(100vw - 24px))}
    .yesboss-toast{backdrop-filter:blur(14px);background:rgba(27,43,55,.96);border:1px solid var(--yb-gold);border-radius:10px;padding:14px;margin-bottom:9px;box-shadow:0 8px 28px #0008;color:#fff}
    @media(max-width:700px){.container{margin:8px auto;padding:9px 10px 28px}.card{padding:15px;margin-bottom:12px}.topline{align-items:stretch;flex-direction:column;gap:8px}.topline>*,.topline button{width:100%}.stats{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.stat{padding:12px}.stat strong{font-size:clamp(21px,6vw,27px)}.quick-nav{margin-left:-2px;margin-right:-2px}.quick-nav button{min-height:44px}.brand-copy h1{font-size:21px}.brand-mark{width:42px;height:42px}th,td{white-space:nowrap;padding:9px}.header{padding-top:max(16px,env(safe-area-inset-top))}}
    @media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}*,*:before,*:after{transition:none!important;animation:none!important}}

    /* YESBOSS 2026 premium graphite + electric blue design system */
    :root{color-scheme:dark;--yb-bg:#101820;--yb-panel:#1b2732;--yb-panel2:#243441;--yb-line:#405463;--yb-accent:#38bdf8;--yb-accent-soft:#7dd3fc;--yb-gold:#38bdf8}
    html,body{background:#101820!important;color:#f4f7fa!important}
    body{background:radial-gradient(ellipse at 50% -12%,#344b5b 0%,#1b2b38 43%,#101820 100%)!important;font-family:Inter,system-ui,-apple-system,"Segoe UI",sans-serif}
    .header{position:relative;display:flex;flex-direction:row;justify-content:space-between;align-items:center;gap:16px;padding:16px clamp(14px,4vw,42px)!important;background:linear-gradient(110deg,#101820 0%,#243441 58%,#17232e 100%)!important;border-bottom:1px solid #38bdf866!important;box-shadow:0 10px 32px #0005!important}
    .brand-lockup{display:flex;align-items:center;gap:13px;text-align:left}
    .brand-mark{width:52px;height:52px;border:1.5px solid #e9bd62!important;border-radius:16px 6px 16px 6px;background:linear-gradient(145deg,#17365c,#06152a)!important;box-shadow:0 0 24px #d6aa5033!important}
    .brand-mark span{color:#f2c66d!important;font-size:22px!important;letter-spacing:-2px;font-family:Arial,sans-serif!important;font-weight:900!important}
    .brand-mark i{background:#e9bd62!important}
    .brand-copy h1{color:#f4f8fb!important;letter-spacing:3.4px!important;font-size:24px}
    .brand-copy p{color:#9fb8c8!important;letter-spacing:2px!important}
    .brand-tagline{color:#9db4c2!important;text-align:right;font-size:10px;letter-spacing:1.8px}
    .container{width:min(100%,1240px)!important;margin:22px auto!important;padding:14px clamp(12px,2.4vw,26px) 40px!important}
    .card{background:linear-gradient(145deg,rgba(36,52,65,.96),rgba(24,36,47,.98))!important;border:1px solid #8aa3b522!important;border-radius:20px!important;padding:clamp(17px,2.3vw,26px)!important;box-shadow:0 14px 36px #0003!important;backdrop-filter:blur(14px)}
    h2,h3,.card h2,.card h3{color:#eaf6fc!important}
    .eyebrow{color:#7dd3fc!important;letter-spacing:2.2px!important}
    .muted,.card .muted{color:#b2c2cc!important}
    label{color:#dce8ef!important}
    input,select,textarea{background:#101b24!important;border:1px solid #526978!important;border-radius:12px!important;color:#f6f9fb!important}
    input:focus,select:focus,textarea:focus{border-color:#38bdf8!important;box-shadow:0 0 0 3px #38bdf822!important}
    input::placeholder,textarea::placeholder{color:#8295a2!important}
    button{background:linear-gradient(135deg,#7dd3fc,#159bd5)!important;color:#071923!important;border-radius:12px!important;box-shadow:0 5px 16px #0003!important}
    button.secondary{background:linear-gradient(135deg,#344b5b,#243441)!important;color:#edf6fa!important;border:1px solid #607b8b!important}
    button:hover:not(:disabled){filter:brightness(1.08);transform:translateY(-1px)}
    .login-role-option{background:linear-gradient(145deg,#243441,#17232e)!important;border:1px solid #526978!important;border-radius:16px!important}
    .login-role-option span{color:#7dd3fc!important}
    .login-role-option.active{border-color:#38bdf8!important;background:linear-gradient(145deg,#294b60,#1a3445)!important;box-shadow:0 0 0 1px #38bdf844,0 8px 24px #0003!important}
    .stat{background:linear-gradient(145deg,#2b4352,#1b2c38)!important;border:1px solid #38bdf844!important;border-radius:17px!important}
    .stat span{color:#b9c9d2!important}.stat strong{color:#7dd3fc!important}
    th{background:#263b49!important;color:#dff5ff!important}td{color:#e3edf2!important}
    .message{background:#38bdf812!important;border-left:3px solid #38bdf8!important}
    .empty-state{background:#172631!important;border-color:#526978!important}
    .yesboss-toast{background:#1b2b37f5!important;border-color:#38bdf8!important}
    .driver-category-grid button{background:linear-gradient(120deg,#29485b,#1a3445)!important;border-color:#557387!important}
    .driver-category-grid button>span{color:#7dd3fc!important}
    .yb-brand-experience{background:#07111a!important}
    .yb-experience-scene{width:min(100%,1080px)!important;min-height:min(700px,92dvh)!important;border:1px solid #38bdf866!important;border-radius:26px!important;background:#101820!important;box-shadow:0 28px 90px #000a!important}
    .yb-experience-copy h1,.yb-cinematic-copy h1{color:#f4f8fb!important}
    .yb-experience-copy h1 span,.yb-cinematic-copy h1 span{color:#7dd3fc!important}
    .yb-experience-mark{border-color:#38bdf8!important;color:#eaf8ff!important;box-shadow:0 0 36px #38bdf833!important}
    .yb-experience-copy>p:not(.eyebrow){color:#d2e3ec!important}
    .yb-experience-copy button{min-width:190px}
    .yb-experience-close,.yb-skip-intro{background:#1b2d3a!important;border:1px solid #38bdf8!important;color:#eaf8ff!important}
    .yb-role-line{color:#7dd3fc!important}
    .yb-role-tagline{color:#d3e1e9!important}
    .yb-intro-progress i{background:#38bdf8!important}
    .yb-real-car-media{position:absolute;inset:0;z-index:0;overflow:hidden;background:#101820}
    .yb-real-car-media:after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,#07111a55 0%,#07111a25 38%,#07111add 100%)}
    .yb-real-car-media img{width:100%;height:100%;object-fit:cover;object-position:center 55%;opacity:.88;filter:saturate(.82) contrast(1.08);animation:ybPhotoDrive 16s ease-in-out infinite alternate}
    .yb-real-car-media.yb-postlogin-media img{animation-duration:19s;object-position:center 60%;filter:saturate(.75) contrast(1.12) brightness(.82)}
    .yb-experience-copy,.yb-cinematic-copy{z-index:3;text-shadow:0 3px 18px #000b}
    .yb-experience-copy{padding-top:38px}
    .yb-cinematic-copy{padding-bottom:180px}
    .yb-experience-road,.yb-road-lines,.yb-experience-car,.yb-car-window,.yb-car-wheel,.yb-cinematic-road,.yb-cinematic-horizon,.yb-fleet-car{display:none!important}
    @keyframes ybPhotoDrive{from{transform:scale(1.02) translateX(-1.2%)}to{transform:scale(1.13) translateX(1.2%)}}
    @media(max-width:700px){.header{flex-direction:column!important;align-items:center!important;padding:14px 12px!important}.brand-tagline{text-align:center!important}.brand-lockup{justify-content:center}.container{margin:8px auto!important}.yb-experience-scene{min-height:88dvh!important}.yb-experience-copy{padding:24px 12px 110px}.yb-cinematic-copy{padding:45px 12px 150px}}
    @media(prefers-reduced-motion:reduce){.yb-real-car-media img{animation:none!important}}


    /* YESBOSS cinematic moving-car intro: CSS motion, no external video dependency. */
    .yb-motion-scene{display:none!important}
    .yb-real-car-media.yb-car-fallback .yb-motion-scene{display:block!important}
    .yb-motion-scene{position:absolute;inset:0;overflow:hidden;background:linear-gradient(180deg,#071b2c 0%,#174866 48%,#091724 100%)}
    .yb-motion-sky{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 44%,#7dd3fc42,transparent 48%),linear-gradient(180deg,#061522 0%,#174866 56%,#071522 100%);animation:ybSkyGlow 5s ease-in-out infinite alternate}
    .yb-motion-city{position:absolute;left:-5%;right:-5%;bottom:39%;height:35%;display:flex;align-items:flex-end;gap:2%;animation:ybCityDrift 13s linear infinite}
    .yb-motion-city i{display:block;flex:1;min-width:7%;height:65%;background:linear-gradient(180deg,#1d4259,#0a1b2b);border-top:2px solid #7dd3fc55;box-shadow:inset 0 0 20px #7dd3fc12}
    .yb-motion-city i:nth-child(2){height:90%}.yb-motion-city i:nth-child(3){height:72%}.yb-motion-city i:nth-child(4){height:100%}.yb-motion-city i:nth-child(5){height:80%}.yb-motion-city i:nth-child(6){height:93%}
    .yb-motion-city i:after{content:"";display:block;width:100%;height:100%;background:repeating-linear-gradient(90deg,transparent 0 12px,#7dd3fc24 12px 15px),repeating-linear-gradient(0deg,transparent 0 17px,#7dd3fc22 17px 20px)}
    .yb-motion-road{position:absolute;bottom:-4%;left:-15%;width:130%;height:52%;background:linear-gradient(180deg,#172b39,#02070d 90%);clip-path:polygon(39% 0,61% 0,100% 100%,0 100%)}
    .yb-motion-road b{position:absolute;left:50%;width:5px;height:24%;background:#dff7ff;box-shadow:0 0 15px #7dd3fc;transform:translateX(-50%);animation:ybRoadFlow .8s linear infinite}
    .yb-motion-road b:nth-child(1){top:3%}.yb-motion-road b:nth-child(2){top:38%;animation-delay:-.27s}.yb-motion-road b:nth-child(3){top:73%;animation-delay:-.54s}
    .yb-motion-car{position:absolute;z-index:2;left:50%;bottom:15%;width:min(66vw,430px);height:clamp(88px,17vw,142px);transform:translateX(-50%);border-radius:55% 55% 18% 18%;background:linear-gradient(155deg,#f5fbff 0%,#9db8c8 32%,#29475b 70%,#091724 100%);border:2px solid #b9eaff;box-shadow:0 20px 55px #000c,0 0 35px #38bdf855;animation:ybCarCruise 3.6s ease-in-out infinite alternate}
    .yb-motion-car span{position:absolute;left:24%;top:8%;width:52%;height:42%;border-radius:70% 70% 10% 10%;background:linear-gradient(120deg,#b9e8fa,#24445a 68%);border:2px solid #dff7ff}
    .yb-motion-car i{position:absolute;bottom:-9px;width:13%;height:24%;border:7px solid #9bb0bf;border-radius:50%;background:#050b12}
    .yb-motion-car i:nth-of-type(1){left:13%}.yb-motion-car i:nth-of-type(2){right:13%}
    .yb-motion-car em{position:absolute;left:4%;right:4%;bottom:15%;height:5px;border-radius:9px;background:#dff7ff;box-shadow:0 0 16px #7dd3fc}
    .yb-motion-light{position:absolute;z-index:1;left:50%;bottom:4%;width:75%;height:35%;transform:translateX(-50%);background:radial-gradient(ellipse,#7dd3fc38,transparent 68%);filter:blur(12px);animation:ybHeadlightPulse 2s ease-in-out infinite alternate}
    @keyframes ybSkyGlow{to{filter:brightness(1.35)}}@keyframes ybCityDrift{from{transform:translateX(0)}to{transform:translateX(-7%)}}@keyframes ybRoadFlow{to{transform:translate(-50%,160px)}}@keyframes ybCarCruise{from{transform:translate(-50%,5px) scale(.98)}to{transform:translate(-50%,-8px) scale(1.02)}}@keyframes ybHeadlightPulse{to{opacity:.8;transform:translateX(-50%) scale(1.18)}}
    .yb-experience-mark{font-family:system-ui,sans-serif!important;font-size:25px!important;font-weight:950!important;letter-spacing:4px!important;color:#eaf8ff!important;-webkit-text-fill-color:#eaf8ff!important;background:linear-gradient(100deg,#163b53,#0b1d2d)!important;border:2px solid #38bdf8!important;border-radius:16px!important}
    .yb-motion-scene-post .yb-motion-car{animation-duration:2.8s}
    @media(prefers-reduced-motion:reduce){.yb-motion-scene *{animation:none!important}}

    .form-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
    .form-grid>div{min-width:0}
    .office-toolbar{background:linear-gradient(110deg,#1b2b37,#243b4a)!important;border-color:#38bdf866!important;box-shadow:0 10px 26px #0005!important;backdrop-filter:blur(12px)}
    .office-searchbar{background:#1b2b37!important;border-color:#526978!important}
    .office-searchbar>span{color:#7dd3fc!important}
    .office-sidebar{background:#111e28!important;border-right-color:#38bdf866!important}
    .office-sidebar-brand strong{color:#7dd3fc!important}
    .office-menu-group{color:#7dd3fc!important}
    .office-sidebar>button:hover{background:#243b4a!important;border-color:#38bdf855!important}
    .office-profile{border-bottom:1px solid #405463}
    .office-avatar{background:#29485b!important;color:#eaf8ff!important}
    .dashboard-actions button{border:1px solid #38bdf866!important}
    .dashboard-actions .secondary{background:linear-gradient(135deg,#344b5b,#243441)!important;color:#edf6fa!important}
    .customer-portal-hero{position:relative;overflow:hidden;background:linear-gradient(120deg,#243b4a,#172631)!important;border-color:#38bdf866!important}
    .customer-portal-hero:after{content:"";position:absolute;width:220px;height:220px;right:-70px;top:-95px;border-radius:50%;border:1px solid #7dd3fc55;box-shadow:0 0 0 24px #7dd3fc0c,0 0 0 48px #7dd3fc08}
    .customer-portal-hero h2{font-size:clamp(25px,4vw,36px)!important}
    .customer-portal-hero .eyebrow{color:#7dd3fc!important}
    .customer-form-card{border-top:2px solid #38bdf8!important}
    .status{color:#7dd3fc!important}
    .table-wrap{border:1px solid #405463;border-radius:12px}
    th{background:#263b49!important}
    @media(max-width:700px){.form-grid{grid-template-columns:1fr;gap:0}.office-toolbar{position:relative!important;flex-wrap:wrap}.office-toolbar-user{width:100%;margin-left:0;justify-content:space-between}.brand-tagline{max-width:100%;line-height:1.5}}

  `;
  document.head.appendChild(style);
}

function appHeader() {
  return `
    <div class="header">
      <button type="button" class="brand-lockup brand-home-button" onclick="showBrandExperience()" aria-label="Open YESBOSS welcome experience">
        <div class="brand-mark"><span>YB</span><i></i></div>
        <div class="brand-copy"><h1>YESBOSS</h1><p>LUXURY TRANSPORT LLC</p></div>
      </button>
      <div class="brand-tagline">PREMIUM FLEET & CHAUFFEUR MANAGEMENT</div>
    </div>
  `;
}

function showBrandExperience() {
  if (document.getElementById("yesbossBrandExperience")) return;
  const layer = document.createElement("div");
  layer.id = "yesbossBrandExperience";
  layer.className = "yb-brand-experience";
  layer.innerHTML = `
    <div class="yb-experience-scene">
      <button type="button" class="yb-experience-close" aria-label="Close welcome screen" onclick="document.getElementById('yesbossBrandExperience')?.remove()">×</button>
      <div class="yb-real-car-media"><img src="https://images.pexels.com/photos/10358886/pexels-photo-10358886.jpeg?auto=compress&dpr=1&h=1200&w=2000" alt="Black luxury sedan with the Dubai skyline" loading="eager" fetchpriority="high" onerror="this.style.display='none';this.parentElement.classList.add('yb-car-fallback')"><div class="yb-motion-scene" aria-label="Animated luxury car driving through a city"><div class="yb-motion-sky"></div><div class="yb-motion-city"><i></i><i></i><i></i><i></i><i></i><i></i></div><div class="yb-motion-road"><b></b><b></b><b></b></div><div class="yb-motion-car"><span></span><i></i><i></i><em></em></div><div class="yb-motion-light"></div></div></div>
      <div class="yb-experience-glow"></div>
      <div class="yb-experience-copy">
        <div class="yb-experience-mark">YESBOSS</div>
        <p class="eyebrow">PREMIUM MOBILITY · FLEET · CHAUFFEUR</p>
        <h1>WELCOME TO <span>YESBOSS</span></h1>
        <p>Luxury Transport LLC</p>
        <button type="button" onclick="document.getElementById('yesbossBrandExperience')?.remove()">CONTINUE</button>
      </div>
    </div>`;
  document.body.appendChild(layer);
}

function showRoleWelcome(profile) {
  // On Android WebView, skip the network-heavy cinematic overlay and enter
  // the workspace directly. This avoids an eager 2000px remote image during
  // the most memory-sensitive post-authentication transition.
  const isNativeAndroid = !!window.Capacitor?.isNativePlatform?.()
    && (window.Capacitor?.getPlatform?.() === "android" || /android/i.test(navigator.userAgent || ""));
  if (isNativeAndroid) return Promise.resolve();

  return new Promise(resolve => {
    const role = String(profile?.role || "team").toLowerCase();
    const scenes = {
      admin: ["WELCOME BACK", "YOUR FLEET. YOUR CONTROL.", "YESBOSS ADMIN"],
      manager: ["WELCOME BACK", "EVERY JOURNEY, IN SYNC.", "YESBOSS OPERATIONS"],
      staff: ["WELCOME BACK", "YOUR DAILY OPERATIONS, IN CONTROL.", "YESBOSS OFFICE STAFF"],
      driver: ["READY FOR THE ROAD?", "YOUR NEXT JOURNEY STARTS HERE.", "YESBOSS CHAUFFEUR"],
      customer: ["WELCOME TO YESBOSS", "YOUR RIDE, MADE PREMIUM.", "YESBOSS CUSTOMER"],
      company: ["WELCOME TO YESBOSS", "MOVE YOUR BUSINESS FORWARD.", "YESBOSS CORPORATE"]
    };
    const copy = scenes[role] || scenes.manager;
    const layer = document.createElement("div");
    layer.id = "yesbossPostLoginWelcome";
    layer.className = "yb-brand-experience yb-postlogin";
    layer.innerHTML = `
      <div class="yb-experience-scene yb-cinematic-scene">
        <div class="yb-real-car-media yb-postlogin-media"><img src="https://images.pexels.com/photos/10358886/pexels-photo-10358886.jpeg?auto=compress&dpr=1&h=1200&w=2000" alt="Black luxury sedan with the Dubai skyline" loading="eager" fetchpriority="high" onerror="this.style.display='none';this.parentElement.classList.add('yb-car-fallback')"><div class="yb-motion-scene yb-motion-scene-post" aria-label="YESBOSS animated luxury chauffeur welcome"><div class="yb-motion-sky"></div><div class="yb-motion-city"><i></i><i></i><i></i><i></i><i></i><i></i></div><div class="yb-motion-road"><b></b><b></b><b></b></div><div class="yb-motion-car"><span></span><i></i><i></i><em></em></div><div class="yb-motion-light"></div></div></div>
        <div class="yb-experience-glow"></div>
        <div class="yb-cinematic-copy">
          <div class="yb-experience-mark">YESBOSS</div><p class="eyebrow">LUXURY TRANSPORT LLC</p>
          <h1>YES<span>BOSS</span></h1><p class="yb-role-line">${copy[0]}</p>
          <p class="yb-role-tagline">${copy[1]}</p><small>${copy[2]}</small>
        </div>
        <button type="button" class="yb-skip-intro" id="ybSkipIntro">SKIP INTRO&nbsp; ›</button>
        <div class="yb-intro-progress"><i></i></div>
      </div>`;
    document.body.appendChild(layer);
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      window.clearTimeout(timer);
      layer.remove();
      resolve();
    };
    const timer = window.setTimeout(finish, 5000);
    layer.querySelector("#ybSkipIntro").addEventListener("click", finish);
  });
}

function escapeText(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function showLogin(message = "") {
  console.log("YESBOSS_LOGIN_RENDERING");
  selectedLoginRole = "office";
  document.body.innerHTML = `
    ${appHeader()}
    <div class="container">
      <div class="card">
        <p class="eyebrow">SECURE ACCESS</p>
        <h2 id="loginHeading">Office Login</h2>
        <p class="muted" id="loginDescription">Sign in to manage bookings, customers, drivers and fleet operations.</p>
        <div class="login-role-grid" role="group" aria-label="Choose login type">
          <button type="button" class="login-role-option" data-login-role="driver" onclick="selectLoginRole('driver')"><span>🚘</span><strong>Driver Login</strong><small>Trips & assignments</small></button>
          <button type="button" class="login-role-option" data-login-role="customer" onclick="selectLoginRole('customer')"><span>✦</span><strong>Customer Login</strong><small>Book & track a ride</small></button>
          <button type="button" class="login-role-option active" data-login-role="office" onclick="selectLoginRole('office')"><span>▦</span><strong>Office Login</strong><small>Admin & operations</small></button>
        </div>

        <form id="loginForm">
          <label>Email Address</label>
          <input id="email" type="email" required placeholder="Enter your email">

          <label>Password</label>
          <input id="password" type="password" required placeholder="Enter your password">

          <button class="full" type="submit">LOGIN</button>
        </form>

        <p class="message" id="message">${escapeText(message)}</p>
        <button class="secondary full" onclick="showForgotForm()">Forgot Password?</button>
        <button class="secondary full" type="button" onclick="showSignup()">CREATE COMPANY ACCOUNT</button>
        <button class="secondary full" type="button" onclick="showPublicDemo()">VIEW PUBLIC DEMO — NO LOGIN</button>
        <p class="muted">New accounts require administrator approval. Never share the Admin password.</p>
      </div>
    </div>
  `;

  document.getElementById("loginForm")
    .addEventListener("submit", loginUser);
}

function selectLoginRole(role) {
  if (!["driver", "customer", "office"].includes(role)) return;
  selectedLoginRole = role;
  const labels = {
    driver: ["Driver Login", "Sign in to view your assigned trips and update journey status."],
    customer: ["Customer Login", "Sign in to book a chauffeur, choose a vehicle and track requests."],
    office: ["Office Login", "Sign in to manage bookings, customers, drivers and fleet operations."]
  };
  const heading = document.getElementById("loginHeading");
  const description = document.getElementById("loginDescription");
  if (heading) heading.textContent = labels[role][0];
  if (description) description.textContent = labels[role][1];
  document.querySelectorAll("[data-login-role]").forEach(button => {
    button.classList.toggle("active", button.dataset.loginRole === role);
  });
}


/* YESBOSS account registration: all roles except Admin require approval */

function showPublicDemo() {
  document.body.innerHTML = `
    ${appHeader()}
    <div class="container">
      <div class="card">
        <div class="topline"><div><p class="eyebrow">PUBLIC PRODUCT PREVIEW</p><h2>YESBOSS Interactive Demo</h2><p class="muted">No account, email or password required. All records below are fictional sample data. This preview does not connect to company records.</p></div><button class="secondary" onclick="showLogin()">BACK TO LOGIN</button></div>
      </div>
      <div class="stats">
        <div class="stat"><span>Today's Trips</span><strong>24</strong></div>
        <div class="stat"><span>Active Drivers</span><strong>18</strong></div>
        <div class="stat"><span>Fleet Vehicles</span><strong>21</strong></div>
        <div class="stat"><span>Pending Dispatch</span><strong>3</strong></div>
      </div>
      <div class="quick-nav"><button onclick="document.getElementById('demoBookings').scrollIntoView({behavior:'smooth'})">Bookings</button><button onclick="document.getElementById('demoDrivers').scrollIntoView({behavior:'smooth'})">Drivers</button><button onclick="document.getElementById('demoFleet').scrollIntoView({behavior:'smooth'})">Fleet</button><button onclick="document.getElementById('demoReports').scrollIntoView({behavior:'smooth'})">Reports</button></div>
      <div class="card" id="demoBookings"><h3>Booking & Dispatch Board</h3><div class="table-wrap"><table><thead><tr><th>Reference</th><th>Guest</th><th>Trip</th><th>Pickup</th><th>Driver</th><th>Status</th></tr></thead><tbody>
      <tr><td>YB-DEMO-1001</td><td>Sample Guest A</td><td>Arrival</td><td>DXB T3 → Downtown</td><td>Driver A</td><td>Assigned</td></tr>
      <tr><td>YB-DEMO-1002</td><td>Sample Guest B</td><td>Departure</td><td>JBR → DXB T1</td><td>Driver B</td><td>Accepted</td></tr>
      <tr><td>YB-DEMO-1003</td><td>Sample Guest C</td><td>City Transfer</td><td>Business Bay → Palm</td><td>Pending</td><td>Pending</td></tr>
      </tbody></table></div><p class="muted">Bulk WhatsApp booking import and vehicle-aware dispatch are available in the authenticated application.</p></div>
      <div class="card" id="demoDrivers"><h3>Driver Directory Preview</h3><input id="demoSearch" type="search" placeholder="Search sample driver or ID" oninput="document.querySelectorAll('#demoDriverRows tr').forEach(r=>r.style.display=r.textContent.toLowerCase().includes(this.value.toLowerCase())?'':'none')"><div class="table-wrap"><table><thead><tr><th>Driver</th><th>Driver ID</th><th>Vehicle</th><th>Status</th></tr></thead><tbody id="demoDriverRows"><tr><td>Sample Driver A</td><td>DRV-DEMO-01</td><td>Lexus ES · Demo 12345</td><td>Active</td></tr><tr><td>Sample Driver B</td><td>DRV-DEMO-02</td><td>Mercedes V-Class · Demo 67890</td><td>Active</td></tr><tr><td>Sample Driver C</td><td>DRV-DEMO-03</td><td>BYD Sedan · Demo 24680</td><td>On Trip</td></tr></tbody></table></div></div>
      <div class="card" id="demoFleet"><h3>Fleet & Navigation</h3><p>Vehicle assignment, Sedan / SUV / Van categories, Google Maps and Waze trip navigation, plus opt-in live location sharing during active trips.</p></div>
      <div class="card" id="demoReports"><h3>Reports & Operations</h3><p>Daily booking performance, driver workload, fleet expenses, fuel and maintenance reporting. Third-party ride-hailing integrations depend on each provider's approved API or export access.</p></div>
      <div class="card"><h3>Ready to test your own company workspace?</h3><p class="muted">The public demo is read-only sample data. For a real company workspace, the authorized company administrator creates and approves staff accounts.</p><button class="full" onclick="showLogin()">OPEN COMPANY LOGIN</button></div>
      <p class="muted">YESBOSS Luxury Transport LLC · Public Demo · Fictional sample data only</p>
    </div>`;
}

function showSignup(message = "") {
  document.body.innerHTML = `
    ${appHeader()}
    <div class="container"><div class="card">
      <h2>Create Company Account</h2>
      <p class="muted">Register with your own email. Admin approval is required before using YESBOSS.</p>
      <form id="signupForm">
        <label>Full Name *</label><input id="signupName" required maxlength="100" placeholder="Your full name">
        <label>Email Address *</label><input id="signupEmail" type="email" required placeholder="Your email">
        <label>Create Password *</label><input id="signupPassword" type="password" minlength="8" required placeholder="At least 8 characters">
        <label>Account Type *</label>
        <select id="signupRole" required><option value="customer">Customer</option><option value="manager">Office / Manager</option><option value="staff">Office Staff</option><option value="driver">Driver</option></select>
        <button class="full" type="submit" id="signupButton">REGISTER ACCOUNT</button>
      </form>
      <p class="message" id="signupMessage">${escapeText(message)}</p>
      <button class="secondary full" type="button" onclick="showLogin()">BACK TO LOGIN</button>
    </div></div>`;
  document.getElementById("signupForm").addEventListener("submit", registerCompanyAccount);
}

async function registerCompanyAccount(event) {
  event.preventDefault();
  const message = document.getElementById("signupMessage");
  const button = document.getElementById("signupButton");
  const fullName = document.getElementById("signupName").value.trim();
  const email = document.getElementById("signupEmail").value.trim();
  const password = document.getElementById("signupPassword").value;
  const requestedRole = document.getElementById("signupRole").value;
  if (!fullName || !email || password.length < 8 || !["manager","staff","driver","customer"].includes(requestedRole)) {
    message.textContent = "Enter valid details. Password must be at least 8 characters.";
    return;
  }
  button.disabled = true;
  message.textContent = "Creating your account...";
  const { data, error } = await db.auth.signUp({
    email, password,
    options: { data: { full_name: fullName, yesboss_requested_role: requestedRole } }
  });
  if (error) {
    message.textContent = error.message;
    button.disabled = false;
    return;
  }
  if (data.session && data.user) {
    await createOwnAccessRequest(data.user, fullName, requestedRole);
    return;
  }
  message.textContent = "Account created. Check your email to confirm it. After confirmation, log in with your own email and password; your access request will be submitted automatically.";
  button.disabled = false;
}

async function createOwnAccessRequest(user, fullName, requestedRole) {
  const { error } = await db.from("office_access_requests").insert({
    user_id: user.id,
    full_name: fullName || user.user_metadata?.full_name || "YESBOSS User",
    requested_role: requestedRole || user.user_metadata?.yesboss_requested_role || "driver"
  });
  if (error && !String(error.message || "").toLowerCase().includes("duplicate")) {
    showLogin("Account created, but request submission failed: " + error.message);
    return;
  }
  showAccessPending();
}

async function handleUnapprovedAccount(user) {
  const metadata = user?.user_metadata || {};
  const requestedRole = metadata.yesboss_requested_role;
  const fullName = metadata.full_name;
  if (["manager","staff","driver","customer"].includes(requestedRole) && fullName) {
    await createOwnAccessRequest(user, fullName, requestedRole);
    return;
  }
  const { data: request } = await db.from("office_access_requests")
    .select("status, requested_role").eq("user_id", user.id).maybeSingle();
  if (request) {
    showAccessPending(request.status);
    return;
  }
  await db.auth.signOut();
  currentUser = null;
  showLogin("This account has no approved YESBOSS profile. Register or contact the administrator.");
}

function showAccessPending(status = "pending") {
  const heading = status === "rejected" ? "Access Request Not Approved" : "Waiting for Admin Approval";
  const detail = status === "rejected"
    ? "Your request was not approved. Contact the YESBOSS administrator."
    : "Your account is created, but access is locked until the YESBOSS Admin approves your role.";
  document.body.innerHTML = `
    ${appHeader()}<div class="container"><div class="card">
      <h2>${heading}</h2><p>${detail}</p>
      <p class="muted">Use your own email and password. Do not ask for or use the Admin password.</p>
      <button class="full" onclick="logoutUser()">LOGOUT</button>
    </div></div>`;
}

async function loadAccessRequests() {
  if (!isYesbossAdmin()) return;
  const rows = document.getElementById("accessRequestRows");
  const message = document.getElementById("accessRequestMessage");
  if (!rows || !message) return;
  message.textContent = "Loading pending account requests...";
  const { data, error } = await db.from("office_access_requests")
    .select("id, full_name, requested_role, created_at")
    .eq("status", "pending").order("created_at", { ascending: true });
  if (error) {
    message.textContent = "Could not load requests: " + error.message;
    return;
  }
  if (!data?.length) {
    rows.innerHTML = '<tr><td colspan="4">No pending account requests.</td></tr>';
    message.textContent = "No pending requests.";
    return;
  }
  rows.innerHTML = data.map(item => `
    <tr><td>${escapeText(item.full_name)}</td><td>${escapeText(item.requested_role.toUpperCase())}</td>
    <td>${escapeText(new Date(item.created_at).toLocaleString())}</td>
    <td><button type="button" data-approve-request="${escapeText(item.id)}">APPROVE</button>
    <button type="button" class="secondary" data-reject-request="${escapeText(item.id)}">REJECT</button></td></tr>`).join("");
  rows.querySelectorAll("[data-approve-request]").forEach(btn => btn.addEventListener("click", () => reviewAccessRequest(btn.dataset.approveRequest,"approve")));
  rows.querySelectorAll("[data-reject-request]").forEach(btn => btn.addEventListener("click", () => reviewAccessRequest(btn.dataset.rejectRequest,"reject")));
  message.textContent = data.length + " pending request(s).";
}

async function reviewAccessRequest(requestId, decision) {
  if (!isYesbossAdmin()) { alert("Admin access required."); return; }
  if (!confirm((decision === "approve" ? "Approve" : "Reject") + " this account request?")) return;
  const { data, error } = await db.rpc("yesboss_review_access_request", {
    p_request_id: requestId, p_decision: decision, p_driver_id: null
  });
  if (error) { alert("Could not process request: " + error.message); return; }
  await loadAccessRequests();
  alert(decision === "approve"
    ? "Account approved. The user can now log in with their own email and password."
    : "Account request rejected.");
}

async function loginUser(event) {
  event.preventDefault();

  const message = document.getElementById("message");
  message.textContent = "Signing in...";

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  const { data, error } = await db.auth.signInWithPassword({
    email,
    password
  });

  if (error) {
    message.textContent = error.message;
    return;
  }

  const { data: loginProfile } = await db.from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .maybeSingle();
  if (loginProfile?.role) {
    const actualRole = String(loginProfile.role).toLowerCase();
    const allowed = selectedLoginRole === "office"
      ? ["admin", "manager", "staff"].includes(actualRole)
      : actualRole === selectedLoginRole;
    if (!allowed) {
      await db.auth.signOut();
      currentUser = null;
      currentProfile = null;
      message.textContent = "This account belongs to a different login category. Please choose the correct login option.";
      return;
    }
  }

  try {
    await loadUserProfile(data.user);
  } catch (error) {
    console.error("YESBOSS post-login dashboard failed:", error);
    const detail = String(error?.message || error || "Unknown dashboard startup error").slice(0, 500);
    document.body.innerHTML = `
      ${appHeader()}
      <div class="container"><div class="card">
        <p class="eyebrow">YESBOSS ACCOUNT SIGNED IN</p>
        <h2>Dashboard could not load</h2>
        <p class="muted">Your sign-in succeeded, but the workspace could not finish starting. Please try again or sign out safely.</p>
        <p class="message" role="alert">${escapeText(detail)}</p>
        <button class="full" type="button" onclick="location.reload()">RETRY</button>
        <button class="secondary full" type="button" onclick="logoutUser()">SIGN OUT</button>
      </div></div>`;
  }
}

async function loadUserProfile(user) {
  currentUser = user;

  const { data: profile, error } = await db
    .from("profiles")
    .select("full_name, role, is_active")
    .eq("id", user.id)
    .single();

  if (error || !profile) {
    await handleUnapprovedAccount(user);
    return;
  }
  if (!profile.is_active) {
    showLogin("This account is inactive. Contact the YESBOSS administrator.");
    return;
  }

  currentProfile = profile;

  const role = String(profile.role || "").toLowerCase();

  if (role === "driver") {
    const deviceId = getOrCreateDriverDeviceId();
    const { data: deviceStatus, error: deviceError } = await db.rpc(
      "yesboss_request_driver_device",
      { p_device_id: deviceId }
    );

    if (deviceError) {
      await db.auth.signOut();
      currentUser = null;
      currentProfile = null;
      showLogin("Device verification failed: " + deviceError.message);
      return;
    }

    if (deviceStatus !== "approved") {
      showDriverDevicePending(deviceStatus);
      return;
    }

    await registerYesbossPushNotifications(user, role);
    await showRoleWelcome(profile);
    await showDriverDashboard(profile);
    return;
  }

  if (role === "customer") {
    await showRoleWelcome(profile);
    await showCustomerDashboard(profile);
    return;
  }

  if (!["admin", "manager", "staff"].includes(role)) {
    showLogin("Access denied.");
    return;
  }

  await registerYesbossPushNotifications(user, role);
  await showRoleWelcome(profile);
  await showDashboard(profile);
}

function showForgotForm() {
  document.body.innerHTML = `
    ${appHeader()}
    <div class="container">
      <div class="card">
        <h2>Reset Password</h2>
        <p>Enter your registered email address.</p>

        <input id="resetEmail" type="email" placeholder="Email address">

        <button class="full" onclick="sendResetEmail()">SEND RESET LINK</button>

        <p class="message" id="message"></p>

        <button class="secondary full" onclick="showLogin()">Back to Login</button>
      </div>
    </div>
  `;
}


async function sendResetEmail() {
  const email = document.getElementById("resetEmail").value.trim();
  const message = document.getElementById("message");

  if (!email) {
    message.textContent = "Please enter your email.";
    return;
  }

  message.textContent = "Sending reset link...";

  const { error } = await db.auth.resetPasswordForEmail(email, {
    redirectTo: "https://yesboss-luxury-transport.jassarahmad13.workers.dev"
  });

  message.textContent = error
    ? error.message
    : "Password reset link sent. Check your email.";
    }

function showResetForm() {
  document.body.innerHTML = `
    ${appHeader()}
    <div class="container">
      <div class="card">
        <h2>Choose New Password</h2>

        <input id="newPassword" type="password" placeholder="New Password">

        <input id="confirmPassword" type="password"
          placeholder="Confirm New Password">

        <button class="full" onclick="saveNewPassword()">
          UPDATE PASSWORD
        </button>

        <p class="message" id="message"></p>
      </div>
    </div>
  `;
}

async function saveNewPassword() {
  const password = document.getElementById("newPassword").value;
  const confirmPassword = document.getElementById("confirmPassword").value;
  const message = document.getElementById("message");

  if (!password || password.length < 6) {
    message.textContent = "Password must be at least 6 characters.";
    return;
  }

  if (password !== confirmPassword) {
    message.textContent = "Passwords do not match.";
    return;
  }

  message.textContent = "Updating password...";

  const { error } = await db.auth.updateUser({ password });

  if (error) {
    message.textContent = error.message;
    return;
  }

  message.textContent = "Password updated successfully.";

  setTimeout(() => {
    showLogin("Please sign in with your new password.");
  }, 1500);
}


function toggleOfficeMenu(force) {
  const menu = document.getElementById("officeSidebar");
  const backdrop = document.getElementById("officeMenuBackdrop");
  if (!menu || !backdrop) return;
  const shouldOpen = typeof force === "boolean" ? force : !menu.classList.contains("open");
  menu.classList.toggle("open", shouldOpen);
  backdrop.classList.toggle("open", shouldOpen);
}
function showOfficeSection(id) {
  const sectionIds = ["officeOverview","accessRequestsCard","addDriverAccountCard","businessReports","customerRequestsCard","customerCRMCard","invoiceManagement","whatsappInboxCard","financeManagement","financeLedgerCard","fleetIntegrationsCard","staffManagement","payrollManagement","vehicleManagement","driverManagement","globalSearchCard","liveLocationMonitor","driverDeviceManagement","bulkBookingImport","bookingFormCard","dailySchedule","recentBookingsCard","peopleOperations"];
  sectionIds.forEach(sectionId => {
    const node = document.getElementById(sectionId);
    if (node) node.style.display = sectionId === id ? "" : "none";
  });
  if (id === "officeOverview") {
    const stats = document.getElementById("officeOverview");
    if (stats) stats.style.display = "";
    const recent = document.getElementById("recentBookingsCard");
    if (recent) recent.style.display = "";
  }
  document.querySelectorAll("#officeSidebar > button").forEach(button => {
    const action = button.getAttribute("onclick") || "";
    const isActive = action.includes("showOfficeSection('" + id + "')");
    button.classList.toggle("active", isActive);
    if (isActive) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  toggleOfficeMenu(false);
  const target = document.getElementById(id);
  target?.scrollIntoView({behavior:"smooth",block:"start"});
}
function openBookingForm() {
  const panel = document.getElementById("bookingFormCard");
  if (!panel) return;
  showOfficeSection("bookingFormCard");
  panel.style.display = "block";
  if (typeof loadCRMBookingCustomerOptions === "function") loadCRMBookingCustomerOptions();
  panel.scrollIntoView({ behavior: "smooth", block: "start" });
  document.getElementById("guestName")?.focus({ preventScroll: true });
}
function closeBookingForm() {
  showOfficeSection("officeOverview");
  const panel = document.getElementById("bookingFormCard");
  if (panel) panel.style.display = "none";
}

function yesbossOfficeDubaiDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone:"Asia/Dubai",year:"numeric",month:"2-digit",day:"2-digit"
  }).format(new Date());
}
function yesbossBusinessPayrollBounds(start,end) {
  const startMonth=String(start||"").slice(0,7);
  const endMonth=String(end||"").slice(0,7);
  if(!/^\d{4}-\d{2}$/.test(startMonth)||!/^\d{4}-\d{2}$/.test(endMonth)||startMonth>endMonth)return null;
  const [year,month]=endMonth.split("-").map(Number);
  if(month<1||month>12)return null;
  return {start:startMonth+"-01",end:new Date(Date.UTC(year,month,0)).toISOString().slice(0,10)};
}

async function showDashboard(profile) {
  // Resolve the role before rendering the template: its quick-action markup uses isAdmin.
  const officeRole = String(profile.role || "").toLowerCase();
  const isAdmin = officeRole === "admin";
  document.body.innerHTML = `
    ${appHeader()}

    <style>
      .office-toolbar{display:flex;align-items:center;gap:13px;padding:12px 15px;margin:0 0 14px;border:1px solid #35536a;border-radius:14px;background:#0b1d2c;position:sticky;top:0;z-index:30}
      .office-searchbar{display:flex;align-items:center;gap:9px;padding:8px 12px;margin:0 0 14px;border:1px solid #35536a;border-radius:14px;background:#0b1d2c}
      .office-searchbar>span{font-size:24px;color:#d8bd86}
      .office-searchbar input{flex:1;min-width:0;margin:0;min-height:42px;border:0;background:transparent}
      .office-searchbar button{min-height:40px;margin:0}
      .dashboard-actions{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:0 0 16px}
      .dashboard-actions button{min-height:58px;margin:0;white-space:normal}
      .dashboard-actions .secondary{background:linear-gradient(135deg,#29465a,#1b3447);color:#e6edf2;border:1px solid #526b7c}
      @media(max-width:700px){.dashboard-actions{grid-template-columns:repeat(2,minmax(0,1fr))}.office-searchbar{gap:5px;padding:7px}.office-searchbar button{padding:8px;font-size:11px}}
      .office-menu-toggle{font-size:23px;min-width:46px;min-height:44px;padding:6px 12px}
      .office-toolbar small,.office-sidebar small{display:block;color:#a9bdcc;font-size:11px;margin-top:3px}
      .office-toolbar-user{margin-left:auto;display:flex;align-items:center;gap:10px;font-size:13px}
      .office-sidebar{position:fixed;z-index:51;top:0;bottom:0;left:0;width:min(310px,86vw);padding:18px 14px;background:#081827;border-right:1px solid #496176;box-shadow:12px 0 40px #0008;overflow-y:auto;transform:translateX(-110%);transition:transform .22s ease}
      .office-sidebar.open{transform:translateX(0)}
      .office-menu-backdrop{display:none;position:fixed;inset:0;background:#0009;z-index:50}
      .office-menu-backdrop.open{display:block}
      .office-sidebar-brand{padding:6px 9px 17px;border-bottom:1px solid #294258}
      .office-sidebar-brand strong{display:block;color:#e4c995;font-size:20px;letter-spacing:2px}
      .office-profile{display:flex;align-items:center;gap:11px;padding:16px 8px}
      .office-avatar{width:42px;height:42px;display:grid;place-items:center;border-radius:50%;background:#24465c;color:#f1d8a8;font-size:19px;font-weight:700}
      .office-menu-group{padding:13px 9px 6px;color:#d5b77f;font-size:10px;font-weight:800;letter-spacing:1.4px}
      .office-sidebar>button{display:flex;align-items:center;gap:12px;width:100%;text-align:left;margin:3px 0;padding:11px 12px;min-height:43px;background:transparent;border:1px solid transparent;color:#e8f0f5;border-radius:9px;font-size:13px}
      .office-sidebar>button:hover{background:#17334a;border-color:#35536a}
      .office-sidebar>button.active{background:linear-gradient(100deg,#16435c,#1b3447);border-color:#38bdf8;color:#eaf8ff;box-shadow:inset 3px 0 #38bdf8}
      .office-sidebar>button.active span{font-weight:800}
      .office-sidebar>button span{flex:1}
      .office-sidebar .office-sidebar-logout{margin-top:18px;border-top:1px solid #294258;border-radius:0;padding-top:17px}
    </style>
    <div class="container">

      <div class="card">
        <div class="topline">
          <div>
            <p class="eyebrow">${String(profile.role || "").toLowerCase() === "admin" ? "COMPANY CONTROL CENTER" : "OPERATIONS WORKSPACE"}</p>
            <h2>${String(profile.role || "").toLowerCase() === "admin" ? "Admin Overview" : String(profile.role || "").toLowerCase() === "staff" ? "Staff Overview" : "Manager Overview"}</h2>
            <p>Welcome, <strong>${escapeText(profile.full_name)}</strong></p>
            <p class="muted">${String(profile.role || "").toLowerCase() === "admin" ? "Full company visibility and administration." : "Bookings, dispatch and daily operations."}</p>
          </div>

          <button onclick="logoutUser()">LOGOUT</button>
        </div>
      </div>

      <div class="office-toolbar">
        <button type="button" class="office-menu-toggle" onclick="toggleOfficeMenu()" aria-label="Open menu">☰</button>
        <div><strong>YESBOSS OFFICE</strong><small>Operations Control Center</small></div>
        <div class="office-toolbar-user"><span>${escapeText(profile.full_name || 'Staff')}</span><button type="button" class="secondary" onclick="logoutUser()">LOGOUT</button></div>
      </div>
      <div class="office-searchbar" role="search">
        <span aria-hidden="true">⌕</span>
        <input id="officeTopSearch" type="search" placeholder="Search bookings, guests, drivers, vehicles or plate number" aria-label="Search all YESBOSS records"
          onfocus="showOfficeSection('globalSearchCard')"
          oninput="const target=document.getElementById('globalSearchInput'); if(target){target.value=this.value;runGlobalSearch();}">
        <button type="button" class="secondary" onclick="showOfficeSection('globalSearchCard');document.getElementById('globalSearchInput')?.focus()">SEARCH</button>
      </div>
      <div id="officeMenuBackdrop" class="office-menu-backdrop" onclick="toggleOfficeMenu(false)"></div>
      <aside id="officeSidebar" class="office-sidebar" aria-label="Office sections">
        <div class="office-sidebar-brand"><strong>YESBOSS</strong><span>Luxury Transport LLC</span></div>
        <div class="office-profile"><div class="office-avatar">${escapeText((profile.full_name || 'U').trim().charAt(0).toUpperCase())}</div><div><strong>${escapeText(profile.full_name || 'User')}</strong><small>${escapeText(String(profile.role || 'staff').toUpperCase())}</small></div></div>
        <div class="office-menu-group">WORKSPACE</div>
        <button onclick="showOfficeSection('officeOverview')">⌂ <span>Dashboard Overview</span></button>
        <button onclick="openBookingForm()">＋ <span>Create New Booking</span></button>
        <button onclick="showOfficeSection('recentBookingsCard')">▤ <span>Recent Bookings</span></button>
        <button onclick="showOfficeSection('dailySchedule')">▦ <span>Dispatch Board / Schedule</span></button>
        <button onclick="showOfficeSection('bulkBookingImport')">⇧ <span>Bulk Booking Import</span></button>
        <button onclick="showOfficeSection('globalSearchCard')">⌕ <span>Global Search</span></button>
        <div class="office-menu-group">FLEET & PEOPLE</div>
        <button onclick="showOfficeSection('addDriverAccountCard')">♙ <span>Driver Accounts</span></button>
        ${String(profile.role || '').toLowerCase() === 'admin' ? `<button onclick="showOfficeSection('driverManagement')">♙ <span>All Drivers & Profiles</span></button>` : ''}
        <button onclick="showOfficeSection('vehicleManagement');loadVehicles()">◇ <span>Vehicles / Fleet</span></button>
        <button onclick="showOfficeSection('liveLocationMonitor');setupLiveLocationMonitorRealtime();loadLiveLocationMonitor()">◎ <span>Live Driver Location</span></button>
        <button onclick="showOfficeSection('peopleOperations');loadPeopleOperations()">◷ <span>Shifts & Attendance</span></button>
        <div class="office-menu-group">MANAGEMENT</div>
        <button onclick="showOfficeSection('businessReports')">▥ <span>Reports & Analytics</span></button>
        <button onclick="showOfficeSection('customerRequestsCard');loadCustomerBookingRequests()">♧ <span>Customer Ride Requests</span></button>
        <button onclick="showOfficeSection('customerCRMCard');loadCustomerCRM()">♧ <span>Customer CRM & History</span></button>
        ${["admin","manager"].includes(String(profile.role || "").toLowerCase()) ? `<button onclick="showOfficeSection('invoiceManagement');loadInvoiceOptions();loadInvoices()">▤ <span>Invoices & VAT Billing</span></button>` : ""}
        <button onclick="showOfficeSection('whatsappInboxCard');loadWhatsAppInbox()">☏ <span>WhatsApp Inbox</span></button>
        <button onclick="showOfficeSection('financeManagement')">＄ <span>Finance & Expenses</span></button>
        <button onclick="showOfficeSection('financeLedgerCard');loadFinanceLedger();loadFleetCostLogs()">▤ <span>Income, Fuel & Maintenance</span></button>
        <button onclick="showOfficeSection('fleetIntegrationsCard');loadFleetIntegrations()">⇄ <span>Uber · Yango · Bolt · Salik</span></button>
        <button onclick="showOfficeSection('staffManagement');loadOfficeStaff()">♙ <span>Staff & HR Management</span></button>
        ${String(profile.role || '').toLowerCase() === 'admin' ? `<button onclick="showOfficeSection('payrollManagement');if(typeof loadDriverPayroll==='function'){loadDriverPayroll()}else{document.getElementById('payrollMessage').textContent='Payroll module is unavailable. Reload the app and try again.'}">▣ <span>Driver Salary Sheet</span></button><button onclick="showOfficeSection('accessRequestsCard')">✓ <span>Account Approvals</span></button><button onclick="showOfficeSection('driverDeviceManagement')">▣ <span>Driver Device Approval</span></button>` : ''}
        <button class="office-sidebar-logout" onclick="logoutUser()">↪ <span>Logout</span></button>
      </aside>

      ${String(profile.role || "").toLowerCase() === "admin" ? `
      <div class="card" id="accessRequestsCard">
        <div class="topline">
          <h3>New Account Approval</h3>
          <button class="secondary" type="button" onclick="loadAccessRequests()">REFRESH</button>
        </div>
        <p class="muted" id="accessRequestMessage">Review company staff and driver account requests.</p>
        <div class="table-wrap"><table><thead><tr><th>Name</th><th>Requested Role</th><th>Requested</th><th>Action</th></tr></thead><tbody id="accessRequestRows"><tr><td colspan="4">Loading...</td></tr></tbody></table></div>
      </div>` : ""}
      <div class="card" id="addDriverAccountCard">
        <h3>Add Driver Account</h3>
        <p class="muted">Create a separate driver login and send an invitation to the driver's email. Your Admin password is never shared.</p>
        <form id="addDriverAccountForm" onsubmit="createDriverAccount(event)">
          <label>Driver Full Name *</label><input id="newDriverName" required maxlength="100" placeholder="Driver full name">
          <label>Driver Email *</label><input id="newDriverEmail" type="email" required placeholder="driver@example.com">
          <label>Mobile Number</label><input id="newDriverMobile" type="tel" placeholder="Driver mobile">
          <label>Driver ID (optional)</label><input id="newDriverCode" maxlength="40" placeholder="Leave blank for automatic ID">
          <button class="full" id="addDriverAccountButton" type="submit">CREATE DRIVER & SEND INVITE</button>
          <p class="message" id="addDriverAccountMessage"></p>
        </form>
      </div>
      <div class="stats" id="officeOverview">
        <div class="stat">
          <span>Total Bookings</span>
          <strong id="totalBookings">...</strong>
        </div>

        <div class="stat">
          <span>Today's Bookings</span>
          <strong id="todayBookings">...</strong>
        </div>

        <div class="stat">
          <span>Active Drivers</span>
          <strong id="activeDrivers">...</strong>
        </div>

        <div class="stat">
          <span>Pending Bookings</span>
          <strong id="pendingBookings">...</strong>
        </div>
        <div class="stat">
          <span>Completed Today</span>
          <strong id="todayCompletedBookings">...</strong>
        </div>
        <div class="stat">
          <span>Unassigned Today</span>
          <strong id="todayUnassignedBookings">...</strong>
        </div>
      </div>
      <div class="dashboard-actions" aria-label="Quick actions">
        <button type="button" onclick="openBookingForm()">＋ NEW BOOKING</button>
        <button type="button" class="secondary" onclick="showOfficeSection('dailySchedule')">⇄ DISPATCH BOARD</button>
        <button type="button" class="secondary" onclick="showOfficeSection('vehicleManagement')">◇ ADD / VIEW VEHICLES</button>
        ${isAdmin
          ? '<button type="button" class="secondary" onclick="showOfficeSection(\'driverManagement\')">♙ DRIVER DIRECTORY</button>'
          : '<button type="button" class="secondary" onclick="showOfficeSection(\'peopleOperations\');loadPeopleOperations()">◷ SHIFTS & ATTENDANCE</button>'}
      </div>
      <div class="card" style="padding:14px 17px">
        <div class="topline"><div><p class="eyebrow">OPERATIONS AT A GLANCE</p><strong>Welcome to YESBOSS Luxury Transport LLC</strong><p class="muted">Monitor today's work, find any record, and manage your fleet from one workspace.</p></div><button class="secondary" type="button" onclick="refreshDashboard()">↻ REFRESH</button></div>
      </div>

      <div class="card" id="businessReports">
        <div class="topline">
          <h3>Daily & Periodic Business Reports</h3>
          <button class="secondary" type="button" onclick="loadBusinessReports()">REFRESH REPORTS</button>
        </div>
        <div class="stats">
          <div class="stat"><span>Total Bookings</span><strong id="reportTotal">—</strong></div>
          <div class="stat"><span>Completed</span><strong id="reportCompleted">—</strong></div>
          <div class="stat"><span>Cancelled</span><strong id="reportCancelled">—</strong></div>
          <div class="stat"><span>Assigned</span><strong id="reportAssigned">—</strong></div>
          <div class="stat"><span>Unassigned</span><strong id="reportUnassigned">—</strong></div>
          <div class="stat"><span>Completion Rate</span><strong id="reportCompletionRate">—</strong></div>
          <div class="stat"><span>Assignment Rate</span><strong id="reportAssignmentRate">—</strong></div>
          <div class="stat"><span>Daily Average</span><strong id="reportDailyAverage">—</strong></div>
        </div>
        <p class="muted">Today's report is generated automatically when the office dashboard loads. Choose a date range to review weekly or monthly performance and export the results.</p>
        <div class="topline">
          <div><label for="reportStartDate">From Date</label><input id="reportStartDate" type="date"></div>
          <div><label for="reportEndDate">To Date</label><input id="reportEndDate" type="date"></div>
          <div><button type="button" onclick="loadBusinessReports()">GENERATE REPORT</button><button type="button" class="secondary" onclick="exportBusinessReports()">EXPORT BOOKINGS</button><button type="button" class="secondary" onclick="exportBusinessAnalytics()">EXPORT ANALYTICS</button></div>
        </div>
        <p class="muted" id="reportMessage">Loading report...</p>
        <h3>Daily Booking Trend</h3>
        <p class="muted" id="reportTrendSummary">Daily totals and completion patterns appear after generating a report.</p>
        <div id="reportTrendChart" role="img" aria-label="Daily booking volume chart"></div>
        <div class="table-wrap"><table><thead><tr><th>Date</th><th>Total</th><th>Completed</th><th>Cancelled</th><th>Assigned</th><th>Unassigned</th></tr></thead><tbody id="reportAnalyticsRows"><tr><td colspan="6">Generate a report to view daily analytics.</td></tr></tbody></table></div>
        <h3>Booking Status Summary</h3>
        <div class="table-wrap"><table><thead><tr><th>Status</th><th>Bookings</th></tr></thead><tbody id="reportStatusRows"><tr><td colspan="2">Loading...</td></tr></tbody></table></div>
        <h3>Driver Workload</h3>
        <div class="table-wrap"><table><thead><tr><th>Driver</th><th>Assigned Bookings</th><th>Completed</th><th>Cancelled</th></tr></thead><tbody id="reportDriverRows"><tr><td colspan="4">Loading...</td></tr></tbody></table></div>
        <h3>Driver Performance & Trip Analytics</h3>
        <p class="muted" id="reportPerformanceSummary">Performance metrics will appear after the report is generated. On-time means arrival no later than 10 minutes after scheduled pickup.</p>
        <div class="table-wrap"><table><thead><tr><th>Driver</th><th>Trips</th><th>Completed</th><th>Cancelled</th><th>Completion</th><th>On-time arrival</th><th>Avg trip duration</th><th>Payroll net</th><th>Paid</th></tr></thead><tbody id="reportPerformanceRows"><tr><td colspan="9">Loading...</td></tr></tbody></table></div>
      </div>

      <div class="card" id="whatsappInboxCard">
        <div class="topline"><div><p class="eyebrow">MESSAGING AUTOMATION</p><h3>WhatsApp Booking Inbox</h3></div><button class="secondary" type="button" onclick="loadWhatsAppInbox()">REFRESH</button></div>
        <p class="muted" id="whatsappInboxMessage">Incoming WhatsApp messages will appear here after the company connects Meta WhatsApp Cloud API. Select several messages to prepare a batch of bookings together.</p>
        <div class="topline"><div><button type="button" class="secondary" onclick="selectWhatsAppInboxMessages(true)">SELECT ALL</button> <button type="button" class="secondary" onclick="selectWhatsAppInboxMessages(false)">CLEAR SELECTION</button></div><button type="button" onclick="sendSelectedWhatsAppToBulkImport()">LOAD SELECTED MESSAGES</button></div>
        <div class="table-wrap"><table><thead><tr><th>Select</th><th>Received</th><th>Sender</th><th>Message</th><th>Type</th><th>Status</th><th>Action</th></tr></thead><tbody id="whatsappInboxRows"><tr><td colspan="7">Open this section to load messages.</td></tr></tbody></table></div>
      </div>

      <div class="card" id="customerRequestsCard">
        <div class="topline"><h3>Customer Ride Requests</h3><button class="secondary" type="button" onclick="loadCustomerBookingRequests()">REFRESH</button></div>
        <p class="muted" id="customerRequestMessage">Customer self-service requests appear here.</p>
        <div class="table-wrap"><table><thead><tr><th>Customer / Contact</th><th>Date</th><th>Journey</th><th>Vehicle</th><th>Notes</th><th>Status</th><th>Call</th><th>Booking</th></tr></thead><tbody id="customerRequestRows"><tr><td colspan="8">Open this section to load requests.</td></tr></tbody></table></div>
      </div>

      <div class="card" id="customerCRMCard">
        <div class="topline">
          <div><p class="eyebrow">CUSTOMER RELATIONSHIP MANAGEMENT</p><h3>Customer CRM & Booking History</h3></div>
          <div><button class="secondary" type="button" onclick="loadCustomerCRM()">REFRESH</button> <button class="secondary" type="button" onclick="exportCustomerCRM()">EXPORT CSV</button></div>
        </div>
        <div class="stats">
          <div class="stat"><span>Active Customers</span><strong id="crmActiveCount">—</strong></div>
          <div class="stat"><span>Corporate / Partners</span><strong id="crmBusinessCount">—</strong></div>
          <div class="stat"><span>Archived</span><strong id="crmArchivedCount">—</strong></div>
        </div>
        <p class="message" id="crmMessage">Manage private, corporate, hotel and travel-agent customer profiles.</p>
        <div class="form-grid">
          <div><label for="crmSearch">Search customers</label><input id="crmSearch" type="search" placeholder="Name, phone, email or company"></div>
          <div><label for="crmStatusFilter">Status</label><select id="crmStatusFilter"><option value="active">Active</option><option value="archived">Archived</option><option value="all">All customers</option></select></div>
        </div>
        <form id="customerCRMForm" class="card" style="padding:14px;margin:14px 0">
          <h3 id="crmFormTitle">Add Customer</h3>
          <input id="crmCustomerId" type="hidden">
          <div class="form-grid">
            <div><label for="crmFullName">Customer name *</label><input id="crmFullName" required maxlength="140"></div>
            <div><label for="crmPhone">Mobile / WhatsApp *</label><input id="crmPhone" required type="tel" maxlength="40" placeholder="+971 5X XXX XXXX"></div>
            <div><label for="crmEmail">Email</label><input id="crmEmail" type="email" maxlength="180"></div>
            <div><label for="crmCompany">Company / Hotel / Agency</label><input id="crmCompany" maxlength="160"></div>
            <div><label for="crmType">Customer type</label><select id="crmType"><option value="individual">Individual</option><option value="corporate">Corporate</option><option value="travel_agent">Travel Agent</option><option value="hotel_partner">Hotel Partner</option></select></div>
            <div><label for="crmLanguage">Preferred language</label><select id="crmLanguage"><option>English</option><option>Arabic</option><option>Urdu</option><option>Russian</option><option>Hindi</option><option>Other</option></select></div>
          </div>
          <label for="crmNotes">Customer notes / preferences</label><textarea id="crmNotes" maxlength="2000" rows="2" placeholder="Preferred vehicle, pickup instructions, billing preferences..."></textarea>
          <div class="topline"><span class="muted" id="crmFormHint">Customer contact information is visible to office roles only.</span><div><button type="submit" id="crmSaveButton">SAVE CUSTOMER</button> <button type="button" class="secondary" onclick="resetCustomerCRMForm()">CLEAR</button></div></div>
        </form>
        <div class="table-wrap"><table><thead><tr><th>Customer</th><th>Contact</th><th>Type / Language</th><th>Bookings</th><th>Last Booking</th><th>Status</th><th>Actions</th></tr></thead><tbody id="crmCustomerRows"><tr><td colspan="7">Open Customer CRM to load records.</td></tr></tbody></table></div>
        <div id="crmHistoryPanel" class="card" style="display:none;margin-top:14px"></div>
      </div>

      <div class="card" id="invoiceManagement" style="display:${["admin","manager"].includes(String(profile.role || "").toLowerCase()) ? "block" : "none"}">
        <div class="topline">
          <div><p class="eyebrow">FINANCE · BILLING & TAX</p><h3>Invoices & VAT Billing</h3><p class="muted">Create customer invoices, track payments and export the invoice register.</p></div>
          <div><button class="secondary" type="button" onclick="loadInvoices()">REFRESH</button> <button class="secondary" type="button" onclick="exportInvoices()">EXPORT</button></div>
        </div>
        <div class="stats">
          <div class="stat"><span>Invoices</span><strong id="invoiceCount">—</strong></div>
          <div class="stat"><span>Paid (AED)</span><strong id="invoicePaidTotal">—</strong></div>
          <div class="stat"><span>Outstanding (AED)</span><strong id="invoiceOutstandingTotal">—</strong></div>
        </div>
        <p class="message" id="invoiceMessage">Invoice register ready. Select a customer or booking to prefill details.</p>
        <details class="card" style="padding:14px;margin:12px 0">
          <summary><strong>Company Billing Identity & VAT Settings</strong></summary>
          <p class="muted">Store the registered supplier details once. Each new invoice keeps a snapshot of these details.</p>
          <form id="companyBillingForm">
            <div class="form-grid">
              <div><label for="companyLegalName">Legal company name *</label><input id="companyLegalName" required maxlength="180"></div>
              <div><label for="companyTRN">UAE Tax Registration Number (TRN)</label><input id="companyTRN" maxlength="40" placeholder="Enter the registered TRN"></div>
              <div><label for="companyPhone">Company phone</label><input id="companyPhone" type="tel" maxlength="40"></div>
              <div><label for="companyEmail">Billing email</label><input id="companyEmail" type="email" maxlength="180"></div>
              <div><label for="companyWebsite">Website</label><input id="companyWebsite" type="url" maxlength="180"></div>
              <div><label for="companyDefaultVatRate">Default VAT rate (%)</label><input id="companyDefaultVatRate" type="number" min="0" max="100" step="0.01"></div>
            </div>
            <label for="companyAddress">Registered business address</label>
            <textarea id="companyAddress" rows="2" maxlength="1000"></textarea>
            <button type="submit" id="companyBillingSaveButton">SAVE COMPANY SETTINGS</button>
            <span class="muted" id="companyBillingMessage">Admin-only editing. Managers can view these details.</span>
          </form>
        </details>
        <form id="invoiceForm" class="card" style="padding:14px;margin:14px 0">
          <h3>Create Invoice</h3>
          <div class="form-grid">
            <div><label for="invoiceBooking">Link Booking (optional)</label><select id="invoiceBooking"><option value="">No linked booking</option></select></div>
            <div><label for="invoiceCustomer">CRM Customer (optional)</label><select id="invoiceCustomer"><option value="">Select customer</option></select></div>
            <div><label for="invoiceDate">Invoice date *</label><input id="invoiceDate" type="date" required></div>
            <div><label for="invoiceDueDate">Due date</label><input id="invoiceDueDate" type="date"></div>
            <div><label for="invoiceCustomerName">Bill to / Customer name *</label><input id="invoiceCustomerName" required maxlength="160"></div>
            <div><label for="invoiceCustomerPhone">Customer phone</label><input id="invoiceCustomerPhone" type="tel" maxlength="40"></div>
            <div><label for="invoiceCompany">Company / Hotel</label><input id="invoiceCompany" maxlength="160"></div>
            <div><label for="invoiceStatus">Initial status</label><select id="invoiceStatus"><option value="draft">Draft</option><option value="sent">Sent to customer</option></select></div>
          </div>
          <label for="invoiceDescription">Service description *</label>
          <textarea id="invoiceDescription" required maxlength="2000" rows="2" placeholder="Chauffeur transfer, airport pickup, hourly service..."></textarea>
          <div class="form-grid">
            <div><label for="invoiceSubtotal">Subtotal (AED) *</label><input id="invoiceSubtotal" type="number" min="0" step="0.01" required value="0"></div>
            <div><label for="invoiceVatRate">VAT rate (%)</label><input id="invoiceVatRate" type="number" min="0" max="100" step="0.01" value="5"></div>
            <div><label>VAT amount (AED)</label><input id="invoiceVatAmount" readonly value="0.00"></div>
            <div><label>Total (AED)</label><input id="invoiceTotalAmount" readonly value="0.00"></div>
          </div>
          <label for="invoiceNotes">Internal notes</label><textarea id="invoiceNotes" maxlength="1500" rows="2"></textarea>
          <button type="submit" id="invoiceSaveButton">CREATE INVOICE</button>
        </form>
        <div class="form-grid">
          <div><label for="invoiceFilterStatus">Filter by status</label><select id="invoiceFilterStatus"><option value="all">All statuses</option><option value="draft">Draft</option><option value="sent">Sent</option><option value="paid">Paid</option><option value="void">Void</option></select></div>
          <div><label for="invoiceSearch">Search invoice / customer</label><input id="invoiceSearch" type="search" placeholder="Invoice number, customer, booking"></div>
        </div>
        <div class="table-wrap"><table><thead><tr><th>Invoice</th><th>Date</th><th>Customer</th><th>Subtotal</th><th>VAT</th><th>Total</th><th>Status</th><th>Actions</th></tr></thead><tbody id="invoiceRows"><tr><td colspan="8">Open Invoices & VAT Billing to load records.</td></tr></tbody></table></div>
        <div id="invoiceAuditPanel" class="card" style="display:none;margin-top:14px"></div>
      </div>

      <div class="card" id="financeManagement">
        <div class="topline">
          <h3>Finance & Expense Management</h3>
          <button class="secondary" type="button" onclick="loadFinanceExpenses()">REFRESH FINANCE</button>
        </div>
        <div class="stats">
          <div class="stat"><span>Total Expenses (AED)</span><strong id="financeTotal">0.00</strong></div>
          <div class="stat"><span>Expense Records</span><strong id="financeCount">0</strong></div>
          <div class="stat"><span>Average Expense (AED)</span><strong id="financeAverage">0.00</strong></div>
        </div>
        <h3 id="expenseFormTitle">Add Expense</h3>
        <form id="expenseForm">
          <input id="expenseRecordId" type="hidden">
          <label>Expense Category *</label>
          <select id="expenseCategory" required>
            <option value="Fuel">Fuel</option><option value="Vehicle Wash">Vehicle Wash</option>
            <option value="Car Supplies">Car Supplies (Water, Tissue, Perfume)</option>
            <option value="Salik / Parking">Salik / Parking</option>
            <option value="Internet / Network / Phone">Internet / Network / Phone</option>
            <option value="Office / Utility Bills">Office / Utility Bills</option>
            <option value="Maintenance / Repair">Maintenance / Repair</option>
            <option value="Insurance / Registration">Insurance / Registration</option>
            <option value="Other">Other</option>
          </select>
          <label>Amount (AED) *</label>
          <input id="expenseAmount" type="number" min="0.01" step="0.01" required placeholder="e.g. 150.00">
          <label>Expense Date *</label>
          <input id="expenseDate" type="date" required>
          <label>Description *</label>
          <input id="expenseDescription" maxlength="160" required placeholder="e.g. Fuel refill / car wash">
          <label>Vendor / Paid To</label>
          <input id="expenseVendor" maxlength="120" placeholder="Optional">
          <label>Payment Method</label>
          <select id="expensePaymentMethod"><option value="Cash">Cash</option><option value="Card">Card</option><option value="Bank Transfer">Bank Transfer</option><option value="Other">Other</option></select>
          <label>Vehicle (Optional)</label>
          <select id="expenseVehicle"><option value="">Not linked to a vehicle</option></select>
          <label>Driver (Optional)</label>
          <select id="expenseDriver"><option value="">Not linked to a driver</option></select>
          <label>Additional Notes</label>
          <textarea id="expenseNotes" rows="2" maxlength="500" placeholder="Optional notes"></textarea>
          <p class="muted" id="expenseMessage">Record business expenses.</p>
          <button type="submit" id="saveExpenseButton" class="full">SAVE EXPENSE</button>
          <button type="button" class="secondary full" onclick="resetExpenseForm()">CLEAR FORM</button>
        </form>
        <div class="topline">
          <div><label for="expenseStartDate">From Date</label><input id="expenseStartDate" type="date"></div>
          <div><label for="expenseEndDate">To Date</label><input id="expenseEndDate" type="date"></div>
          <div><button type="button" onclick="loadFinanceExpenses()">FILTER</button><button type="button" class="secondary" onclick="exportFinanceExpenses()">EXPORT CSV</button></div>
        </div>
        <p class="muted" id="financeMessage">Loading expenses...</p>
        <div class="table-wrap">
          <table><thead><tr><th>Date</th><th>Category</th><th>Description</th><th>Vehicle / Driver</th><th>Amount (AED)</th><th>Payment</th><th>Actions</th></tr></thead>
          <tbody id="financeExpenseRows"><tr><td colspan="7">Loading...</td></tr></tbody></table>
        </div>
      </div>

      <div class="card" id="financeLedgerCard">
        <div class="topline"><h3>Finance Ledger & Fleet Costs</h3><button class="secondary" type="button" onclick="loadFinanceLedger();loadFleetCostLogs()">REFRESH</button></div>
        <div class="stats"><div class="stat"><span>Income (AED)</span><strong id="ledgerIncome">0.00</strong></div><div class="stat"><span>Outgoing (AED)</span><strong id="ledgerOutgoing">0.00</strong></div><div class="stat"><span>Net (AED)</span><strong id="ledgerNet">0.00</strong></div></div>
        <div class="form-grid"><div><label>From</label><input id="ledgerStart" type="date"></div><div><label>To</label><input id="ledgerEnd" type="date"></div><div><button type="button" onclick="loadFinanceLedger()">FILTER</button><button class="secondary" type="button" id="ledgerExport">EXPORT EXCEL</button></div></div>
        <p class="muted" id="ledgerMessage">Income, bills, refunds and driver payouts.</p>
        <p class="muted">Fuel logs and vehicle maintenance records are automatically included in this ledger. Do not enter the same fuel or maintenance payment again as a manual finance entry, or totals may be duplicated.</p>
        <h3>Add Income / Bill / Payment</h3>
        <form id="ledgerForm" onsubmit="saveFinanceTransaction(event)">
          <div class="form-grid"><div><label>Date *</label><input id="ledgerDate" type="date" required></div><div><label>Type *</label><select id="ledgerType"><option value="income">Income</option><option value="bill">Bill / Company Expense</option><option value="driver_payout">Driver Payout</option><option value="refund">Refund</option><option value="other">Other</option></select></div></div>
          <div class="form-grid"><div><label>Category *</label><input id="ledgerCategory" required placeholder="Trip revenue, monthly bill, salary..."></div><div><label>Amount AED *</label><input id="ledgerAmount" type="number" min="0.01" step="0.01" required></div></div>
          <label>Description *</label><input id="ledgerDescription" required maxlength="500">
          <div class="form-grid"><div><label>Customer / Vendor / Driver</label><input id="ledgerCounterparty"></div><div><label>Payment Method</label><select id="ledgerPayment"><option>Cash</option><option>Card</option><option>Bank Transfer</option><option>Online</option><option>Other</option></select></div></div>
          <label>Invoice / Reference Number</label><input id="ledgerReference">
          <button type="submit">SAVE FINANCE ENTRY</button><p class="message" id="ledgerFormMessage"></p>
        </form>
        <div class="table-wrap"><table><thead><tr><th>Date</th><th>Type</th><th>Category</th><th>Description</th><th>Counterparty</th><th>Amount</th><th>Payment</th></tr></thead><tbody id="ledgerRows"><tr><td colspan="7">Select a date range.</td></tr></tbody></table></div>
        <hr><h3>Fuel Logs</h3>
        <form id="fuelForm" onsubmit="saveFuelLog(event)">
          <input id="fuelRecordId" type="hidden"><input id="fuelOriginalOdometer" type="hidden"><input id="fuelOriginalVehicle" type="hidden">
          <div class="form-grid"><div><label>Date</label><input id="fuelDate" type="date" required></div><div><label>Vehicle</label><select id="fuelVehicle" required><option value="">Select vehicle</option></select></div></div>
          <div class="form-grid"><div><label>Driver</label><select id="fuelDriver"><option value="">Select driver</option></select></div><div><label>Litres</label><input id="fuelLiters" type="number" min="0.01" step="0.01"></div><div><label>Amount AED</label><input id="fuelAmount" type="number" min="0.01" step="0.01" required></div></div>
          <div class="form-grid"><div><label>Odometer KM</label><input id="fuelOdometer" type="number" min="0"></div><div><label>Fuel Station</label><input id="fuelStation"></div><div><label>Payment</label><select id="fuelPayment"><option>Card</option><option>Cash</option><option>Company Account</option></select></div></div>
          <div class="dispatch-filter-row"><button id="saveFuelLogButton" type="submit">SAVE FUEL LOG</button><button id="cancelFuelEditButton" class="secondary" type="button" onclick="resetFuelForm()" hidden>EXIT EDIT</button></div>
          <p class="message" id="fuelMessage"></p>
        </form>
        <div class="table-wrap"><table><thead><tr><th>Date</th><th>Vehicle</th><th>Litres</th><th>Amount AED</th><th>Station</th><th>Actions</th></tr></thead><tbody id="fuelRows"></tbody></table></div>
        <hr><h3>Vehicle Maintenance</h3>
        <form id="serviceForm" onsubmit="saveMaintenanceRecord(event)">
          <input id="serviceRecordId" type="hidden">
          <div class="form-grid"><div><label>Service Date</label><input id="serviceDate" type="date" required></div><div><label>Vehicle</label><select id="serviceVehicle" required><option value="">Select vehicle</option></select></div><div><label>Service Type</label><input id="serviceType" required placeholder="Oil, tyres, repair..."></div></div>
          <div class="form-grid"><div><label>Amount AED</label><input id="serviceAmount" type="number" min="0" step="0.01" value="0"></div><div><label>Odometer KM</label><input id="serviceOdometer" type="number" min="0"></div><div><label>Workshop</label><input id="serviceWorkshop"></div></div>
          <div class="form-grid"><div><label>Next Service Date</label><input id="serviceNextDate" type="date"></div><div><label>Next Service Odometer KM</label><input id="serviceNextOdometer" type="number" min="0" step="1" placeholder="e.g. 85000"></div><div><label>Notes</label><input id="serviceNotes"></div></div>
          <button type="submit" id="saveServiceButton">SAVE MAINTENANCE RECORD</button><button type="button" class="secondary" onclick="resetMaintenanceForm()">CLEAR / NEW SERVICE</button><p class="message" id="serviceMessage"></p>
        </form>
        <div class="table-wrap"><table><thead><tr><th>Date</th><th>Vehicle</th><th>Service</th><th>Amount</th><th>Workshop</th><th>Next Due Date / KM</th><th>Actions</th></tr></thead><tbody id="maintenanceRows"></tbody></table></div>
      </div>

      ${String(profile.role || "").toLowerCase() === "admin" ? `
      <div class="card" id="payrollManagement">
        <div class="topline"><div><p class="eyebrow">HUMAN RESOURCES · PAYROLL</p><h3>Monthly Driver Salary Sheet</h3></div><button class="secondary" type="button" onclick="loadDriverPayroll()">REFRESH</button></div>
        <p class="muted">Record basic salary, trip commission, bonus, deductions, advances and payments. Net salary and remaining balance calculate automatically. Saving a new payment also records it in Finance Ledger.</p>
        <div class="form-grid"><div><label>Salary Month *</label><input id="payrollMonth" type="month" required></div><div><label>Driver *</label><select id="payrollDriver" required><option value="">Select driver</option></select></div></div>
        <form id="payrollForm" onsubmit="saveDriverPayroll(event)">
          <div class="form-grid"><div><label>Basic Salary (AED)</label><input id="payrollBasic" type="number" min="0" step="0.01" value="0" required></div><div><label>Trip Commission (AED)</label><input id="payrollCommission" type="number" min="0" step="0.01" value="0" required></div><div><label>Bonus (AED)</label><input id="payrollBonus" type="number" min="0" step="0.01" value="0" required></div></div>
          <div class="form-grid"><div><label>Deductions (AED)</label><input id="payrollDeductions" type="number" min="0" step="0.01" value="0" required></div><div><label>Salary Advance (AED)</label><input id="payrollAdvances" type="number" min="0" step="0.01" value="0" required></div><div><label>Amount Paid (AED)</label><input id="payrollPaid" type="number" min="0" step="0.01" value="0" required></div></div>
          <div class="stats"><div class="stat"><span>Net Salary (AED)</span><strong id="payrollNet">0.00</strong></div><div class="stat"><span>Remaining (AED)</span><strong id="payrollBalance">0.00</strong></div><div class="stat"><span>Payment Status</span><strong id="payrollStatus">Pending</strong></div></div>
          <label>Notes</label><input id="payrollNotes" maxlength="500" placeholder="Optional salary note">
          <button class="full" type="submit" id="payrollSaveButton">SAVE / UPDATE SALARY SHEET</button><p class="message" id="payrollMessage"></p>
        </form>
        <div class="topline"><h3>Monthly Salary Register</h3><button type="button" class="secondary" onclick="exportDriverPayroll()">EXPORT EXCEL</button></div>
        <div class="table-wrap"><table><thead><tr><th>Driver</th><th>Basic</th><th>Commission</th><th>Bonus</th><th>Deductions</th><th>Advance</th><th>Net Salary</th><th>Paid</th><th>Balance</th><th>Status</th></tr></thead><tbody id="payrollRows"><tr><td colspan="10">Select a month.</td></tr></tbody></table></div>
      </div>` : ''}
      <div class="card" id="staffManagement">
        <div class="topline"><div><p class="eyebrow">HUMAN RESOURCES</p><h3>Office Staff Management</h3><p class="muted">Office Staff accounts require admin approval. Staff can be registered from Create Company Account.</p></div><button class="secondary" type="button" onclick="loadOfficeStaff()">REFRESH STAFF</button></div>
        <div class="table-wrap"><table><thead><tr><th>Name</th><th>Role</th><th>Mobile</th><th>Status</th></tr></thead><tbody id="officeStaffRows"><tr><td colspan="4">Loading staff...</td></tr></tbody></table></div>
        <hr><h4>Staff Attendance</h4>
        <div class="form-grid"><div><label>Staff Member</label><select id="staffAttendancePerson"><option value="">Select staff</option></select></div><div><label>Date</label><input id="staffAttendanceDate" type="date"></div><div><label>Status</label><select id="staffAttendanceStatus"><option value="present">Present</option><option value="late">Late</option><option value="absent">Absent</option><option value="off">Off</option><option value="leave">Leave</option></select></div></div>
        <div class="form-grid"><div><label>Clock In</label><input id="staffClockIn" type="time"></div><div><label>Clock Out</label><input id="staffClockOut" type="time"></div></div>
        <label>Notes</label><input id="staffAttendanceNotes" maxlength="300"><button type="button" onclick="saveStaffAttendance()">SAVE STAFF ATTENDANCE</button><p class="message" id="staffAttendanceMessage"></p>
        <div class="table-wrap"><table><thead><tr><th>Staff</th><th>Date</th><th>Status</th><th>Clock In</th><th>Clock Out</th><th>Notes</th></tr></thead><tbody id="staffAttendanceRows"><tr><td colspan="6">Select a date.</td></tr></tbody></table></div>
        ${String(profile.role || "").toLowerCase() !== "staff" ? `
        <hr><h4>Staff Monthly Payroll</h4>
        <div class="form-grid"><div><label>Month</label><input id="staffPayrollMonth" type="month"></div><div><label>Staff Member</label><select id="staffPayrollPerson"><option value="">Select staff</option></select></div></div>
        <div class="form-grid"><div><label>Basic Salary AED</label><input id="staffPayrollBasic" type="number" min="0" step="0.01" value="0"></div><div><label>Bonus AED</label><input id="staffPayrollBonus" type="number" min="0" step="0.01" value="0"></div><div><label>Deductions AED</label><input id="staffPayrollDeductions" type="number" min="0" step="0.01" value="0"></div></div>
        <div class="form-grid"><div><label>Advance AED</label><input id="staffPayrollAdvances" type="number" min="0" step="0.01" value="0"></div><div><label>Paid AED</label><input id="staffPayrollPaid" type="number" min="0" step="0.01" value="0"></div><div><label>Net Payable AED</label><strong id="staffPayrollNet">0.00</strong></div></div>
        <label>Payroll Notes</label><input id="staffPayrollNotes" maxlength="500"><button type="button" onclick="saveStaffPayroll()">SAVE STAFF PAYROLL</button><p class="message" id="staffPayrollMessage"></p>
        <div class="topline"><h4>Staff Salary Register</h4><button type="button" class="secondary" onclick="exportStaffPayroll()">EXPORT EXCEL</button></div>
        <div class="table-wrap"><table><thead><tr><th>Staff</th><th>Month</th><th>Net Payable</th><th>Paid</th><th>Balance</th></tr></thead><tbody id="staffPayrollRows"><tr><td colspan="5">Select month.</td></tr></tbody></table></div>` : ""}
      </div>

      <div class="card" id="fleetIntegrationsCard">
        <div class="topline"><div><p class="eyebrow">FLEET ACCOUNTS · SETTLEMENTS</p><h3>Ride Platforms, Salik & Fuel Imports</h3><p class="muted">Import official CSV/XLSX statements and reconcile every trip, toll and refuel against the YESBOSS driver and vehicle register.</p></div><button class="secondary" type="button" onclick="loadFleetIntegrations()">REFRESH DATA</button></div>
        <p class="muted">Provider portals: <a href="https://supplier.uber.com/" target="_blank" rel="noopener">Uber Fleet</a> · <a href="https://pro-partners.yango.com/en-ae" target="_blank" rel="noopener">Yango Fleetroom</a> · <a href="https://bolt.eu/en-ae/fleet/" target="_blank" rel="noopener">Bolt Fleet</a> · <a href="https://www.salik.ae/" target="_blank" rel="noopener">Salik</a> · <a href="https://enoclink.ae/" target="_blank" rel="noopener">ENOC Link</a></p>
        <div class="stats">
          <div class="stat"><span>Uber Net (AED)</span><strong id="platformUberTotal">0.00</strong></div>
          <div class="stat"><span>Yango Net (AED)</span><strong id="platformYangoTotal">0.00</strong></div>
          <div class="stat"><span>Bolt Net (AED)</span><strong id="platformBoltTotal">0.00</strong></div>
          <div class="stat"><span>Salik + Fuel (AED)</span><strong id="fleetTollFuelTotal">0.00</strong></div>
        </div>
        <hr><h4>Uber / Yango / Bolt Earnings Import</h4>
        <p class="muted">Download the trip/earnings CSV or Excel report from each fleet portal, choose its platform, then import. The system matches driver and plate where possible and prevents re-importing the same trip ID.</p>
        <div class="form-grid"><div><label>Platform</label><select id="platformImportType"><option value="uber">Uber</option><option value="yango">Yango</option><option value="bolt">Bolt</option></select></div><div><label>Platform Statement (.csv / .xlsx)</label><input id="platformImportFile" type="file" accept=".csv,.xlsx,.xls"></div></div>
        <button type="button" onclick="importPlatformStatement()">IMPORT PLATFORM REPORT</button><button type="button" class="secondary" onclick="downloadPlatformTemplate()">DOWNLOAD TEMPLATE</button><p class="message" id="platformImportMessage"></p>
        <div class="table-wrap"><table><thead><tr><th>Platform</th><th>Date</th><th>Trip ID</th><th>Driver</th><th>Plate</th><th>Gross</th><th>Commission</th><th>Net</th></tr></thead><tbody id="platformImportRows"><tr><td colspan="8">No imported platform trips yet.</td></tr></tbody></table></div>
        <hr><h4>Dubai Salik Toll Import</h4>
        <p class="muted">Import your Salik trip history / transaction statement. It should include transaction ID, date/time, plate, toll gate and amount. Salik trips are saved vehicle-wise and duplicate transaction IDs are skipped.</p>
        <label>Salik Statement (.csv / .xlsx)</label><input id="salikImportFile" type="file" accept=".csv,.xlsx,.xls">
        <button type="button" onclick="importSalikStatement()">IMPORT SALIK TRANSACTIONS</button><button type="button" class="secondary" onclick="downloadSalikTemplate()">DOWNLOAD TEMPLATE</button><p class="message" id="salikImportMessage"></p>
        <div class="table-wrap"><table><thead><tr><th>Date / Time</th><th>Plate</th><th>Toll Gate</th><th>Direction</th><th>Amount AED</th><th>Reference</th></tr></thead><tbody id="salikImportRows"><tr><td colspan="6">No Salik transactions yet.</td></tr></tbody></table></div>
        <hr><h4>Fuel / ENOC Link / ENOC ViP / ADNOC Import</h4>
        <p class="muted">Import fuel-card or ENOC Link transaction reports with date, vehicle plate, litres, amount and transaction reference. Fuel logs also remain available for manual entry in Income, Fuel & Maintenance.</p>
        <div class="form-grid"><div><label>Fuel Provider</label><select id="fuelImportProvider"><option value="enoc_link">ENOC Link</option><option value="enoc_vip">ENOC ViP / EFI</option><option value="adnoc">ADNOC</option><option value="eppco">EPPCO</option><option value="other">Other</option></select></div><div><label>Fuel Statement (.csv / .xlsx)</label><input id="fuelImportFile" type="file" accept=".csv,.xlsx,.xls"></div></div>
        <button type="button" onclick="importFuelStatement()">IMPORT FUEL REPORT</button><button type="button" class="secondary" onclick="downloadFuelTemplate()">DOWNLOAD TEMPLATE</button><p class="message" id="fuelImportMessage"></p>
        <div class="table-wrap"><table><thead><tr><th>Date</th><th>Provider</th><th>Plate</th><th>Litres</th><th>Amount AED</th><th>Reference</th></tr></thead><tbody id="fuelImportRows"><tr><td colspan="6">No imported fuel transactions yet.</td></tr></tbody></table></div>
        <p class="muted">Provider API status: file-based import is ready. Direct Salik / ENOC Link / ride-platform API sync requires provider-issued API access and approved credentials; no passwords are stored in this app.</p>
      </div>

      <div class="card" id="peopleOperations">
        <div class="topline"><div><p class="eyebrow">HUMAN RESOURCES · OPERATIONS</p><h3>Driver Shifts, Attendance & Leave</h3><p class="muted">Plan shifts, record daily attendance and review leave requests.</p></div><button class="secondary" type="button" onclick="loadPeopleOperations()">REFRESH</button></div>
        <h4>Schedule / Edit a Driver Shift</h4>
        <form id="driverShiftForm" onsubmit="saveDriverShift(event)">
          <input id="shiftRecordId" type="hidden">
          <div class="form-grid">
            <div><label>Driver *</label><select id="shiftDriver" required><option value="">Select driver</option></select></div>
            <div><label>Shift Starts *</label><input id="shiftStart" type="datetime-local" required></div>
            <div><label>Shift Ends *</label><input id="shiftEnd" type="datetime-local" required></div>
            <div><label>Shift Status</label><select id="shiftStatus"><option value="scheduled">Scheduled</option><option value="confirmed">Confirmed</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></select></div>
          </div>
          <label>Shift Notes</label><input id="shiftNotes" maxlength="300">
          <div class="dispatch-filter-row"><button id="saveDriverShiftButton" type="submit">SAVE DRIVER SHIFT</button><button id="cancelDriverShiftEdit" class="secondary" type="button" onclick="resetDriverShiftForm()" hidden>EXIT EDIT</button></div>
          <p id="shiftMessage" class="message" aria-live="polite"></p>
        </form>
        <div class="topline"><h4>Upcoming / Recent Shifts</h4><span id="shiftSummary" class="muted"></span></div>
        <div class="table-wrap"><table><thead><tr><th>Driver</th><th>Start</th><th>End</th><th>Status</th><th>Notes</th><th>Actions</th></tr></thead><tbody id="shiftRows"></tbody></table></div>
        <hr><h4>Daily Attendance Register</h4><div class="form-grid"><div><label>Date</label><input id="attendanceDate" type="date"></div><div><label>Driver</label><select id="attendanceDriver"><option value="">Select driver</option></select></div><div><label>Status</label><select id="attendanceStatus"><option value="present">Present</option><option value="late">Late</option><option value="absent">Absent</option><option value="off">Off</option><option value="leave">Leave</option></select></div></div>
        <div class="form-grid"><div><label>Clock In</label><input id="attendanceClockIn" type="time"></div><div><label>Clock Out</label><input id="attendanceClockOut" type="time"></div></div><label>Note</label><input id="attendanceNotes" maxlength="300"><button type="button" onclick="saveDriverAttendance()">SAVE ATTENDANCE</button><p id="attendanceMessage" class="message"></p>
        <div class="table-wrap"><table><thead><tr><th>Driver</th><th>Date</th><th>Status</th><th>In</th><th>Out</th><th>Note</th></tr></thead><tbody id="attendanceRows"></tbody></table></div>
        <hr><div class="topline"><h4>Leave Requests</h4><span id="leaveSummary" class="muted"></span></div><div class="table-wrap"><table><thead><tr><th>Driver</th><th>Dates</th><th>Type</th><th>Reason</th><th>Status</th><th>Review</th></tr></thead><tbody id="leaveRows"></tbody></table></div>
        <p class="muted">Operational records only; verify company policy before payroll or legal decisions.</p>
      </div>
      <div class="card" id="vehicleManagement">
        <div class="topline">
          <h3>Vehicle Management</h3>
          <div class="dispatch-filter-row">
            <button class="secondary" type="button" onclick="exportFleetRegister()">EXPORT FLEET EXCEL</button>
            <button class="secondary" type="button" onclick="loadVehicles()">REFRESH VEHICLES</button>
          </div>
        </div>
        <section class="card" style="margin:14px 0;background:#172631;border-color:#38bdf855">
          <div class="topline"><div><p class="eyebrow">FLEET CONTROL CENTRE</p><h3>Compliance & Service Alerts</h3><p class="muted">Registration, insurance and preventive maintenance visibility.</p></div><button class="secondary" type="button" onclick="loadFleetCompliance()">REFRESH ALERTS</button></div>
          <div class="stats" id="fleetComplianceStats">
            <div class="stat"><span>Fleet Vehicles</span><strong id="fleetTotalCount">—</strong></div>
            <div class="stat"><span>Expired Documents</span><strong id="fleetExpiredCount">—</strong></div>
            <div class="stat"><span>Due Within 30 Days</span><strong id="fleetDueCount">—</strong></div>
            <div class="stat"><span>Overdue Service</span><strong id="fleetServiceCount">—</strong></div>
          </div>
          <div class="table-wrap"><table><thead><tr><th>Vehicle</th><th>Plate</th><th>Alert</th><th>Due Date</th><th>Priority</th></tr></thead><tbody id="fleetComplianceRows"><tr><td colspan="5">Loading fleet compliance...</td></tr></tbody></table></div>
          <p class="muted" id="fleetComplianceMessage">Alerts are based on dates saved in vehicle and maintenance records. They do not automatically block dispatch.</p>
        </section>
        <form id="vehicleForm">
          <input id="vehicleRecordId" type="hidden">
          <label>Make / Model (Vehicle Name) *</label>
          <input id="vehicleMakeModel" required list="vehicleNameOptions" placeholder="e.g. BYD, Lexus, Tesla, Mercedes-Benz, BMW, GMC, Viano">
          <datalist id="vehicleNameOptions">
            <option value="BYD"></option><option value="Lexus"></option><option value="Tesla"></option>
            <option value="Mercedes-Benz"></option><option value="BMW"></option><option value="GMC"></option>
            <option value="Viano"></option>
          </datalist>
          <label>Vehicle Type *</label>
          <select id="vehicleType" required><option value="Sedan">Sedan</option><option value="SUV">SUV</option><option value="Van">Van / Family</option></select>
          <label>Vehicle Color *</label>
          <input id="vehicleColor" required value="Black" placeholder="e.g. Black">
          <label>Plate Number *</label>
          <input id="vehiclePlate" required placeholder="Enter plate number">
          <label>Salik Tag Reference (optional)</label>
          <input id="vehicleSalikTag" maxlength="100" placeholder="Salik tag / account reference">
          <label>ENOC Fuel Card / ViP EFI Chip Reference (optional)</label>
          <input id="vehicleFuelCard" maxlength="100" placeholder="Fuel card / ViP chip number">
          <label>Ownership Type</label>
          <select id="vehicleOwnership"><option value="company">Company Owned</option><option value="leased">Leased</option><option value="third_party">Third-party / Owner Supplied</option></select>
          <label>Owner / Leasing Company</label>
          <input id="vehicleOwnerName" maxlength="120" placeholder="Company or owner name">
          <label>Registration Expiry</label>
          <input id="vehicleRegistrationExpiry" type="date">
          <label>Insurance Expiry</label>
          <input id="vehicleInsuranceExpiry" type="date">
          <label>Insurance Provider</label>
          <input id="vehicleInsuranceProvider" maxlength="120" placeholder="Insurance company">
          <label>Vehicle Status</label>
          <select id="vehicleStatus"><option value="active">Active</option><option value="inactive">Inactive</option></select>
          <label>Assign Driver</label>
          <select id="vehicleDriver"><option value="">No Driver Assigned</option></select>
          <p class="muted" id="vehicleMessage">Loading vehicles...</p>
          <button type="submit" id="saveVehicleButton" class="full">SAVE VEHICLE</button>
          <button type="button" class="secondary full" onclick="resetVehicleForm()">CLEAR FORM</button>
        </form>
        <input id="vehicleDirectorySearch" type="search" placeholder="Search plate, make/model, driver, owner or status" oninput="filterVehicleDirectory()">
        <div class="table-wrap">
          <table>
            <thead><tr><th>Vehicle</th><th>Type</th><th>Color</th><th>Plate Number</th><th>Ownership</th><th>Owner</th><th>Registration / Insurance Expiry</th><th>Driver</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody id="vehicleRows"><tr><td colspan="10">Loading...</td></tr></tbody>
          </table>
        </div>
        <section class="fleet-performance" id="fleetPerformancePanel">
          <div class="topline"><div><p class="eyebrow">FLEET OPERATIONS</p><h3>Vehicle Cost & Utilization Control</h3></div>
            <div class="button-row"><select id="fleetCostPeriod" onchange="loadFleetPerformance()"><option value="30">Last 30 days</option><option value="90" selected>Last 90 days</option><option value="365">Last 12 months</option></select>
              <button type="button" class="secondary" onclick="loadFleetPerformance()">REFRESH</button><button type="button" onclick="exportFleetPerformance()">EXPORT EXCEL</button></div>
          </div>
          <p class="muted">Combines manual and imported fuel, maintenance, vehicle expenses, Salik and ride-platform settlements. Fuel records are fingerprint-deduplicated; only AED platform amounts are included.</p>
          <div class="stats">
            <div class="stat"><span>Vehicles / Active</span><strong id="fleetPerfVehicleCount">— / —</strong><small id="fleetPerfActiveCount">— active</small></div>
            <div class="stat"><span>Fuel Cost · AED</span><strong id="fleetPerfFuel">—</strong></div>
            <div class="stat"><span>Maintenance · AED</span><strong id="fleetPerfMaintenance">—</strong></div>
            <div class="stat"><span>Other Vehicle Costs · AED</span><strong id="fleetPerfOther">—</strong></div>
            <div class="stat"><span>Salik · AED</span><strong id="fleetPerfSalik">—</strong></div>
            <div class="stat"><span>Total Fleet Cost · AED</span><strong id="fleetPerfTotalCost">—</strong></div>
            <div class="stat"><span>Platform Net · AED</span><strong id="fleetPerfRevenue">—</strong></div>
            <div class="stat"><span>Recorded Platform Trips</span><strong id="fleetPerfTrips">—</strong></div>
          </div>
          <div class="table-wrap"><table><thead><tr><th>Vehicle</th><th>Plate</th><th>Type</th><th>Status</th><th>Trips</th><th>Fuel AED</th><th>Service AED</th><th>Other AED</th><th>Salik AED</th><th>Total Cost AED</th><th>Distance KM</th><th>Est. KM/L</th><th>Cost / KM</th><th>Platform Net AED</th></tr></thead><tbody id="fleetPerformanceRows"><tr><td colspan="14">Loading fleet analytics...</td></tr></tbody></table></div>
          <p class="message" id="fleetPerformanceMessage">Fleet cost and utilization analytics are ready.</p>
        </section>
      </div>

      <div class="card" id="globalSearchCard">
        <div class="topline"><h3>Global Search</h3><span class="muted">Bookings · Drivers · Vehicles</span></div>
        <input id="globalSearchInput" type="search" placeholder="Search guest, driver, booking reference, phone or plate number" oninput="runGlobalSearch()">
        <div id="globalSearchResults" class="muted">Start typing to search company records you are permitted to view.</div>
      </div>

      <div class="card" id="liveLocationMonitor">
        <div class="topline"><h3>Live Driver Locations</h3><button type="button" class="secondary" onclick="loadLiveLocationMonitor()">REFRESH LOCATIONS</button></div>
        <p class="muted">Only drivers who start location sharing during an active trip appear here. Locations older than 2 minutes are marked stale.</p>
        <div id="liveLocationRows" class="muted">Open this section to load active location shares.</div>
      </div>
      <div class="card" id="driverManagement">
        <div class="topline">
          <h3>Driver Management</h3>
          <button class="secondary" type="button" onclick="loadDriverManagement()">REFRESH DRIVERS</button>
        </div>
        <p class="muted" id="driverManagementMessage">Loading drivers...</p>
        <input id="driverDirectorySearch" type="search" placeholder="Search driver name or Driver ID" oninput="filterDriverDirectory()">
        <div class="table-wrap">
          <table>
            <thead><tr><th>Driver</th><th>Driver ID</th><th>Account</th><th>Document Compliance</th><th>Action</th></tr></thead>
            <tbody id="driverManagementRows"><tr><td colspan="5">Loading...</td></tr></tbody>
          </table>
        </div>
      </div>

      <div class="card" id="driverDeviceManagement">
        <div class="topline">
          <h3>Driver Device Approval</h3>
          <button class="secondary" type="button" onclick="loadDriverDeviceRequests()">REFRESH REQUESTS</button>
        </div>
        <p class="muted">Approve one registered phone for each driver account. A different phone will require admin approval.</p>
        <p class="message" id="deviceRequestMessage">Loading device requests...</p>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Driver</th><th>Device ID</th><th>Requested</th><th>Status</th><th>Action</th></tr></thead>
            <tbody id="driverDeviceRows"><tr><td colspan="4">Loading...</td></tr></tbody>
          </table>
        </div>
      </div>

      <div class="card" id="bulkBookingImport">
        <h3>Bulk Booking Import & Auto Dispatch</h3>
        <p class="muted">Paste multiple WhatsApp booking messages below. Separate each booking with a blank line. Review the parsed details before importing.</p>
        <label>Import WhatsApp booking text</label>
        <input id="bulkBookingFile" type="file" accept=".txt,.csv,text/plain,text/csv" onchange="readWhatsAppBookingFile(event)">
        <p class="muted">You can paste copied WhatsApp messages or upload a saved .txt/.csv booking export. Keep one booking per blank-line-separated block.</p>
        <label>WhatsApp Booking Messages</label>
        <textarea id="bulkBookingText" rows="10" placeholder="Customer: IZOITKO KRISTINA
From: DWC
To: Voco Dubai The Palm
Flight: DP 793
Transfer: Arrival
Pickup time: 5:35 PM
Date: 13-DEC-2026 (SUN)
Reference: Alkhalidia

Customer: Another Guest
From: DXB Terminal 3
To: Downtown Dubai
Flight: EK 123
Transfer: Arrival
Pickup time: 6:45 PM
Date: 13-DEC-2026"></textarea>
        <label><input id="bulkAutoAssign" type="checkbox" checked> Automatically assign available drivers (basic schedule + workload balancing)</label>
        <p class="muted">Dispatch checks active drivers, matching active vehicle class (Sedan / SUV / Van), existing driver and vehicle schedules, a minimum 60-minute scheduling gap, and balances daily / recent workload. Live GPS, road distance, traffic and flight API tracking are future integrations. If no suitable driver + vehicle is available, the booking stays Pending.</p>
        <button type="button" onclick="previewBulkBookings()">PREVIEW BOOKINGS</button>
        <div id="bulkBookingPreview" class="muted"></div>
        <button type="button" id="bulkImportButton" class="full" onclick="importBulkBookings()" disabled>IMPORT & ASSIGN BOOKINGS</button>
        <p class="message" id="bulkBookingMessage"></p>
      </div>
      <div class="card" id="bookingFormCard" style="display:none">
        <div class="topline"><div><h3>Create New Booking</h3><p class="muted">Enter passenger and trip information.</p></div><button class="secondary" type="button" onclick="closeBookingForm()">CLOSE</button></div>
        <form id="bookingForm">
          <label for="bookingCustomerId">Saved Customer (Optional)</label>
          <select id="bookingCustomerId" onchange="applyCRMCustomerToBooking()"><option value="">New / Walk-in Customer</option></select>
          <p class="muted">Choose an existing CRM customer to connect this booking with their history.</p>
          <label>Guest Name *</label>
          <input id="guestName" type="text" required placeholder="Enter guest name">

          <label>Guest Phone</label>
          <input id="guestPhone" type="tel" placeholder="Enter phone number">

          <label>Trip Type *</label>
          <select id="tripType" required>
            <option value="arrival">Arrival</option>
            <option value="departure">Departure</option>
            <option value="point_to_point">Point to Point</option>
          </select>
          <label>Passengers *</label>
          <input id="bookingPassengerCount" type="number" min="1" max="20" step="1" value="1" required>
          <label>Required Vehicle Class *</label>
          <select id="requiredVehicleType" required>
            <option value="Sedan">Sedan / Standard</option>
            <option value="SUV">SUV / Premium Family</option>
            <option value="Van">Van / Large Family & Luggage</option>
          </select>

          <label>Pickup Location *</label>
          <input id="pickupLocation" type="text" required placeholder="Pickup location">

          <label>Drop-off Location *</label>
          <input id="dropoffLocation" type="text" required placeholder="Drop-off location">

          <label>Flight Number</label>
          <input id="flightNumber" type="text" placeholder="Flight number">

          <label>Booking Date *</label>
          <input id="bookingDate" type="date" required>

          <label>Pickup Time *</label>
          <input id="pickupTime" type="time" required>

          <label>Assign Driver</label>
          <select id="assignedDriver">
            <option value="">No Driver Assigned</option>
          </select>

          <p class="muted" id="driverMessage">Loading active drivers...</p>

          <button class="full" id="createBookingButton" type="submit">
            CREATE BOOKING
          </button>

          <p class="message" id="createBookingMessage"></p>
        </form>
      </div>

      <div class="card" id="dailySchedule">
        <div class="topline">
          <div><p class="eyebrow">OPERATIONS · SMART DISPATCH</p><h3>Daily Dispatch Board</h3><p class="muted">Review driver workload, vehicle fit and same-time assignment conflicts before dispatch.</p></div>
          <div><button class="secondary" type="button" onclick="loadDailySchedule()">REFRESH SCHEDULE</button><button type="button" onclick="exportDailySchedule()">EXPORT CSV</button></div>
        </div>
        <label for="scheduleDate">Select Date</label>
        <input id="scheduleDate" type="date">
        <div class="dispatch-health-grid" aria-label="Dispatch health summary">
          <div class="dispatch-health-item"><span>Scheduled jobs</span><strong id="dispatchHealthTotal">—</strong></div>
          <div class="dispatch-health-item"><span>Unassigned</span><strong id="dispatchHealthUnassigned">—</strong></div>
          <div class="dispatch-health-item"><span>Overdue 15+ min</span><strong id="dispatchHealthOverdue">—</strong></div>
          <div class="dispatch-health-item"><span>Due within 60 min</span><strong id="dispatchHealthDueSoon">—</strong></div>
          <div class="dispatch-health-item"><span>Vehicle missing</span><strong id="dispatchHealthMissingVehicle">—</strong></div>
          <div class="dispatch-health-item"><span>Assigned</span><strong id="dispatchHealthAssigned">—</strong></div>
        </div>
        <p class="muted" id="dispatchHealthSummary" aria-live="polite">Dispatch health will appear after the schedule loads.</p>
        <div class="dispatch-filter-row" aria-label="Filter dispatch bookings">
          <button type="button" class="secondary" onclick="filterDailySchedule('all')">ALL BOOKINGS</button>
          <button type="button" class="secondary" onclick="filterDailySchedule('unassigned')">NEEDS DRIVER</button>
          <button type="button" class="secondary" onclick="filterDailySchedule('at-risk')">OVERDUE</button>
          <button type="button" class="secondary" onclick="filterDailySchedule('missing-vehicle')">NEEDS VEHICLE</button>
        </div>
        <p class="muted" id="scheduleMessage">Choose a date to view all bookings.</p>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Time</th><th>Reference</th><th>Guest</th><th>Trip</th><th>Pickup</th><th>Driver</th><th>Vehicle</th><th>Status</th><th>Dispatch Action</th></tr></thead>
            <tbody id="dailyScheduleRows"><tr><td colspan="9">Loading schedule...</td></tr></tbody>
          </table>
        </div>
      </div>

      <div id="bookingDetails"></div>

      <div class="card" id="recentBookingsCard">
        <div class="topline">
          <h3>Recent Bookings</h3>
          <button class="secondary" onclick="refreshDashboard()">REFRESH</button>
        </div>

        <p class="muted" id="bookingMessage">Loading bookings...</p>

        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Reference</th>
                <th>Guest</th>
                <th>Trip</th>
                <th>Pickup</th>
                <th>Date</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody id="recentBookings">
              <tr><td colspan="7">Loading...</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <p class="muted">YESBOSS Luxury Transport LLC | Office Management System</p>
    </div>
  `;

  if (!isAdmin) {
    ["driverManagement", "driverDeviceManagement"].forEach(id => {
      const section = document.getElementById(id);
      if (section) section.remove();
    });
  }

  document.getElementById("bookingForm")
    .addEventListener("submit", createBooking);

  document.getElementById("vehicleForm")?.addEventListener("submit", saveVehicle);
  document.getElementById("expenseForm")?.addEventListener("submit", saveExpense);
  const expenseToday = yesbossOfficeDubaiDate();
  const expenseMonthStart = expenseToday.slice(0,7) + "-01";
  if (document.getElementById("expenseDate")) document.getElementById("expenseDate").value = expenseToday;
  if (document.getElementById("expenseStartDate")) document.getElementById("expenseStartDate").value = expenseMonthStart;
  if (document.getElementById("expenseEndDate")) document.getElementById("expenseEndDate").value = expenseToday;

  const scheduleDate = document.getElementById("scheduleDate");
  if (scheduleDate) {
    scheduleDate.value = yesbossOfficeDubaiDate();
    scheduleDate.addEventListener("change", loadDailySchedule);
  }

  const reportStart = document.getElementById("reportStartDate");
  const reportEnd = document.getElementById("reportEndDate");
  const todayForReport = yesbossOfficeDubaiDate();
  if (reportStart) reportStart.value = todayForReport;
  if (reportEnd) reportEnd.value = todayForReport;

  setupBookingNotifications();
  setupWhatsAppInboxRealtime();
  showOfficeSection("officeOverview");

  // Render the dashboard first, then hydrate data in small groups. Starting
  // every report, finance, fleet and people query at once can overwhelm a
  // lower-memory Android WebView immediately after authentication.
  const runStartupGroup = async (label, tasks) => {
    const results = await Promise.allSettled(tasks.map(task => Promise.resolve().then(task)));
    results.forEach((result, index) => {
      if (result.status === "rejected") {
        console.error("YESBOSS " + label + " startup failed:", index, result.reason);
      }
    });
  };

  await runStartupGroup("core dashboard", [refreshDashboard, loadDailySchedule]);
  await runStartupGroup("driver and vehicle", [loadActiveDrivers, loadVehicles]);
  await runStartupGroup("reports and finance", [loadBusinessReports, loadFinanceExpenses]);
  if (isAdmin) {
    await runStartupGroup("admin operations", [
      loadDriverManagement,
      loadDriverDeviceRequests,
      loadAccessRequests,
      () => typeof loadDriverPayroll === "function" ? loadDriverPayroll() : Promise.resolve()
    ]);
  }
      }
async function loadActiveDrivers() {
  const select = document.getElementById("assignedDriver");
  const message = document.getElementById("driverMessage");

  if (!select || !message) return;

  message.textContent = "Loading active drivers...";

  const { data, error } = await db
    .from("profiles")
    .select("id, full_name, driver_id")
    .eq("role", "driver")
    .eq("is_active", true)
    .order("full_name");

  if (error) {
    message.textContent = "Driver Error: " + error.message;
    return;
  }

  activeDrivers = data || [];

  select.innerHTML = '<option value="">No Driver Assigned</option>';

  activeDrivers.forEach(driver => {
    const option = document.createElement("option");

    option.value = driver.id;
    option.textContent =
      (driver.full_name || "Driver") +
      (driver.driver_id ? " (" + driver.driver_id + ")" : "");

    select.appendChild(option);
  });

  message.textContent = activeDrivers.length
    ? activeDrivers.length + " active driver(s) available."
    : "No active drivers available.";
}


function yesbossSpreadsheetRowsToBookingBlocks(rows) {
  if (!Array.isArray(rows) || !rows.length) return [];
  const normalize = value => String(value ?? "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "");
  const aliases = {
    guest: ["customer","customername","guest","guestname","passenger","passengername","name"],
    phone: ["phone","mobile","guestphone","contact","contactnumber","phonenumber"],
    pickup: ["from","pickup","pickuplocation","pickuppoint","origin"],
    dropoff: ["to","dropoff","dropofflocation","destination","dropoffpoint"],
    flight: ["flight","flightnumber","flightno"],
    transfer: ["transfer","transfertype","triptype","servicetype","journeytype"],
    time: ["pickuptime","time","scheduledtime"],
    date: ["date","bookingdate","pickupdate","traveldate"],
    reference: ["reference","ref","bookingref","bookingreference","companyreference"],
    vehicle: ["vehicletype","cartype","vehiclecategory","requiredvehicletype"],
    driver: ["driver","drivername","assigneddriver"]
  };
  const headers = Object.keys(rows[0] || {});
  const columns = {};
  for (const [field, names] of Object.entries(aliases)) {
    columns[field] = headers.find(header => names.includes(normalize(header))) || "";
  }
  if (!columns.guest || !columns.pickup || !columns.dropoff || !columns.date || !columns.time) {
    throw new Error("Excel/CSV headings not recognized. Include Guest Name, Pickup, Drop-off, Date and Pickup Time columns.");
  }
  return rows.map(row => {
    const value = field => columns[field] ? String(row[columns[field]] ?? "").trim() : "";
    const fields = [
      ["Customer", value("guest")], ["Phone", value("phone")],
      ["From", value("pickup")], ["To", value("dropoff")],
      ["Flight", value("flight")], ["Transfer", value("transfer")],
      ["Pickup time", value("time")], ["Date", value("date")],
      ["Reference", value("reference")], ["Vehicle Type", value("vehicle")],
      ["Driver Name", value("driver")]
    ];
    return fields.filter(([, content]) => content).map(([label, content]) => label + ": " + content).join("\n");
  }).filter(block => block.trim());
}

function yesbossSpreadsheetWorkbookToBookingBlocks(workbook, xlsx = window.XLSX) {
  if (!workbook || !Array.isArray(workbook.SheetNames) || !xlsx?.utils?.sheet_to_json) {
    throw new Error("The spreadsheet workbook could not be read.");
  }
  const blocks = [];
  const sheetErrors = [];
  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets?.[sheetName];
    if (!sheet) continue;
    const rows = xlsx.utils.sheet_to_json(sheet, {defval:"",raw:false});
    if (!rows.length) continue;
    try {
      blocks.push(...yesbossSpreadsheetRowsToBookingBlocks(rows));
    } catch (error) {
      sheetErrors.push(sheetName + ": " + (error.message || String(error)));
    }
  }
  if (!blocks.length) {
    throw new Error(sheetErrors[0] || "No booking rows found in any worksheet with recognized booking headings.");
  }
  return blocks;
}

let yesbossSpreadsheetLibraryPromise = null;
async function ensureYesbossSpreadsheetLibrary() {
  if (window.XLSX?.read && window.XLSX?.utils?.sheet_to_json) return window.XLSX;
  if (!yesbossSpreadsheetLibraryPromise) {
    yesbossSpreadsheetLibraryPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js";
      script.async = true;
      script.onload = () => window.XLSX?.read
        ? resolve(window.XLSX)
        : reject(new Error("Spreadsheet reader loaded without its API."));
      script.onerror = () => reject(new Error("Could not load spreadsheet reader. Check your internet connection and try again."));
      document.head.appendChild(script);
    }).catch(error => {
      yesbossSpreadsheetLibraryPromise = null;
      throw error;
    });
  }
  return yesbossSpreadsheetLibraryPromise;
}

async function readWhatsAppBookingFile(event) {
  const file = event.target.files?.[0];
  const message = document.getElementById("bulkBookingMessage");
  const textarea = document.getElementById("bulkBookingText");
  if (!file || !textarea) return;
  if (file.size > 5 * 1024 * 1024) {
    if (message) message.textContent = "File is too large. Please upload a file under 5 MB.";
    event.target.value = "";
    return;
  }
  try {
    const extension = String(file.name || "").split(".").pop().toLowerCase();
    let content = "";
    if (["xlsx", "xls", "csv"].includes(extension)) {
      const xlsx = await ensureYesbossSpreadsheetLibrary();
      const workbook = xlsx.read(await file.arrayBuffer(), { type: "array", cellDates: true });
      const blocks = yesbossSpreadsheetWorkbookToBookingBlocks(workbook, xlsx);
      content = blocks.join("\n\n");
    } else {
      content = await file.text();
      if (!content.trim()) throw new Error("The selected file is empty.");
    }
    textarea.value = textarea.value.trim()
      ? textarea.value.trim() + "\n\n" + content.trim()
      : content.trim();
    if (message) message.textContent = "Loaded " + file.name + ". " +
      (["xlsx", "xls", "csv"].includes(extension) ? "Spreadsheet rows converted to booking messages. " : "") +
      "Review the text, then tap PREVIEW BOOKINGS.";
    textarea.scrollIntoView({behavior:"smooth",block:"center"});
  } catch (error) {
    if (message) message.textContent = "Could not read file: " + (error.message || String(error));
  }
  event.target.value = "";
}

function bulkFindValue(text, labels) {
  const normalize = value => String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
  const accepted = new Set(labels.map(normalize));
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^\s*(?:[-•*]\s*)?([^:：=]+)\s*[:：=]\s*(.*?)\s*$/);
    if (!match) continue;
    if (accepted.has(normalize(match[1]))) return match[2].trim();
  }
  return "";
}

function bulkNormalizeDate(value) {
  if (!value) return "";
  const raw = String(value).trim();
  const months = {jan:"01",feb:"02",mar:"03",apr:"04",may:"05",jun:"06",jul:"07",aug:"08",sep:"09",oct:"10",nov:"11",dec:"12"};
  const currentYear = Number(new Date().toLocaleDateString("en-CA",{timeZone:"Asia/Dubai"}).slice(0,4));
  let year = 0, month = 0, day = 0;
  const iso = raw.match(/\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/);
  const named = raw.match(/\b(\d{1,2})[-/ ]([A-Za-z]{3,})[-/ ,]+(\d{2,4})\b/i);
  const numeric = raw.match(/\b(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})\b/);
  const shortDate = raw.match(/\b(\d{1,2})[-/](\d{1,2})\b/);
  if (iso) {
    year=Number(iso[1]);month=Number(iso[2]);day=Number(iso[3]);
  } else if (named && months[named[2].slice(0,3).toLowerCase()]) {
    day=Number(named[1]);month=Number(months[named[2].slice(0,3).toLowerCase()]);year=Number(named[3]);
  } else if (numeric) {
    day=Number(numeric[1]);month=Number(numeric[2]);year=Number(numeric[3]);
  } else if (shortDate) {
    day=Number(shortDate[1]);month=Number(shortDate[2]);year=currentYear;
  } else return "";
  if (year < 100) year += year <= 79 ? 2000 : 1900;
  const date = new Date(Date.UTC(year,month-1,day));
  if (!Number.isFinite(date.getTime()) || date.getUTCFullYear()!==year || date.getUTCMonth()!==month-1 || date.getUTCDate()!==day) return "";
  return String(year).padStart(4,"0")+"-"+String(month).padStart(2,"0")+"-"+String(day).padStart(2,"0");
}

function bulkNormalizeTime(value) {
  if (!value) return "";
  const m = String(value).match(/\b(\d{1,2})[:.](\d{2})\s*(AM|PM)?\b/i);
  if (!m) return "";
  let h = Number(m[1]);
  const mins = Number(m[2]);
  const ap = (m[3] || "").toUpperCase();
  if (mins > 59 || h < 0 || h > (ap ? 12 : 23) || (ap && h < 1)) return "";
  if (ap === "PM" && h < 12) h += 12;
  if (ap === "AM" && h === 12) h = 0;
  return String(h).padStart(2,"0") + ":" + String(mins).padStart(2,"0");
}

function parseOneBulkBooking(block) {
  const guest = bulkFindValue(block, ["customer","customer name","guest","guest name","passenger","passenger name","pax name","name"]);
  const pickup = bulkFindValue(block, ["from","pickup location","pick up location","pickup","pick up","airport","origin"]);
  const dropoff = bulkFindValue(block, ["to","drop-off","dropoff","drop off","drop-off location","destination","hotel"]);
  const flight = bulkFindValue(block, ["flight","flight number","flight no","flight no.","flight details"]);
  const transfer = bulkFindValue(block, ["transfer","transfer type","trip type","service type","booking type","journey"]);
  const rawDate = bulkFindValue(block, ["date","booking date","pickup date","travel date","service date"]);
  const rawTime = bulkFindValue(block, ["pickup time","pick up time","arrival time","departure time","service time","time"]);
  const phone = bulkFindValue(block, ["phone","mobile","guest phone","contact","contact number","whatsapp"]);
  const reference = bulkFindValue(block, ["reference","ref","booking ref","booking reference","company reference","confirmation"]);
  const passengerText = bulkFindValue(block, ["passengers","passenger count","pax","pax count","no. of passengers"]) || "1";
  const passengerMatch = String(passengerText).match(/\d+/);
  const passengerCount = passengerMatch ? Number(passengerMatch[0]) : NaN;
  const specialInstructions = bulkFindValue(block, ["notes","remarks","special instructions","comments","requirements"]);
  let driverName = bulkFindValue(block, ["driver","driver name","assigned driver"]);
  if (!driverName) {
    const driverMatch = block.match(/\bDriver\s+([A-Z][A-Za-z .'-]{1,50})(?=,|;|\r?$)/m);
    if (driverMatch && !/vehicle|details/i.test(driverMatch[1])) driverName = driverMatch[1].trim();
  }
  const tripText = (transfer + " " + block).toLowerCase();
  let tripType = "";
  if (/departure|departing|drop.?off|hotel\s*(?:to|→)\s*airport|airport\s*drop/i.test(tripText)) tripType = "departure";
  else if (/arrival|arriving|airport\s*(?:to|→)\s*hotel|airport\s*pickup/i.test(tripText)) tripType = "arrival";
  const vehicleText = (bulkFindValue(block, ["vehicle type","car type","vehicle category"]) || block.match(/\b(SUV|Sedan|Van|Viano|Family Van)\b/i)?.[0] || "Sedan").toLowerCase();
  const requiredVehicleType = /suv/i.test(vehicleText) ? "SUV" : /van|viano|family/i.test(vehicleText) ? "Van" : "Sedan";
  const date = bulkNormalizeDate(rawDate);
  const time = bulkNormalizeTime(rawTime);
  const errors = [];
  if (!guest) errors.push("Guest name missing");
  if (!pickup) errors.push("From / pickup missing");
  if (!dropoff) errors.push("To / drop-off missing");
  if (!date) errors.push("Date missing or unsupported");
  if (!time) errors.push("Pickup time missing or unsupported");
  if (!tripType) errors.push("Trip direction unclear. Add Arrival or Departure, or specify airport pickup / hotel-to-airport.");
  if (!Number.isInteger(passengerCount) || passengerCount < 1 || passengerCount > 50) errors.push("Passenger count must be 1–50.");
  let assignedDriver = "";
  if (driverName) {
    const match = activeDrivers.find(d => String(d.full_name || "").trim().toLowerCase() === driverName.toLowerCase()
      || String(d.driver_id || "").trim().toLowerCase() === driverName.toLowerCase());
    if (match) assignedDriver = match.id;
    else errors.push("Named driver not found in active driver list: " + driverName);
  }
  return {
    guest_name: guest, guest_phone: phone, trip_type: tripType,
    pickup_location: pickup, dropoff_location: dropoff,
    flight_number: flight, booking_date: date, pickup_time: time,
    passenger_count: Number.isInteger(passengerCount) && passengerCount >= 1 && passengerCount <= 50 ? passengerCount : 1,
    special_instructions: specialInstructions,
    required_vehicle_type: requiredVehicleType,
    source_reference: reference, assigned_driver: assignedDriver,
    _driver_name: driverName, _errors: errors
  };
}

function bulkDuplicateFingerprint(booking) {
  const clean = value => String(value || "").trim().toLowerCase().replace(/\s+/g, " ");
  return [clean(booking.guest_name), clean(booking.booking_date), clean(booking.pickup_time).slice(0,5), clean(booking.pickup_location), clean(booking.dropoff_location)].join("|");
}

async function previewBulkBookings(preserveEdits = false) {
  const raw = document.getElementById("bulkBookingText")?.value || "";
  const message = document.getElementById("bulkBookingMessage");
  const preview = document.getElementById("bulkBookingPreview");
  const button = document.getElementById("bulkImportButton");
  const blocks = raw.trim().split(/\n\s*\n+/).map(x => x.trim()).filter(Boolean);
  if (!blocks.length) { message.textContent = "Paste at least one booking message."; preview.innerHTML = ""; button.disabled = true; bulkParsedBookings = []; return; }
  if (blocks.length > 100) { message.textContent = "Maximum 100 bookings per import."; button.disabled = true; return; }
  button.disabled = true;
  message.textContent = "Checking booking details and searching for duplicates...";
  if (!preserveEdits || !bulkParsedBookings.length) bulkParsedBookings = blocks.map(parseOneBulkBooking);
  const validRows = bulkParsedBookings.filter(x => !x._errors.length);
  const batchReferences = new Set();
  const batchFingerprints = new Set();
  for (const booking of validRows) {
    const reference = String(booking.source_reference || "").trim().toLowerCase();
    const fingerprint = bulkDuplicateFingerprint(booking);
    if (reference && batchReferences.has(reference)) booking._duplicate_reason = "Repeated reference in this import";
    else if (batchFingerprints.has(fingerprint)) booking._duplicate_reason = "Repeated trip details in this import";
    else { if (reference) batchReferences.add(reference); batchFingerprints.add(fingerprint); }
  }
  try {
    const dates = [...new Set(validRows.filter(b => !b._duplicate_reason).map(b => b.booking_date))];
    if (dates.length) {
      const { data, error } = await db.from("bookings")
        .select("booking_reference,source_reference,guest_name,customer_name,booking_date,pickup_time,pickup_location,dropoff_location,status")
        .in("booking_date", dates).not("status", "eq", "cancelled");
      if (error) throw error;
      const existingReferences = new Set();
      const existingFingerprints = new Set();
      for (const row of data || []) {
        const reference = String(row.source_reference || "").trim().toLowerCase();
        if (reference) existingReferences.add(reference);
        existingFingerprints.add(bulkDuplicateFingerprint({guest_name:row.guest_name || row.customer_name,booking_date:row.booking_date,pickup_time:row.pickup_time,pickup_location:row.pickup_location,dropoff_location:row.dropoff_location}));
      }
      for (const booking of validRows) {
        if (booking._duplicate_reason) continue;
        const reference = String(booking.source_reference || "").trim().toLowerCase();
        if (reference && existingReferences.has(reference)) booking._duplicate_reason = "Reference already exists in YESBOSS";
        else if (existingFingerprints.has(bulkDuplicateFingerprint(booking))) booking._duplicate_reason = "Same guest, date, time and route already exist";
      }
    }
  } catch (error) {
    message.textContent = "Duplicate check could not be completed. Import is blocked for safety: " + (error.message || String(error));
    button.disabled = true;
    return;
  }
  const invalidCount = bulkParsedBookings.filter(x => x._errors.length).length;
  const duplicateCount = bulkParsedBookings.filter(x => x._duplicate_reason).length;
  const readyCount = bulkParsedBookings.length - invalidCount - duplicateCount;
  preview.innerHTML = `
    <p><strong>${bulkParsedBookings.length} booking(s) detected.</strong> ${readyCount} ready · ${invalidCount} need correction · ${duplicateCount} duplicate(s) will be skipped.</p>
    <div class="table-wrap"><table><thead><tr><th>#</th><th>Guest</th><th>Pickup → Drop-off</th><th>Date / Time</th><th>Vehicle</th><th>Driver</th><th>Validation</th></tr></thead>
    <tbody>${bulkParsedBookings.map((b,i) => `
      <tr><td>${i+1}</td><td><input aria-label="Guest name" data-bulk-edit="${i}" data-bulk-field="guest_name" value="${escapeText(b.guest_name || "")}"><input aria-label="Guest phone" data-bulk-edit="${i}" data-bulk-field="guest_phone" value="${escapeText(b.guest_phone || "")}" placeholder="Phone"><input aria-label="Flight number" data-bulk-edit="${i}" data-bulk-field="flight_number" value="${escapeText(b.flight_number || "")}" placeholder="Flight"></td>
      <td><input aria-label="Pickup" data-bulk-edit="${i}" data-bulk-field="pickup_location" value="${escapeText(b.pickup_location || "")}"><input aria-label="Drop-off" data-bulk-edit="${i}" data-bulk-field="dropoff_location" value="${escapeText(b.dropoff_location || "")}"></td>
      <td><input aria-label="Date YYYY-MM-DD" data-bulk-edit="${i}" data-bulk-field="booking_date" value="${escapeText(b.booking_date || "")}"><input aria-label="Time HH:MM" data-bulk-edit="${i}" data-bulk-field="pickup_time" value="${escapeText(b.pickup_time || "")}"></td>
      <td><select aria-label="Vehicle" data-bulk-edit="${i}" data-bulk-field="required_vehicle_type"><option value="Sedan" ${b.required_vehicle_type==="Sedan"?"selected":""}>Sedan</option><option value="SUV" ${b.required_vehicle_type==="SUV"?"selected":""}>SUV</option><option value="Van" ${b.required_vehicle_type==="Van"?"selected":""}>Van</option></select><select aria-label="Trip type" data-bulk-edit="${i}" data-bulk-field="trip_type"><option value="arrival" ${b.trip_type==="arrival"?"selected":""}>Arrival</option><option value="departure" ${b.trip_type==="departure"?"selected":""}>Departure</option></select></td>
      <td>${escapeText(b._driver_name || (document.getElementById("bulkAutoAssign").checked ? "Auto assign" : "Unassigned"))}</td>
      <td>${b._errors.length ? '<span class="message">' + escapeText(b._errors.join("; ")) + '</span>' : b._duplicate_reason ? '<span class="muted">DUPLICATE · ' + escapeText(b._duplicate_reason) + '</span>' : '<span class="status">READY</span>'}</td></tr>`).join("")}</tbody></table></div><button type="button" onclick="recheckEditedBulkBookings()">RECHECK EDITED BOOKINGS</button>`;
  button.disabled = invalidCount > 0 || readyCount === 0;
  message.textContent = invalidCount ? "Correct rows with errors, then preview again. Duplicate rows will be skipped." : readyCount === 0 ? "No new bookings to import. All valid rows are duplicates." : "Duplicate check complete. " + readyCount + " new booking(s) are ready to import.";
}

async function recheckEditedBulkBookings() {
  for (const input of document.querySelectorAll("[data-bulk-edit]")) {
    const index = Number(input.getAttribute("data-bulk-edit"));
    const field = input.getAttribute("data-bulk-field");
    if (Number.isInteger(index) && bulkParsedBookings[index] && field) bulkParsedBookings[index][field] = input.value.trim();
  }
  for (const booking of bulkParsedBookings) {
    booking._errors = [];
    if (!booking.guest_name) booking._errors.push("Guest name missing");
    if (!booking.pickup_location) booking._errors.push("From / pickup missing");
    if (!booking.dropoff_location) booking._errors.push("To / drop-off missing");
    const dateParts = String(booking.booking_date || "").match(/^(20\d{2})-(\d{2})-(\d{2})$/);
    const dateCheck = dateParts ? new Date(Number(dateParts[1]), Number(dateParts[2])-1, Number(dateParts[3])) : null;
    if (!dateParts || !dateCheck || dateCheck.getFullYear() !== Number(dateParts[1]) || dateCheck.getMonth() !== Number(dateParts[2])-1 || dateCheck.getDate() !== Number(dateParts[3])) booking._errors.push("Date must be a real date in YYYY-MM-DD format");
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(booking.pickup_time || "")) booking._errors.push("Time must be 24-hour HH:MM");
    if (!["arrival","departure"].includes(String(booking.trip_type || "").toLowerCase())) booking._errors.push("Transfer must be Arrival or Departure");
    if (!Number.isInteger(Number(booking.passenger_count)) || Number(booking.passenger_count) < 1 || Number(booking.passenger_count) > 50) booking._errors.push("Passenger count must be 1–50");
    booking._duplicate_reason = "";
  }
  await previewBulkBookings(true);
}
function yesbossValidateBulkImportResults(results, expectedCount) {
  if (!Array.isArray(results)) throw new TypeError("Bulk import response must be an array.");
  if (!Number.isInteger(expectedCount) || expectedCount < 1) throw new RangeError("Expected booking count must be a positive integer.");
  if (results.length !== expectedCount) {
    throw new Error("Bulk import response mismatch: expected " + expectedCount + " booking result(s), received " + results.length + ". The input was kept for safe review.");
  }
  const allowedStatuses = new Set(["assigned", "pending", "duplicate"]);
  for (let index = 0; index < results.length; index++) {
    const result = results[index];
    if (!result || typeof result !== "object" || !allowedStatuses.has(result.status)) {
      throw new Error("Bulk import returned an invalid result for booking " + (index + 1) + ". The input was kept for safe review.");
    }
    if (!String(result.booking_reference || "").trim()) {
      throw new Error("Bulk import returned no booking reference for booking " + (index + 1) + ". The input was kept for safe review.");
    }
  }
  return results;
}

function yesbossChunkBookings(bookings, chunkSize = 100) {
  if (!Array.isArray(bookings)) throw new TypeError("Bookings must be an array.");
  if (!Number.isInteger(chunkSize) || chunkSize < 1 || chunkSize > 100) throw new RangeError("Booking batch size must be between 1 and 100.");
  const chunks = [];
  for (let index = 0; index < bookings.length; index += chunkSize) {
    chunks.push(bookings.slice(index, index + chunkSize));
  }
  return chunks;
}

async function importBulkBookings() {
  const message = document.getElementById("bulkBookingMessage");
  const button = document.getElementById("bulkImportButton");
  if (!currentUser || !["admin","manager","staff"].includes(String(currentProfile?.role || "").toLowerCase())) { message.textContent = "Office access required."; return; }
  if (!bulkParsedBookings.length || bulkParsedBookings.some(b => b._errors.length)) { message.textContent = "Preview and correct all bookings first."; return; }
  const newBookings = bulkParsedBookings.filter(b => !b._duplicate_reason);
  if (!newBookings.length) { message.textContent = "No new bookings to import. All valid rows are duplicates."; return; }
  const payload = newBookings.map(({_driver_name,_errors,_duplicate_reason,...booking}) => booking);
  const batches = yesbossChunkBookings(payload, 100);
  const autoAssign = document.getElementById("bulkAutoAssign").checked;
  let processed = 0, assigned = 0, pending = 0, duplicates = 0;
  button.disabled = true; button.textContent = "IMPORTING...";
  message.textContent = "Preparing " + payload.length + " bookings in " + batches.length + " safe batches...";
  try {
    for (let index = 0; index < batches.length; index++) {
      message.textContent = "Importing batch " + (index + 1) + " of " + batches.length + " (" + processed + " of " + payload.length + " processed)...";
      const { data, error } = await db.rpc("yesboss_bulk_create_bookings", {p_bookings:batches[index],p_auto_assign:autoAssign});
      if (error) throw new Error("Batch " + (index + 1) + " of " + batches.length + " failed after " + processed + " booking(s): " + error.message);
      const results = yesbossValidateBulkImportResults(data, batches[index].length);
      processed += results.length;
      assigned += results.filter(x => x.status === "assigned").length;
      pending += results.filter(x => x.status === "pending").length;
      duplicates += results.filter(x => x.status === "duplicate").length;
    }
    const created = assigned + pending;
    message.textContent = "Processed " + processed + " booking(s) across " + batches.length + " batch(es). New: " + created + " (assigned " + assigned + ", pending " + pending + "). Duplicates skipped: " + (duplicates + bulkParsedBookings.filter(b => b._duplicate_reason).length) + ".";
    if (pendingWhatsAppImportIds.length) {
      const nextStatus = created > 0 ? "converted" : "reviewed";
      const inboxUpdate = await db.from("whatsapp_inbox").update({processing_status:nextStatus,processed_at:new Date().toISOString()}).in("id",pendingWhatsAppImportIds);
      if (inboxUpdate.error) message.textContent += " WhatsApp inbox status could not be updated: " + inboxUpdate.error.message;
      pendingWhatsAppImportIds = [];
    }
    document.getElementById("bulkBookingText").value = "";
    document.getElementById("bulkBookingPreview").innerHTML = "";
    bulkParsedBookings = [];
    await refreshDashboard(); await loadDailySchedule(); await loadBusinessReports();
  } catch (error) {
    message.textContent = "Import stopped. " + (error.message || String(error)) + " Previously completed batches are saved; safely preview and retry because duplicate protection will skip bookings already created.";
  }
  finally { button.disabled = bulkParsedBookings.length === 0; button.textContent = "IMPORT & ASSIGN BOOKINGS"; }
}

function yesbossValidCalendarDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ""));
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function yesbossVehicleComplianceForBookingDate(vehicle, bookingDate) {
  if (!yesbossValidCalendarDate(bookingDate)) return ["Booking date is invalid."];
  const issues = [];
  for (const [label, value] of [["Registration", vehicle?.registration_expiry], ["Insurance", vehicle?.insurance_expiry]]) {
    if (!yesbossValidCalendarDate(value)) issues.push(label + " expiry is missing or invalid");
    else if (value < bookingDate) issues.push(label + " expires before the pickup date");
  }
  return issues;
}

async function yesbossGetCompliantVehicleForDriver(driverId, vehicleType, bookingDate) {
  const { data, error } = await db.from("vehicles")
    .select("id,vehicle_type,registration_expiry,insurance_expiry")
    .eq("driver_id", driverId)
    .eq("status", "active")
    .eq("vehicle_type", vehicleType)
    .maybeSingle();
  if (error) return { vehicle: null, error: "Could not verify the driver's assigned vehicle: " + error.message };
  if (!data) return { vehicle: null, error: "This driver has no active " + vehicleType + " vehicle assigned." };
  const issues = yesbossVehicleComplianceForBookingDate(data, bookingDate);
  if (issues.length) return { vehicle: null, error: "Assigned vehicle is not compliant for the pickup date: " + issues.join("; ") + "." };
  return { vehicle: data, error: null };
}

async function createBooking(event) {
  event.preventDefault();

  const button = document.getElementById("createBookingButton");
  const message = document.getElementById("createBookingMessage");

  if (!currentUser) {
    message.textContent = "Please sign in again.";
    return;
  }

  const role = String(currentProfile?.role || "").toLowerCase();
  if (!["admin", "manager", "staff"].includes(role)) {
    message.textContent = "Only authorized office accounts can edit bookings.";
    return;
  }

  const guestName = document.getElementById("guestName").value.trim();
  const guestPhone = document.getElementById("guestPhone").value.trim();
  const customerId = document.getElementById("bookingCustomerId")?.value || null;
  const tripType = document.getElementById("tripType").value;
  const pickup = document.getElementById("pickupLocation").value.trim();
  const dropoff = document.getElementById("dropoffLocation").value.trim();
  const flight = document.getElementById("flightNumber").value.trim();
  const bookingDate = document.getElementById("bookingDate").value;
  const pickupTime = document.getElementById("pickupTime").value;
  const driverId = document.getElementById("assignedDriver").value;
  const requiredVehicleType = document.getElementById("requiredVehicleType").value;

  const passengerCount = Number(document.getElementById("bookingPassengerCount")?.value || 1);
  if (!guestName || !pickup || !dropoff || !bookingDate || !pickupTime) {
    message.textContent = "Please complete all required fields.";
    return;
  }
  if (!["arrival","departure","point_to_point"].includes(tripType)) {
    message.textContent = "Choose a valid trip type.";
    return;
  }
  if (!Number.isInteger(passengerCount) || passengerCount < 1 || passengerCount > 20) {
    message.textContent = "Passenger count must be a whole number from 1 to 20.";
    return;
  }
  if (customerId) {
    const { data: crmCustomer, error: crmError } = await db.from("customers")
      .select("id").eq("id", customerId).eq("status", "active").maybeSingle();
    if (crmError || !crmCustomer) {
      message.textContent = "The selected CRM customer is no longer active. Refresh the customer list and try again.";
      return;
    }
  }

  const validDriver = !driverId ||
    activeDrivers.some(driver => driver.id === driverId);

  if (!validDriver) {
    message.textContent = "Please select a valid active driver.";
    return;
  }

  let assignedVehicleId = null;
  if (driverId) {
    const vehicleCheck = await yesbossGetCompliantVehicleForDriver(driverId, requiredVehicleType, bookingDate);
    if (vehicleCheck.error) {
      message.textContent = vehicleCheck.error;
      return;
    }
    assignedVehicleId = vehicleCheck.vehicle.id;
  }

  const datePart = bookingDate.replace(/-/g, "");
  const randomPart = Math.random().toString(36).substring(2, 7).toUpperCase();

  const bookingReference = "YESBOSS-" + datePart + "-" + randomPart;

  const bookingData = {
    booking_reference: bookingReference,
    customer_name: guestName,
    guest_name: guestName,
    guest_phone: guestPhone || null,
    customer_id: customerId,
    trip_type: tripType,
    booking_type: tripType,
    pickup_location: pickup,
    dropoff_location: dropoff,
    flight_number: flight || null,
    booking_date: bookingDate,
    pickup_time: pickupTime,
    assigned_driver: driverId || null,
    assigned_vehicle_id: assignedVehicleId,
    required_vehicle_type: requiredVehicleType,
    passenger_count: passengerCount,
    status: driverId ? "assigned" : "pending",
    created_by: currentUser.id,
    assigned_by: driverId ? currentUser.id : null
  };

  button.disabled = true;
  button.textContent = "SAVING BOOKING...";
  message.textContent = "Please wait. Saving booking...";

  try {
    const { data, error } = await db
      .from("bookings")
      .insert(bookingData)
      .select("id, booking_reference")
      .single();

    if (error) {
      message.textContent = "Booking Error: " + error.message;
      return;
    }

    message.textContent =
      "Booking created successfully! Reference: " + data.booking_reference;

    document.getElementById("bookingForm").reset();

    await refreshDashboard();

  } catch (error) {
    message.textContent = "Error: " + error.message;

  } finally {
    button.disabled = false;
    button.textContent = "CREATE BOOKING";
  }
}

async function refreshDashboard() {
  if (!isYesbossOffice()) return;

  const message = document.getElementById("bookingMessage");

  if (message) {
    message.textContent = "Updating dashboard...";
  }

  const today = yesbossOfficeDubaiDate();

  const [
    totalResult,
    todayResult,
    driverResult,
    pendingResult,
    completedTodayResult,
    unassignedTodayResult,
    recentResult
  ] = await Promise.all([

    db.from("bookings")
      .select("id", { count: "exact", head: true }),

    db.from("bookings")
      .select("id", { count: "exact", head: true })
      .eq("booking_date", today),

    db.from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "driver")
      .eq("is_active", true),

    db.from("bookings")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending"),

    db.from("bookings")
      .select("id", { count: "exact", head: true })
      .eq("booking_date", today)
      .eq("status", "completed"),

    db.from("bookings")
      .select("id", { count: "exact", head: true })
      .eq("booking_date", today)
      .is("assigned_driver", null)
      .not("status", "in", '("cancelled","rejected")'),

    db.from("bookings")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(10)
  ]);

  setStat("totalBookings", totalResult);
  setStat("todayBookings", todayResult);
  setStat("activeDrivers", driverResult);
  setStat("pendingBookings", pendingResult);
  setStat("todayCompletedBookings", completedTodayResult);
  setStat("todayUnassignedBookings", unassignedTodayResult);

  const tbody = document.getElementById("recentBookings");

  if (!tbody) return;

  if (recentResult.error) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7">${escapeText(recentResult.error.message)}</td>
      </tr>
    `;

    if (message) message.textContent = "Could not load bookings.";
    return;
  }

  const bookings = recentResult.data || [];

  if (bookings.length === 0) {
    tbody.innerHTML = `
      <tr><td colspan="7">No bookings found.</td></tr>
    `;

    if (message) message.textContent = "No recent bookings.";
    return;
  }

  tbody.innerHTML = bookings.map(booking => {
    const guest = booking.guest_name || booking.customer_name || "N/A";

    return `
      <tr>
        <td>${escapeText(booking.booking_reference || "N/A")}</td>
        <td>${escapeText(guest)}</td>
        <td>${escapeText(booking.trip_type || "N/A")}</td>
        <td>${escapeText(booking.pickup_location || "N/A")}</td>
        <td>${escapeText(booking.booking_date || "N/A")}</td>
        <td class="status">${escapeText(booking.status || "N/A")}</td>
        <td>
          <button onclick="showBookingDetails('${escapeText(booking.id)}')">
            VIEW DETAILS
          </button>
        </td>
      </tr>
    `;
  }).join("");

  if (message) {
    message.textContent = "Showing latest " + bookings.length + " bookings.";
  }
}

async function showDriverDashboard(profile) {
  document.body.innerHTML = `
    ${appHeader()}

    <div class="container">
      <div class="card driver-welcome">
        <div class="topline">
          <div>
            <p class="eyebrow">CHAUFFEUR WORKSPACE</p>
            <h2>Good day, ${escapeText((profile.full_name || "Driver").split(" ")[0])}</h2>
            <p class="muted">Your trips, schedule and service updates in one place.</p>
          </div>
          <button class="secondary" onclick="logoutUser()">LOGOUT</button>
        </div>
      </div>
      <div class="driver-category-grid">
        <button type="button" onclick="setDriverBookingFilter('upcoming')"><span>◷</span><strong>Upcoming Trips</strong><small>Next assigned journeys</small></button>
        <button type="button" onclick="setDriverBookingFilter('today')"><span>▣</span><strong>Today's Schedule</strong><small>Today's pickups</small></button>
        <button type="button" onclick="setDriverBookingFilter('history')"><span>✓</span><strong>Trip History</strong><small>Completed & past trips</small></button>
        <button type="button" onclick="setDriverBookingFilter('all')"><span>▤</span><strong>All Assignments</strong><small>Your full trip list</small></button>
      </div>
      <div class="driver-tools-row"><input id="myTripSearch" type="search" placeholder="Search my bookings, guest, reference or location" oninput="loadDriverBookings()"><button type="button" class="secondary" onclick="loadDriverBookings()">↻ REFRESH</button></div>
      <div class="stats driver-stats">
        <div class="stat"><span>My Assigned Trips</span><strong id="driverTripCount">—</strong></div>
        <div class="stat"><span>Next Pickup</span><strong id="driverNextTrip">—</strong></div>
      </div>
      <div class="card">
        <div class="topline">
          <h3>My Assigned Bookings</h3>
          <button class="secondary" onclick="loadDriverBookings()">
            REFRESH
          </button>
        </div>

        <div id="driverBookings">Loading bookings...</div>
      </div>

      <div class="card" id="driverLeaveCard">
        <h3>My Leave Requests</h3>
        <form id="driverLeaveForm" onsubmit="submitDriverLeave(event)">
          <div class="form-grid"><div><label>Leave From *</label><input id="driverLeaveStart" type="date" required></div><div><label>Leave Until *</label><input id="driverLeaveEnd" type="date" required></div><div><label>Leave Type</label><select id="driverLeaveType"><option value="annual">Annual</option><option value="sick">Sick</option><option value="emergency">Emergency</option><option value="unpaid">Unpaid</option><option value="other">Other</option></select></div></div>
          <label>Reason / Details</label><textarea id="driverLeaveReason" rows="2" maxlength="500" placeholder="Add a short note for the office"></textarea>
          <button type="submit">SUBMIT LEAVE REQUEST</button><p id="driverLeaveMessage" class="message"></p>
        </form>
        <div id="driverLeaveHistory" class="muted">Loading your leave requests...</div>
      </div>
      <p class="muted">
        YESBOSS Luxury Transport LLC | Driver Management
      </p>
    </div>
  `;

  setupBookingNotifications();
  await loadDriverBookings();
  await loadMyDriverLeaveRequests();
}

let driverBookingFilter = "upcoming";
function setDriverBookingFilter(filter) {
  driverBookingFilter = ["upcoming","today","history","all"].includes(filter) ? filter : "upcoming";
  loadDriverBookings();
}

async function loadDriverBookings() {
  const container = document.getElementById("driverBookings");

  if (!container || !currentUser) return;

  container.textContent = "Loading your bookings...";

  const { data, error } = await db
    .from("bookings")
    .select("*")
    .eq("assigned_driver", currentUser.id)
    .order("booking_date", { ascending: true });

  if (error) {
    container.textContent = "Booking Error: " + error.message;
    return;
  }

  const allBookings = data || [];
  const today = yesbossOfficeDubaiDate();
  const terminal = item => ["completed","cancelled","rejected"].includes(String(item.status || "").toLowerCase());
  const countNode = document.getElementById("driverTripCount");
  const nextNode = document.getElementById("driverNextTrip");
  if (countNode) countNode.textContent = String(allBookings.filter(item => !terminal(item)).length);
  const nextBooking = allBookings.find(item => !terminal(item) && item.booking_date >= today);
  if (nextNode) nextNode.textContent = nextBooking ? (nextBooking.booking_date + " " + String(nextBooking.pickup_time || "").slice(0,5)) : "—";
  const visibleBookings = allBookings.filter(item => {
    if (driverBookingFilter === "today") return item.booking_date === today && !terminal(item);
    if (driverBookingFilter === "history") return terminal(item) || item.booking_date < today;
    if (driverBookingFilter === "upcoming") return item.booking_date >= today && !terminal(item);
    return true;
  });
  const tripSearch = (document.getElementById("myTripSearch")?.value || "").trim().toLowerCase();
  const filteredBookings = visibleBookings.filter(item => !tripSearch || [
    item.booking_reference,item.guest_name,item.customer_name,item.guest_phone,
    item.pickup_location,item.dropoff_location,item.flight_number
  ].some(value => String(value || "").toLowerCase().includes(tripSearch)));
  if (!filteredBookings.length) {
    container.innerHTML = '<div class="empty-state"><strong>No trips in this view</strong><p>New assignments and trip updates will appear here.</p></div>';
    return;
  }

  container.innerHTML = filteredBookings.map(booking => `
    <div class="card">
      <h3>${escapeText(booking.booking_reference || "")}</h3>

      <p><strong>Guest:</strong>
        ${escapeText(booking.guest_name || booking.customer_name || "")}
      </p>

      <p><strong>Customer phone:</strong>
        ${booking.guest_phone ? '<a class="contact-phone" href="tel:' + escapeText(String(booking.guest_phone).replace(/[^+\d]/g, "")) + '">' + escapeText(booking.guest_phone) + '</a>' : "N/A"}
      </p>
      ${booking.guest_phone ? '<div class="quick-nav" aria-label="Customer contact"><a class="button-link" href="tel:' + escapeText(String(booking.guest_phone).replace(/[^+\d]/g, "")) + '">CALL CUSTOMER</a><a class="button-link secondary" target="_blank" rel="noopener" href="https://wa.me/' + escapeText(String(booking.guest_phone).replace(/\\D/g, "")) + '">WHATSAPP</a></div>' : ""}

      <p><strong>Trip:</strong>
        ${escapeText(booking.trip_type || "")}
      </p>

      <p><strong>Pickup:</strong>
        ${escapeText(booking.pickup_location || "")}
      </p>

      <p><strong>Drop-off:</strong>
        ${escapeText(booking.dropoff_location || "")}
      </p>

      <p><strong>Date:</strong>
        ${escapeText(booking.booking_date || "")}
      </p>

      <p><strong>Time:</strong>
        ${escapeText(booking.pickup_time || "")}
      </p>

      <p><strong>Flight:</strong>
        ${escapeText(booking.flight_number || "N/A")}
      </p>

      <p><strong>Passengers:</strong>
        ${Number(booking.passenger_count || 1)}
      </p>
      ${booking.special_instructions ? '<p><strong>Special instructions:</strong> ' + escapeText(booking.special_instructions) + '</p>' : ""}

      <p><strong>Status:</strong>
        <span class="status">${escapeText(booking.status || "")}</span>
      </p>
      <div class="quick-nav" aria-label="Trip navigation">
        <button type="button" onclick="openTripNavigation('${escapeText(booking.id)}','pickup','google')">Google Maps · Pickup</button>
        <button type="button" class="secondary" onclick="openTripNavigation('${escapeText(booking.id)}','pickup','waze')">Waze · Pickup</button>
        <button type="button" class="secondary" onclick="openTripNavigation('${escapeText(booking.id)}','pickup','yango')">Yango Maps · Pickup</button>
        <button type="button" onclick="openTripNavigation('${escapeText(booking.id)}','dropoff','google')">Google Maps · Drop-off</button>
        <button type="button" class="secondary" onclick="openTripNavigation('${escapeText(booking.id)}','dropoff','waze')">Waze · Drop-off</button>
        <button type="button" class="secondary" onclick="openTripNavigation('${escapeText(booking.id)}','dropoff','yango')">Yango Maps · Drop-off</button>
      </div>
      ${["accepted","arrived","guest_received"].includes(String(booking.status||"").toLowerCase()) ? (activeLocationBookingId===booking.id ? '<button type="button" class="secondary" onclick="stopDriverLocationSharing()">STOP LIVE LOCATION SHARING</button>' : '<button type="button" onclick="startDriverLocationSharing(\''+escapeText(booking.id)+'\')">START LIVE LOCATION SHARING</button>') : ""}

      <div class="card">
        <h3>Booking Activity</h3>
        <div id="driverActivity-${escapeText(booking.id)}" class="muted">Loading activity...</div>
      </div>

      <p class="muted">After you accept this trip, YESBOSS can request location access to share your live position with authorized office staff. You can stop sharing at any time.</p>
      <div class="photo-panel">
        <h3>Trip Photo Evidence</h3>
        <p class="muted">${booking.trip_type === "departure" ? "Upload a clear photo of the hotel pickup / meeting point." : "Upload a clear photo of the airport terminal / meeting point."}</p>
        <input id="photoFile-${escapeText(booking.id)}" type="file" accept="image/jpeg,image/png,image/webp">
        <button type="button" onclick="uploadBookingPhoto('${escapeText(booking.id)}')">UPLOAD TRIP PHOTO</button>
        <p class="message" id="photoMessage-${escapeText(booking.id)}"></p>
        <div id="photoList-${escapeText(booking.id)}" class="muted">Loading uploaded photos...</div>
      </div>

      ${
        booking.status === "assigned"
          ? `
            <button onclick="driverBookingAction('${escapeText(booking.id)}', 'accepted')">
              ACCEPT
            </button>
            <button class="secondary"
              onclick="driverBookingAction('${escapeText(booking.id)}', 'rejected')">
              REJECT
            </button>
          `
          : booking.status === "accepted"
          ? `
            <button onclick="driverBookingAction('${escapeText(booking.id)}', 'arrived')">
              ARRIVED
            </button>
          `
          : booking.status === "arrived"
          ? `
            <button onclick="driverBookingAction('${escapeText(booking.id)}', 'guest_received')">
              GUEST RECEIVED
            </button>
          `
          : booking.status === "guest_received"
          ? `
            <button onclick="driverBookingAction('${escapeText(booking.id)}', 'completed')">
              COMPLETE
            </button>
          `
          : ""
      }
    </div>
  `).join("");

  await Promise.all(data.flatMap(booking => [
    loadBookingPhotoGallery(booking.id, "photoList-" + booking.id),
    loadBookingActivity(booking.id, "driverActivity-" + booking.id)
  ]));
}



/* YESBOSS Advanced Beta: company search, protected driver records, vehicle compliance, trip navigation and opt-in live tracking. */
async function runGlobalSearch() {
  const input = document.getElementById("globalSearchInput");
  const target = document.getElementById("globalSearchResults");
  if (!input || !target || !isYesbossOffice()) return;
  const q = input.value.trim().replace(/[^a-zA-Z0-9@.+ -]/g, "");
  if (q.length < 2) { target.textContent = "Type at least 2 letters or numbers."; return; }
  target.textContent = "Searching permitted company records...";
  const pattern = "%" + q + "%";
  const [drivers, vehicles, refs, guests, customerNames, phones, pickups, dropoffs, customerRequests] = await Promise.all([
    db.from("profiles").select("id,full_name,driver_id,mobile,is_active").eq("role","driver").or("full_name.ilike."+pattern+",driver_id.ilike."+pattern+",mobile.ilike."+pattern).limit(30),
    db.from("vehicles").select("id,make_model,plate_number,color,vehicle_type").or("plate_number.ilike."+pattern+",make_model.ilike."+pattern).limit(30),
    db.from("bookings").select("id,booking_reference,guest_name,customer_name,guest_phone,pickup_location,dropoff_location,booking_date,status").ilike("booking_reference",pattern).limit(20),
    db.from("bookings").select("id,booking_reference,guest_name,customer_name,guest_phone,pickup_location,dropoff_location,booking_date,status").ilike("guest_name",pattern).limit(20),
    db.from("bookings").select("id,booking_reference,guest_name,customer_name,guest_phone,pickup_location,dropoff_location,booking_date,status").ilike("customer_name",pattern).limit(20),
    db.from("bookings").select("id,booking_reference,guest_name,customer_name,guest_phone,pickup_location,dropoff_location,booking_date,status").ilike("guest_phone",pattern).limit(20),
    db.from("bookings").select("id,booking_reference,guest_name,customer_name,guest_phone,pickup_location,dropoff_location,booking_date,status").ilike("pickup_location",pattern).limit(20),
    db.from("bookings").select("id,booking_reference,guest_name,customer_name,guest_phone,pickup_location,dropoff_location,booking_date,status").ilike("dropoff_location",pattern).limit(20),
    db.from("customer_booking_requests").select("id,customer_name,customer_phone,pickup_location,dropoff_location,booking_date,vehicle_type,status").or("customer_name.ilike."+pattern+",customer_phone.ilike."+pattern).limit(30)
  ]);
  const errors=[drivers.error,vehicles.error,refs.error,guests.error,customerNames.error,phones.error,pickups.error,dropoffs.error,customerRequests.error].filter(Boolean);
  if(errors.length){target.textContent="Search error: "+errors[0].message;return;}
  const items=[];
  (drivers.data||[]).forEach(x=>items.push('<div class="message"><strong>Driver:</strong> '+escapeText(x.full_name)+' · '+escapeText(x.driver_id||"")+' <button type="button" class="secondary" data-open-driver="'+escapeText(x.id)+'">OPEN PROFILE</button></div>'));
  (vehicles.data||[]).forEach(x=>items.push('<div class="message"><strong>Vehicle:</strong> '+escapeText(x.make_model)+' · '+escapeText(x.plate_number)+' · '+escapeText(x.color)+'</div>'));
  const bookingMap=new Map();
  [refs.data,guests.data,customerNames.data,phones.data,pickups.data,dropoffs.data].forEach(group=>(group||[]).forEach(x=>bookingMap.set(x.id,x)));
  Array.from(bookingMap.values()).forEach(x=>items.push('<div class="message"><strong>Booking:</strong> '+escapeText(x.booking_reference)+' · '+escapeText(x.guest_name||x.customer_name)+' · '+escapeText(x.booking_date)+' · '+escapeText(x.status)+' <button type="button" class="secondary" data-open-booking="'+escapeText(x.id)+'">OPEN</button></div>'));
  (customerRequests.data||[]).forEach(x=>items.push('<div class="message"><strong>Customer Request:</strong> '+escapeText(x.customer_name)+' · '+escapeText(x.customer_phone)+' · '+escapeText(x.pickup_location)+' → '+escapeText(x.dropoff_location)+' · '+escapeText(x.booking_date)+' · '+escapeText(x.status)+'</div>'));
  target.innerHTML=items.length?items.join(""):'<div class="empty-state">No matching records found.</div>';
  target.querySelectorAll("[data-open-driver]").forEach(b=>b.addEventListener("click",()=>showDriverProfile(b.dataset.openDriver)));
  target.querySelectorAll("[data-open-booking]").forEach(b=>b.addEventListener("click",()=>showBookingDetails(b.dataset.openBooking)));
}
function filterDriverDirectory() {
  const q=(document.getElementById("driverDirectorySearch")?.value||"").trim().toLowerCase();
  const rows=document.getElementById("driverManagementRows");
  if(!rows)return;
  rows.querySelectorAll("tr").forEach(row=>row.style.display=!q||row.textContent.toLowerCase().includes(q)?"":"none");
}
async function showDriverProfile(driverId) {
  const host=document.getElementById("bookingDetails");
  if(!host)return;
  host.innerHTML='<div class="card">Loading driver profile...</div>';
  const [profile,privateResult,vehicle,trips,shifts,attendance,leave]=await Promise.all([
    db.from("profiles").select("id,full_name,driver_id,mobile,is_active,created_at,vehicle_id").eq("id",driverId).single(),
    isYesbossAdmin()?db.from("driver_private_profiles").select("*").eq("driver_user_id",driverId).maybeSingle():Promise.resolve({data:null,error:null}),
    db.from("vehicles").select("id,make_model,plate_number,color,vehicle_type,status,registration_expiry,insurance_expiry").eq("driver_id",driverId).maybeSingle(),
    db.from("bookings").select("id,status,booking_date").eq("assigned_driver",driverId).order("booking_date",{ascending:false}).limit(500),
    db.from("driver_shifts").select("id,shift_start,shift_end,status,notes").eq("driver_id",driverId).order("shift_start",{ascending:false}).limit(10),
    db.from("driver_attendance").select("work_date,attendance_status,clock_in,clock_out,notes").eq("driver_id",driverId).order("work_date",{ascending:false}).limit(10),
    db.from("driver_leave_requests").select("start_date,end_date,leave_type,status,reason").eq("driver_id",driverId).order("start_date",{ascending:false}).limit(10)
  ]);
  if(profile.error){host.innerHTML='<div class="card">Could not load driver: '+escapeText(profile.error.message)+'</div>';return;}
  const secondaryErrors=[privateResult.error,vehicle.error,trips.error,shifts.error,attendance.error,leave.error].filter(Boolean);
  if(secondaryErrors.length){host.innerHTML='<div class="card">Driver profile is incomplete because some records could not be loaded: '+escapeText(secondaryErrors.map(x=>x.message).join(" · "))+'</div>';return;}
  const privateInfo=privateResult.data||{};
  const all=trips.data||[];
  const completed=all.filter(x=>x.status==="completed").length;
  const cancelled=all.filter(x=>x.status==="cancelled").length;
  const recentShifts=shifts.data||[], recentAttendance=attendance.data||[], recentLeave=leave.data||[];
  const vehicleInfo=vehicle.data;
  const vehicleCompliance=vehicleInfo?[
    ["Registration",vehicleInfo.registration_expiry],
    ["Insurance",vehicleInfo.insurance_expiry]
  ].map(([label,date])=>({label,date,valid:Boolean(date)&&date>=new Date().toLocaleDateString("en-CA",{timeZone:"Asia/Dubai"})})): [];
  const operationalHtml='<h3>Shift & Attendance History</h3>'+
    '<p><strong>Upcoming / recent shifts:</strong> '+recentShifts.length+'</p>'+
    (recentShifts.length?recentShifts.slice(0,5).map(x=>'<div class="message">'+escapeText(driverShiftDisplay(x.shift_start)+' – '+driverShiftDisplay(x.shift_end))+' · '+escapeText(String(x.status||"").toUpperCase())+'</div>').join(""):'<p class="muted">No shifts recorded.</p>')+
    '<p><strong>Recent attendance:</strong></p>'+
    (recentAttendance.length?recentAttendance.slice(0,5).map(x=>'<div class="message">'+escapeText(x.work_date)+' · '+escapeText(String(x.attendance_status||"").toUpperCase())+' · In '+escapeText(driverAttendanceTimeDisplay(x.clock_in))+' · Out '+escapeText(driverAttendanceTimeDisplay(x.clock_out))+'</div>').join(""):'<p class="muted">No attendance records.</p>')+
    '<h3>Leave History</h3>'+
    (recentLeave.length?recentLeave.slice(0,5).map(x=>'<div class="message">'+escapeText(x.start_date+' → '+x.end_date)+' · '+escapeText(String(x.leave_type||"").toUpperCase())+' · '+escapeText(String(x.status||"").toUpperCase())+'</div>').join(""):'<p class="muted">No leave requests.</p>');
  let privateHtml="";
  if(isYesbossAdmin()){
    const documentExpiryRows=[
      ["Passport",privateInfo.passport_expiry],
      ["Emirates ID",privateInfo.emirates_id_expiry],
      ["Driving Licence",privateInfo.driving_license_expiry],
      ["Visa",privateInfo.visa_expiry]
    ].map(([label,date])=>'<div class="message"><strong>'+escapeText(label)+':</strong> '+escapeText(date||"Not recorded")+' · '+escapeText(driverDocumentExpiryStatus(date))+'</div>').join("");
    privateHtml='<h3>Private HR & Document Expiry Details</h3><p class="muted">Only last 4 characters are stored here. Full passport and Emirates ID numbers or document scans are not stored in this table.</p>'+
      '<h4>Document Expiry Alerts</h4>'+documentExpiryRows+
      '<form id="driverPrivateProfileForm" onsubmit="saveDriverPrivateProfile(event,\''+escapeText(driverId)+'\')">'+
      '<label>Passport — last 4 characters</label><input id="dpPassportLast4" maxlength="4" value="'+escapeText(privateInfo.passport_last4||"")+'" pattern="[A-Za-z0-9]{4}" placeholder="Last 4 only">'+
      '<label>Passport Expiry</label><input id="dpPassportExpiry" type="date" value="'+escapeText(privateInfo.passport_expiry||"")+'">'+
      '<label>Emirates ID — last 4 characters</label><input id="dpEidLast4" maxlength="4" value="'+escapeText(privateInfo.emirates_id_last4||"")+'" pattern="[A-Za-z0-9]{4}" placeholder="Last 4 only">'+
      '<label>Emirates ID Expiry</label><input id="dpEidExpiry" type="date" value="'+escapeText(privateInfo.emirates_id_expiry||"")+'">'+
      '<label>Driving Licence — last 4 characters</label><input id="dpLicenceLast4" maxlength="4" value="'+escapeText(privateInfo.driving_license_last4||"")+'" pattern="[A-Za-z0-9]{4}" placeholder="Last 4 only">'+
      '<label>Driving Licence Expiry</label><input id="dpLicenceExpiry" type="date" value="'+escapeText(privateInfo.driving_license_expiry||"")+'">'+
      '<label>Visa Expiry</label><input id="dpVisaExpiry" type="date" value="'+escapeText(privateInfo.visa_expiry||"")+'">'+
      '<label>Emergency Contact Name</label><input id="dpEmergencyName" maxlength="100" value="'+escapeText(privateInfo.emergency_contact_name||"")+'">'+
      '<label>Emergency Contact Phone</label><input id="dpEmergencyPhone" type="tel" maxlength="30" value="'+escapeText(privateInfo.emergency_contact_phone||"")+'">'+
      '<label>Employment Status</label><select id="dpEmploymentStatus"><option value="active" '+(privateInfo.employment_status==="active"?"selected":"")+'>Active</option><option value="on_leave" '+(privateInfo.employment_status==="on_leave"?"selected":"")+'>On Leave</option><option value="suspended" '+(privateInfo.employment_status==="suspended"?"selected":"")+'>Suspended</option><option value="inactive" '+(privateInfo.employment_status==="inactive"?"selected":"")+'>Inactive</option></select>'+
      '<label>Joining Date</label><input id="dpJoinedOn" type="date" value="'+escapeText(privateInfo.joined_on||"")+'">'+
      '<button type="submit" class="full">SAVE PRIVATE HR DETAILS</button><p id="dpSaveMessage" class="message"></p></form>';
  }
  host.innerHTML='<div class="card"><div class="topline"><h3>Driver Profile · '+escapeText(profile.data.full_name)+'</h3><button class="secondary" onclick="closeBookingDetails()">CLOSE</button></div>'+
    '<p><strong>Driver ID:</strong> '+escapeText(profile.data.driver_id||"—")+'</p><p><strong>Mobile:</strong> '+escapeText(profile.data.mobile||"—")+'</p>'+
    '<p><strong>Account:</strong> '+(profile.data.is_active?"ACTIVE":"INACTIVE")+'</p>'+
    '<h3>Assigned Vehicle</h3><p>'+escapeText(vehicleInfo?vehicleInfo.make_model+" · "+vehicleInfo.plate_number+" · "+vehicleInfo.color+" · "+vehicleInfo.vehicle_type:"No vehicle assigned")+'</p>'+
    (vehicleInfo?'<p><strong>Registration:</strong> '+escapeText(vehicleCompliance[0].date||"Not recorded")+' · '+(vehicleCompliance[0].valid?"Valid":"Check required")+'<br><strong>Insurance:</strong> '+escapeText(vehicleCompliance[1].date||"Not recorded")+' · '+(vehicleCompliance[1].valid?"Valid":"Check required")+'</p>':"")+
    '<h3>Work Summary</h3><div class="stats"><div class="stat"><span>Total Trips</span><strong>'+all.length+'</strong></div><div class="stat"><span>Completed</span><strong>'+completed+'</strong></div><div class="stat"><span>Cancelled</span><strong>'+cancelled+'</strong></div></div>'+operationalHtml+privateHtml+'</div>';
  host.scrollIntoView({behavior:"smooth",block:"start"});
}
async function saveDriverPrivateProfile(event,driverId) {
  event.preventDefault();
  if(!isYesbossAdmin()){alert("Admin access required.");return;}
  const message=document.getElementById("dpSaveMessage");
  const last4=id=>(document.getElementById(id)?.value||"").trim().toUpperCase()||null;
  const payload={
    driver_user_id:driverId,
    passport_last4:last4("dpPassportLast4"),
    passport_expiry:document.getElementById("dpPassportExpiry").value||null,
    emirates_id_last4:last4("dpEidLast4"),
    emirates_id_expiry:document.getElementById("dpEidExpiry").value||null,
    driving_license_last4:last4("dpLicenceLast4"),
    driving_license_expiry:document.getElementById("dpLicenceExpiry").value||null,
    visa_expiry:document.getElementById("dpVisaExpiry").value||null,
    emergency_contact_name:document.getElementById("dpEmergencyName").value.trim()||null,
    emergency_contact_phone:document.getElementById("dpEmergencyPhone").value.trim()||null,
    employment_status:document.getElementById("dpEmploymentStatus").value,
    joined_on:document.getElementById("dpJoinedOn").value||null,
    updated_at:new Date().toISOString()
  };
  message.textContent="Saving private HR details...";
  const {data:saved,error}=await db.from("driver_private_profiles").upsert(payload,{onConflict:"driver_user_id"}).select("driver_user_id").single();
  message.textContent=error||!saved?"Save failed: "+(error?.message||"The HR record was not confirmed as saved."):"Private HR details saved. Only Admin can access this record.";
}
async function openTripNavigation(bookingId, destinationType, provider) {
  const {data,error}=await db.from("bookings").select("pickup_location,dropoff_location").eq("id",bookingId).single();
  if(error){alert("Could not load trip location: "+error.message);return;}
  const destination=destinationType==="pickup"?data.pickup_location:data.dropoff_location;
  if(!destination){alert("This booking has no saved destination.");return;}
  const encoded=encodeURIComponent(destination);
  const url=provider==="waze"?"https://waze.com/ul?q="+encoded+"&navigate=yes":
    provider==="yango"?"geo:0,0?q="+encoded:
    "https://www.google.com/maps/dir/?api=1&destination="+encoded+"&travelmode=driving";
  window.location.href=url;
}
async function startDriverLocationSharing(bookingId) {
  if(!currentUser){alert("Please sign in again before sharing location.");return;}
  const {data:booking,error}=await db.from("bookings").select("id,status,assigned_driver").eq("id",bookingId).single();
  if(error || !booking || booking.assigned_driver!==currentUser.id || !["accepted","arrived","guest_received"].includes(String(booking.status).toLowerCase())){
    alert("Live location is available only for your active assigned trip.");return;
  }
  const capacitor=window.Capacitor,plugins=capacitor?.Plugins||{};
  const backgroundGeolocation=plugins.BackgroundGeolocation,localNotifications=plugins.LocalNotifications;
  const isNativeAndroid=Boolean(capacitor?.isNativePlatform?.()&&capacitor?.getPlatform?.()==="android");
  if(isNativeAndroid&&(!backgroundGeolocation||!localNotifications)){alert("Background location support is not installed in this app version. Please update YESBOSS before starting this trip.");return;}
  if(!backgroundGeolocation&&!navigator.geolocation){alert("Location is not available on this device.");return;}
  if(driverLocationWatchId!==null&&navigator.geolocation)navigator.geolocation.clearWatch(driverLocationWatchId);
  if(driverBackgroundWatcherId&&backgroundGeolocation){try{await backgroundGeolocation.removeWatcher({id:driverBackgroundWatcherId});}catch(error){console.warn("Could not remove previous GPS watcher:",error);}driverBackgroundWatcherId=null;}
  activeLocationBookingId=bookingId;
  showYesbossToast("Requesting location access","YESBOSS shares your position with authorized office staff only while your assigned trip is active.");
  let firstLocationUpdate=true;
  const saveLocation=async location=>{
    if(!location||activeLocationBookingId!==bookingId||!currentUser)return;
    const latitude=Number(location.latitude),longitude=Number(location.longitude),accuracy=Number(location.accuracy);
    if(!Number.isFinite(latitude)||latitude < -90||latitude > 90||!Number.isFinite(longitude)||longitude < -180||longitude > 180||!Number.isFinite(accuracy)||accuracy < 0||accuracy > 50000){showYesbossToast("Waiting for a better GPS fix","The current GPS reading is outside the accepted accuracy range.");return;}
    const {error:saveError}=await db.from("driver_live_locations").upsert({driver_user_id:currentUser.id,booking_id:bookingId,latitude,longitude,accuracy_m:accuracy,sharing_active:true,recorded_at:new Date().toISOString()},{onConflict:"driver_user_id"});
    if(saveError){
      showYesbossToast("Location update failed",saveError.message);
      if(saveError.code==="42501"||/row-level security/i.test(String(saveError.message||""))){
        if(driverLocationWatchId!==null&&navigator.geolocation)navigator.geolocation.clearWatch(driverLocationWatchId);driverLocationWatchId=null;
        if(driverBackgroundWatcherId&&backgroundGeolocation){try{await backgroundGeolocation.removeWatcher({id:driverBackgroundWatcherId});}catch(error){console.warn("Could not stop revoked background GPS watcher:",error);}driverBackgroundWatcherId=null;}
        activeLocationBookingId=null;showYesbossToast("Live location stopped","This trip is no longer authorized for your account. GPS sharing has been stopped.");
      }
    }else if(firstLocationUpdate){firstLocationUpdate=false;showYesbossToast("Live location active",isNativeAndroid?"Background GPS is running with the YESBOSS location notification.":"Your first GPS update has been saved for this active trip.");}
  };
  if(isNativeAndroid&&backgroundGeolocation){
    try{
      const permission=await localNotifications.checkPermissions();
      const notificationPermission=permission?.display==="granted"?permission:await localNotifications.requestPermissions();
      if(notificationPermission?.display!=="granted"){activeLocationBookingId=null;alert("Allow notifications so Android can show the persistent YESBOSS location-sharing notification during your trip.");return;}
      driverBackgroundWatcherId=await backgroundGeolocation.addWatcher({backgroundTitle:"YESBOSS Trip Location",backgroundMessage:"YESBOSS is sharing your live location with authorized office staff during your active trip.",requestPermissions:true,stale:false,distanceFilter:25},(location,watchError)=>{
        if(watchError){showYesbossToast("Background GPS issue",watchError.message||"Location permission or GPS is unavailable.");stopDriverLocationSharing();return;}
        if(location)void saveLocation(location);
      });
      showYesbossToast("Background GPS started","A persistent notification will remain visible while your active trip is being tracked.");
    }catch(error){activeLocationBookingId=null;driverBackgroundWatcherId=null;showYesbossToast("Could not start background GPS",error?.message||String(error));return;}
  }else{
    driverLocationWatchId=navigator.geolocation.watchPosition(position=>void saveLocation({latitude:position.coords.latitude,longitude:position.coords.longitude,accuracy:position.coords.accuracy,time:position.timestamp}),error=>{showYesbossToast("Location permission / GPS issue",error.message);stopDriverLocationSharing();},{enableHighAccuracy:true,maximumAge:10000,timeout:20000});
  }
  loadDriverBookings();
}
async function stopDriverLocationSharing() {
  if(driverLocationWatchId!==null&&navigator.geolocation)navigator.geolocation.clearWatch(driverLocationWatchId);
  driverLocationWatchId=null;
  const backgroundGeolocation=window.Capacitor?.Plugins?.BackgroundGeolocation;
  if(driverBackgroundWatcherId&&backgroundGeolocation){try{await backgroundGeolocation.removeWatcher({id:driverBackgroundWatcherId});}catch(error){console.warn("Could not remove native background GPS watcher:",error);showYesbossToast("GPS stop needs attention",error?.message||String(error));}}
  driverBackgroundWatcherId=null;activeLocationBookingId=null;
  let stopError=null;
  if(currentUser){const {error}=await db.from("driver_live_locations").update({sharing_active:false,recorded_at:new Date().toISOString()}).eq("driver_user_id",currentUser.id).eq("sharing_active",true);stopError=error;}
  if(stopError){console.warn("Could not confirm live location stop in the database:",stopError.message);showYesbossToast("Location stopped on this phone","The server could not confirm the sharing status: "+stopError.message);}
  else showYesbossToast("Live location stopped","Your phone has stopped sending location updates.");
  if(currentUser&&String(currentProfile?.role||"").toLowerCase()==="driver")await loadDriverBookings();
}
function setupLiveLocationMonitorRealtime() {
  if (!isYesbossOffice() || !currentUser || !db.channel) return;
  if (yesbossLiveLocationPollTimer) clearInterval(yesbossLiveLocationPollTimer);
  yesbossLiveLocationPollTimer = setInterval(() => {
    const host = document.getElementById("liveLocationRows");
    if (host && host.offsetParent !== null) loadLiveLocationMonitor();
  }, 30000);
  if (yesbossLiveLocationChannel) {
    db.removeChannel(yesbossLiveLocationChannel);
    yesbossLiveLocationChannel = null;
  }
  yesbossLiveLocationChannel = db.channel("yesboss-live-locations-" + currentUser.id)
    .on("postgres_changes", { event: "*", schema: "public", table: "driver_live_locations" }, () => {
      if (yesbossLiveLocationRefreshTimer) clearTimeout(yesbossLiveLocationRefreshTimer);
      yesbossLiveLocationRefreshTimer = setTimeout(() => {
        yesbossLiveLocationRefreshTimer = null;
        const host = document.getElementById("liveLocationRows");
        if (host && host.offsetParent !== null) loadLiveLocationMonitor();
      }, 1500);
    })
    .subscribe(status => {
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        const host = document.getElementById("liveLocationRows");
        if (host) host.textContent = "Live location updates are delayed. Use REFRESH to reload the latest locations.";
      }
    });
}
async function loadLiveLocationMonitor() {
  if(!isYesbossOffice())return;
  const host=document.getElementById("liveLocationRows");
  if(!host)return;
  host.textContent="Loading live locations...";
  const {data,error}=await db.from("driver_live_locations").select("*").eq("sharing_active",true).order("recorded_at",{ascending:false});
  if(error){host.textContent="Could not load locations: "+error.message;return;}
  const list=data||[];
  if(!list.length){host.innerHTML='<div class="empty-state">No drivers are currently sharing location.</div>';return;}
  const driverIds=[...new Set(list.map(loc=>loc.driver_user_id).filter(Boolean))];
  const bookingIds=[...new Set(list.map(loc=>loc.booking_id).filter(Boolean))];
  const [profileResult,bookingResult]=await Promise.all([
    driverIds.length ? db.from("profiles").select("id,full_name,driver_id").in("id",driverIds) : Promise.resolve({data:[],error:null}),
    bookingIds.length ? db.from("bookings").select("id,booking_reference,guest_name,customer_name,status").in("id",bookingIds) : Promise.resolve({data:[],error:null})
  ]);
  if(profileResult.error || bookingResult.error) {
    host.textContent="Could not load live-location driver/booking details: "+
      (profileResult.error?.message || bookingResult.error?.message);
    return;
  }
  const profilesById=new Map((profileResult.data||[]).map(profile=>[profile.id,profile]));
  const bookingsById=new Map((bookingResult.data||[]).map(booking=>[booking.id,booking]));
  const rows=list.map(loc=>{
    const profile=profilesById.get(loc.driver_user_id);
    const booking=bookingsById.get(loc.booking_id);
    const recordedAt = new Date(loc.recorded_at).getTime();
    const age = Number.isFinite(recordedAt) ? Math.max(0,Math.round((Date.now()-recordedAt)/1000)) : null;
    const stale = age === null || age > 120;
    const latitude = Number(loc.latitude);
    const longitude = Number(loc.longitude);
    const validCoordinates = Number.isFinite(latitude) && latitude >= -90 && latitude <= 90 &&
      Number.isFinite(longitude) && longitude >= -180 && longitude <= 180;
    const accuracy = Number.isFinite(Number(loc.accuracy_m)) && Number(loc.accuracy_m) >= 0
      ? Math.round(Number(loc.accuracy_m)) + " m" : "Unknown";
    const coordinates = latitude + "," + longitude;
    const mapUrl = validCoordinates ? "https://www.google.com/maps?q=" + encodeURIComponent(coordinates) : "";
    const wazeUrl = validCoordinates ? "https://waze.com/ul?ll=" + encodeURIComponent(coordinates) + "&navigate=yes" : "";
    const yangoUrl = validCoordinates ? "geo:" + encodeURIComponent(coordinates) + "?q=" + encodeURIComponent(coordinates) : "";
    const locationLinks = validCoordinates
      ? '<a href="' + mapUrl + '" target="_blank" rel="noopener">GOOGLE MAPS</a> · ' +
        '<a href="' + wazeUrl + '" target="_blank" rel="noopener">WAZE</a> · ' +
        '<a href="' + yangoUrl + '" target="_blank" rel="noopener">YANGO / MAP APP</a>'
      : '<span class="muted">Invalid GPS coordinates — map link hidden.</span>';
    return '<div class="message"><strong>'+escapeText(profile?.full_name||"Driver")+'</strong> · '+escapeText(profile?.driver_id||"")+
      '<br>Booking: '+escapeText(booking?.booking_reference||"—")+' · '+escapeText(booking?.status||"")+
      '<br>Last update: '+(age===null?"Unknown":age+' sec ago')+' · GPS accuracy: '+escapeText(accuracy)+' · '+(stale?"STALE":"LIVE")+
      '<br>' + locationLinks + '</div>';
  });
  host.innerHTML=rows.join("");
}

function bookingEventLabel(eventType) {
  const labels = {
    booking_created: "Booking Created",
    booking_edited: "Booking Details Edited",
    booking_cancelled: "Booking Cancelled",
    driver_assigned: "Driver Assigned",
    driver_reassigned: "Driver Reassigned",
    driver_unassigned: "Driver Unassigned",
    accepted: "Booking Accepted",
    rejected: "Booking Rejected",
    arrived: "Driver Arrived",
    guest_received: "Guest Received",
    completed: "Booking Completed"
  };
  return labels[eventType] || String(eventType || "Activity").replace(/_/g, " ");
}


async function loadBookingActivity(bookingId, targetId) {
  const target = document.getElementById(targetId);
  if (!target) return;

  target.textContent = "Loading activity...";

  const { data: events, error } = await db
    .from("booking_events")
    .select("id, event_type, notes, created_at, actor_user_id, driver_id")
    .eq("booking_id", bookingId)
    .order("created_at", { ascending: true });

  if (error) {
    target.textContent = "Activity log unavailable: " + error.message;
    return;
  }

  if (!events || events.length === 0) {
    target.textContent = "No activity recorded for this booking yet.";
    return;
  }

  const profileIds = [...new Set(events.flatMap(event =>
    [event.actor_user_id, event.driver_id].filter(Boolean)
  ))];

  let profileMap = new Map();
  if (profileIds.length) {
    const { data: profiles, error: profileError } = await db
      .from("profiles")
      .select("id, full_name, role")
      .in("id", profileIds);

    if (!profileError) {
      profileMap = new Map((profiles || []).map(profile => [profile.id, profile]));
    }
  }

  target.innerHTML = events.map(event => {
    const actor = profileMap.get(event.actor_user_id);
    const driver = profileMap.get(event.driver_id);
    const actorName = actor?.full_name ||
      (actor?.role === "admin" ? "Admin" : "User");
    const driverText = driver?.full_name
      ? '<p class="muted">Driver: ' + escapeText(driver.full_name) + '</p>'
      : "";
    const when = event.created_at
      ? new Date(event.created_at).toLocaleString()
      : "Time unavailable";

    return '<div style="padding:12px 0;border-bottom:1px solid #394653">' +
      '<strong>' + escapeText(bookingEventLabel(event.event_type)) + '</strong>' +
      '<p class="muted">' + escapeText(actorName) + ' · ' + escapeText(when) + '</p>' +
      (event.notes ? '<p>' + escapeText(event.notes) + '</p>' : '') +
      driverText +
      '</div>';
  }).join("");
}


/* YESBOSS booking photo evidence */
async function uploadBookingPhoto(bookingId) {
  const fileInput = document.getElementById("photoFile-" + bookingId);
  const message = document.getElementById("photoMessage-" + bookingId);
  const file = fileInput?.files?.[0];

  if (!file) {
    if (message) message.textContent = "Please choose a photo first.";
    return;
  }

  const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
  if (!allowedTypes.includes(file.type)) {
    if (message) message.textContent = "Only JPG, PNG or WEBP photos are allowed.";
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    if (message) message.textContent = "Photo must be 5 MB or smaller.";
    return;
  }

  if (!currentUser) {
    if (message) message.textContent = "Please sign in again.";
    return;
  }

  const role = String(currentProfile?.role || "").toLowerCase();
  if (!["driver", "admin", "manager", "staff"].includes(role)) {
    if (message) message.textContent = "Only assigned drivers and authorized office staff can upload trip photos.";
    return;
  }

  const { data: booking, error: bookingError } = await db
    .from("bookings")
    .select("id, trip_type, assigned_driver")
    .eq("id", bookingId)
    .single();

  if (bookingError || !booking) {
    if (message) message.textContent = "Could not verify this booking.";
    return;
  }

  if (role === "driver" && booking.assigned_driver !== currentUser.id) {
    if (message) message.textContent = "This booking is not assigned to your account.";
    return;
  }

  const extension = file.type === "image/png" ? "png" :
    file.type === "image/webp" ? "webp" : "jpg";
  const photoType = booking.trip_type === "departure" ? "hotel-pickup" : "airport-meeting-point";
  const filePath = bookingId + "/" + photoType + "-" + Date.now() + "." + extension;

  if (message) message.textContent = "Uploading photo securely...";

  const { error: uploadError } = await db.storage
    .from("booking-photos")
    .upload(filePath, file, {
      cacheControl: "3600",
      contentType: file.type,
      upsert: false
    });

  if (uploadError) {
    if (message) message.textContent = "Upload failed: " + uploadError.message;
    return;
  }

  const { error: recordError } = await db
    .from("booking_photos")
    .insert({
      booking_id: bookingId,
      uploaded_by: currentUser.id,
      photo_path: filePath,
      no_photo_reason: null
    });

  if (recordError) {
    const { error: cleanupError } = await db.storage
      .from("booking-photos")
      .remove([filePath]);
    if (message) message.textContent = cleanupError
      ? "Photo record could not be saved: " + recordError.message + ". Temporary file cleanup also failed: " + cleanupError.message
      : "Photo record could not be saved: " + recordError.message + ". The temporary upload was removed.";
    return;
  }

  if (fileInput) fileInput.value = "";
  if (message) message.textContent = "Photo uploaded successfully.";
  await loadBookingPhotoGallery(bookingId, "photoList-" + bookingId);
}

async function loadBookingPhotoGallery(bookingId, targetId) {
  const target = document.getElementById(targetId);
  if (!target) return;

  target.textContent = "Loading photo evidence...";

  const { data, error } = await db
    .from("booking_photos")
    .select("id, photo_path, no_photo_reason, created_at, uploaded_by")
    .eq("booking_id", bookingId)
    .order("created_at", { ascending: false });

  if (error) {
    target.textContent = "Photo records unavailable: " + error.message;
    return;
  }

  if (!data || data.length === 0) {
    target.textContent = "No trip photos uploaded yet.";
    return;
  }

  const photos = await Promise.all(data.map(async photo => {
    const { data: signed, error: signedError } = await db.storage
      .from("booking-photos")
      .createSignedUrl(photo.photo_path, 3600);

    return { photo, url: signedError ? null : signed?.signedUrl };
  }));

  target.innerHTML = photos.map(({ photo, url }) => {
    const label = photo.photo_path.split("/").pop() || "Trip photo";
    if (!url) {
      return '<p class="muted">Photo link unavailable: ' + escapeText(label) + '</p>';
    }
    return `
      <div class="photo-item" style="margin:12px 0;padding:10px;border:1px solid #596775;border-radius:8px">
        <p class="muted">${escapeText(label)} · ${escapeText(photo.created_at || "")}</p>
        <a href="${escapeText(url)}" target="_blank" rel="noopener">
          <img src="${escapeText(url)}" alt="YESBOSS trip evidence"
            style="display:block;width:100%;max-width:420px;height:auto;border-radius:8px">
        </a>
      </div>
    `;
  }).join("");
}

async function driverBookingAction(bookingId, action) {
  const shouldStopLocation = ["completed","cancelled","rejected"].includes(String(action).toLowerCase()) && activeLocationBookingId===bookingId;
  const messages = {
    accepted: "Accepting booking...",
    rejected: "Rejecting booking...",
    arrived: "Updating arrival status...",
    guest_received: "Updating guest received status...",
    completed: "Completing booking..."
  };

  if (!confirm("Are you sure you want to " +
    action.replace("_", " ") + "?")) {
    return;
  }

  const container = document.getElementById("driverBookings");

  if (container) {
    container.textContent = messages[action] || "Updating booking...";
  }

  const { data, error } = await db.rpc("yesboss_driver_update", {
    p_booking_id: bookingId,
    p_action: action
  });

  if (error) {
    alert("Booking Error: " + error.message);
    await loadDriverBookings();
    return;
  }

  if (shouldStopLocation) {
    if (driverLocationWatchId !== null && navigator.geolocation) navigator.geolocation.clearWatch(driverLocationWatchId);
    driverLocationWatchId = null;
    activeLocationBookingId = null;
  }

  if (String(action).toLowerCase() === "accepted") {
    // Ask for location permission only after the driver explicitly accepts the trip.
    await startDriverLocationSharing(bookingId);
  }

  alert(data || "Booking updated successfully.");

  await loadDriverBookings();
    }
async function showBookingDetails(bookingId) {
  const container = document.getElementById("bookingDetails");

  if (!container) return;

  container.innerHTML = `
    <div class="card">
      <p>Loading booking details...</p>
    </div>
  `;

  const { data: booking, error } = await db
    .from("bookings")
    .select("*")
    .eq("id", bookingId)
    .single();

  if (error) {
    container.innerHTML = `
      <div class="card">
        <p>Booking Error: ${escapeText(error.message)}</p>
        <button onclick="closeBookingDetails()">CLOSE</button>
      </div>
    `;
    return;
  }

  container.innerHTML = `
    <div class="card">
      <h3>Booking Details</h3>

      <p><strong>Reference:</strong>
        ${escapeText(booking.booking_reference || "N/A")}
      </p>

      <p><strong>Guest:</strong>
        ${escapeText(booking.guest_name || booking.customer_name || "N/A")}
      </p>

      <p><strong>Phone:</strong>
        ${escapeText(booking.guest_phone || "N/A")}
      </p>

      <p><strong>Trip:</strong>
        ${escapeText(booking.trip_type || booking.booking_type || "N/A")}
      </p>

      <p><strong>Pickup:</strong>
        ${escapeText(booking.pickup_location || "N/A")}
      </p>

      <p><strong>Drop-off:</strong>
        ${escapeText(booking.dropoff_location || "N/A")}
      </p>

      <p><strong>Flight:</strong>
        ${escapeText(booking.flight_number || "N/A")}
      </p>

      <p><strong>Date:</strong>
        ${escapeText(booking.booking_date || "N/A")}
      </p>

      <p><strong>Pickup Time:</strong>
        ${escapeText(booking.pickup_time || "N/A")}
      </p>

      <p><strong>Passengers:</strong>
        ${escapeText(String(booking.passenger_count || 1))}
      </p>

      <p><strong>Required Vehicle Class:</strong>
        ${escapeText(booking.required_vehicle_type || "Sedan")}
      </p>

      <p><strong>Status:</strong>
        ${escapeText(booking.status || "N/A")}
      </p>

      <div id="officeBookingPhotos" class="card">
        <h3>Booking Photo Evidence</h3>
        <p class="muted">Loading uploaded photos...</p>
      </div>

      <div class="card">
        <h3>Booking Activity Log</h3>
        <div id="officeBookingActivity" class="muted">Loading activity...</div>
      </div>

${yesbossCanEditBookingStatus(booking.status) ? `
      <button onclick="editBooking('${escapeText(booking.id)}')">
        EDIT BOOKING
      </button>
      ` : '<p class="muted">Editing is locked for this booking status.</p>'}

      ${!["completed", "cancelled"].includes(String(booking.status || "").toLowerCase()) ? `
        <button class="secondary" onclick="cancelBooking('${escapeText(booking.id)}')">
          CANCEL BOOKING
        </button>
      ` : ""}

      <button class="secondary" onclick="closeBookingDetails()">
        CLOSE
      </button>
    </div>
  `;

  container.scrollIntoView({ behavior: "smooth", block: "start" });
  await Promise.all([
    loadBookingPhotoGallery(bookingId, "officeBookingPhotos"),
    loadBookingActivity(bookingId, "officeBookingActivity")
  ]);
}

function closeBookingDetails() {
  const container = document.getElementById("bookingDetails");

  if (container) {
    container.innerHTML = "";
  }
}

async function cancelBooking(bookingId) {
  if (!currentUser || !["admin", "manager", "staff"].includes(
    String(currentProfile?.role || "").toLowerCase()
  )) {
    alert("Only authorized office accounts can cancel bookings.");
    return;
  }

  const confirmed = confirm(
    "Are you sure you want to cancel this booking? This action will change its status to Cancelled."
  );

  if (!confirmed) return;

  const { data: updated, error } = await db
    .from("bookings")
    .update({ status: "cancelled" })
    .eq("id", bookingId)
    .not("status", "in", '("completed","cancelled")')
    .select("id")
    .maybeSingle();

  if (error) {
    alert("Cancellation failed: " + error.message);
    return;
  }
  if (!updated) {
    alert("This booking was not cancelled. It may already be completed/cancelled, no longer exist, or you may not have permission.");
    return;
  }

  await refreshDashboard();
  await showBookingDetails(bookingId);
  alert("Booking cancelled successfully.");
}

function yesbossCanEditBookingStatus(status) {
  return ["pending","assigned","rejected"].includes(String(status || "").toLowerCase());
}

async function editBooking(bookingId) {
  const container = document.getElementById("bookingDetails");

  if (!container) return;

  container.innerHTML = `
    <div class="card">
      <p>Loading booking for editing...</p>
    </div>
  `;

  if (activeDrivers.length === 0) {
    await loadActiveDrivers();
  }

  const { data: booking, error } = await db
    .from("bookings")
    .select("*")
    .eq("id", bookingId)
    .single();

  if (error) {
    container.innerHTML = `
      <div class="card">
        <p class="message">Booking Error: ${escapeText(error.message)}</p>
        <button onclick="closeBookingDetails()">CLOSE</button>
      </div>
    `;
    return;
  }

  if (!yesbossCanEditBookingStatus(booking.status)) {
    container.innerHTML = `
      <div class="card">
        <h3>Booking Editing Locked</h3>
        <p class="muted">This booking is ${escapeText(String(booking.status || "not editable").replaceAll("_"," ").toUpperCase())}. Only pending, assigned or rejected bookings can be edited. Use the operational cancellation workflow or contact an administrator if a correction is required.</p>
        <button class="secondary" onclick="showBookingDetails('${escapeText(booking.id)}')">BACK TO BOOKING</button>
      </div>
    `;
    return;
  }

  const driverOptions = `
    <option value="">No Driver Assigned</option>
    ${activeDrivers.map(driver => `
      <option value="${escapeText(driver.id)}"
        ${booking.assigned_driver === driver.id ? "selected" : ""}>
        ${escapeText(driver.full_name || "Driver")}
        ${driver.driver_id ? "(" + escapeText(driver.driver_id) + ")" : ""}
      </option>
    `).join("")}
  `;

  container.innerHTML = `
    <div class="card">
      <h3>Edit Booking</h3>

      <p class="muted">
        Reference: ${escapeText(booking.booking_reference || "N/A")}
      </p>

      <form id="editBookingForm">

        <label>Guest Name *</label>
        <input id="editGuestName" type="text" required
          value="${escapeText(booking.guest_name || booking.customer_name || "")}">

        <label>Guest Phone</label>
        <input id="editGuestPhone" type="tel"
          value="${escapeText(booking.guest_phone || "")}">

        <label>Trip Type *</label>
        <select id="editTripType" required>
          <option value="arrival"
            ${booking.trip_type === "arrival" ? "selected" : ""}>
            Arrival
          </option>

          <option value="departure"
            ${booking.trip_type === "departure" ? "selected" : ""}>
            Departure
          </option>
          <option value="point_to_point"
            ${(booking.trip_type || booking.booking_type) === "point_to_point" ? "selected" : ""}>
            Point to Point
          </option>
        </select>

        <label>Passengers *</label>
        <input id="editPassengerCount" type="number" min="1" max="20" step="1" required
          value="${escapeText(String(booking.passenger_count || 1))}">

        <label>Required Vehicle Class *</label>
        <select id="editRequiredVehicleType" required>
          <option value="Sedan" ${(booking.required_vehicle_type || "Sedan") === "Sedan" ? "selected" : ""}>Sedan</option>
          <option value="SUV" ${booking.required_vehicle_type === "SUV" ? "selected" : ""}>SUV</option>
          <option value="Van" ${booking.required_vehicle_type === "Van" ? "selected" : ""}>Van</option>
        </select>

        <label>Pickup Location *</label>
        <input id="editPickupLocation" type="text" required
          value="${escapeText(booking.pickup_location || "")}">

        <label>Drop-off Location *</label>
        <input id="editDropoffLocation" type="text" required
          value="${escapeText(booking.dropoff_location || "")}">

        <label>Flight Number</label>
        <input id="editFlightNumber" type="text"
          value="${escapeText(booking.flight_number || "")}">

        <label>Booking Date *</label>
        <input id="editBookingDate" type="date" required
          value="${escapeText(booking.booking_date || "")}">

        <label>Pickup Time *</label>
        <input id="editPickupTime" type="time" required
          value="${escapeText(booking.pickup_time || "")}">

        <label>Assign Driver</label>
        <select id="editAssignedDriver">
          ${driverOptions}
        </select>

        <p class="muted">
          Current Status: ${escapeText(booking.status || "N/A")}
        </p>

        <button class="full" id="updateBookingButton" type="submit">
          SAVE CHANGES
        </button>

        <button class="secondary full" type="button"
          onclick="showBookingDetails('${escapeText(booking.id)}')">
          CANCEL EDITING
        </button>

        <p class="message" id="editBookingMessage"></p>

      </form>
    </div>
  `;

  document.getElementById("editBookingForm")
    .addEventListener("submit", function(event) {
      updateBooking(event, booking.id, booking.assigned_driver, booking.status, booking.assigned_vehicle_id, booking.booking_date, booking.required_vehicle_type);
    });

  container.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function updateBooking(event, bookingId, oldDriverId, oldStatus, oldVehicleId, oldBookingDate, oldRequiredVehicleType) {
  event.preventDefault();

  const button = document.getElementById("updateBookingButton");
  const message = document.getElementById("editBookingMessage");

  if (!currentUser) {
    message.textContent = "Please sign in again.";
    return;
  }

  const role = String(currentProfile?.role || "").toLowerCase();
  if (!["admin", "manager"].includes(role)) {
    message.textContent = "Only authorized office accounts can edit bookings.";
    return;
  }

  const guestName = document.getElementById("editGuestName").value.trim();
  const guestPhone = document.getElementById("editGuestPhone").value.trim();
  const tripType = document.getElementById("editTripType").value;
  const pickup = document.getElementById("editPickupLocation").value.trim();
  const dropoff = document.getElementById("editDropoffLocation").value.trim();
  const flight = document.getElementById("editFlightNumber").value.trim();
  const bookingDate = document.getElementById("editBookingDate").value;
  const pickupTime = document.getElementById("editPickupTime").value;
  const passengerCount = Number(document.getElementById("editPassengerCount")?.value || 1);
  const requiredVehicleType = document.getElementById("editRequiredVehicleType").value;
  const driverId = document.getElementById("editAssignedDriver").value;

  if (!guestName || !pickup || !dropoff || !bookingDate || !pickupTime) {
    message.textContent = "Please complete all required fields.";
    return;
  }
  if (!["arrival","departure","point_to_point"].includes(tripType)) {
    message.textContent = "Choose a valid trip type.";
    return;
  }
  if (!Number.isInteger(passengerCount) || passengerCount < 1 || passengerCount > 20) {
    message.textContent = "Passenger count must be a whole number from 1 to 20.";
    return;
  }
  if (!["Sedan","SUV","Van"].includes(requiredVehicleType)) {
    message.textContent = "Choose a valid vehicle class.";
    return;
  }

  const validDriver = !driverId ||
    activeDrivers.some(driver => driver.id === driverId);

  if (!validDriver) {
    message.textContent = "Please select a valid active driver.";
    return;
  }

  const driverChanged = driverId !== (oldDriverId || "");
  const currentStatus = String(oldStatus || "").toLowerCase();
  if (!yesbossCanEditBookingStatus(currentStatus)) {
    message.textContent = "Only pending, assigned or rejected bookings can be edited. This trip is already accepted, in progress, completed or cancelled.";
    return;
  }
  const assignmentChanged = driverChanged ||
    bookingDate !== oldBookingDate ||
    requiredVehicleType !== (oldRequiredVehicleType || "Sedan");

  if (assignmentChanged && !["pending","assigned","rejected"].includes(currentStatus)) {
    message.textContent = "An accepted or in-progress trip cannot change its driver, vehicle class or pickup date from the edit form. Contact operations to resolve it.";
    return;
  }

  let assignedVehicleId = null;
  if (driverId) {
    const vehicleCheck = await yesbossGetCompliantVehicleForDriver(driverId, requiredVehicleType, bookingDate);
    if (vehicleCheck.error) {
      message.textContent = vehicleCheck.error;
      return;
    }
    assignedVehicleId = vehicleCheck.vehicle.id;
  }

  const updateData = {
    customer_name: guestName,
    guest_name: guestName,
    guest_phone: guestPhone || null,
    trip_type: tripType,
    booking_type: tripType,
    pickup_location: pickup,
    dropoff_location: dropoff,
    flight_number: flight || null,
    booking_date: bookingDate,
    pickup_time: pickupTime,
    passenger_count: passengerCount,
    required_vehicle_type: requiredVehicleType,
    assigned_driver: driverId || null,
    assigned_vehicle_id: assignedVehicleId
  };

  if (driverChanged) {
    updateData.assigned_by = driverId ? currentUser.id : null;
    updateData.status = driverId ? "assigned" : "pending";
  }

  button.disabled = true;
  button.textContent = "SAVING...";
  message.textContent = "Updating booking. Please wait...";

  try {
    let updateQuery = db
      .from("bookings")
      .update(updateData)
      .eq("id", bookingId)
      .eq("status", currentStatus)
      .eq("booking_date", oldBookingDate)
      .eq("required_vehicle_type", oldRequiredVehicleType || "Sedan");
    if (oldDriverId) updateQuery = updateQuery.eq("assigned_driver", oldDriverId);
    else updateQuery = updateQuery.is("assigned_driver", null);
    if (oldVehicleId) updateQuery = updateQuery.eq("assigned_vehicle_id", oldVehicleId);
    else updateQuery = updateQuery.is("assigned_vehicle_id", null);
    const { data: updated, error } = await updateQuery.select("id").maybeSingle();

    if (error) {
      message.textContent = "Update Error: " + error.message;
      return;
    }
    if (!updated) {
      message.textContent = "This booking changed elsewhere or is no longer editable. Reload the booking and try again.";
      return;
    }

    await refreshDashboard();
    await showBookingDetails(bookingId);

  } catch (error) {
    message.textContent = "Error: " + error.message;

  } finally {
    button.disabled = false;
    button.textContent = "SAVE CHANGES";
  }
}

function setStat(elementId, result) {
  const element = document.getElementById(elementId);

  if (!element) return;

  if (result.error) {
    element.textContent = "Error";
    element.title = result.error.message;
    console.error(result.error);
    return;
  }

  element.textContent = result.count ?? 0;
}

async function logoutUser() {
  if (driverLocationWatchId !== null || activeLocationBookingId) await stopDriverLocationSharing();
  if (yesbossLiveLocationRefreshTimer) { clearTimeout(yesbossLiveLocationRefreshTimer); yesbossLiveLocationRefreshTimer = null; }
  if (yesbossLiveLocationPollTimer) { clearInterval(yesbossLiveLocationPollTimer); yesbossLiveLocationPollTimer = null; }
  if (yesbossLiveLocationChannel) { await db.removeChannel(yesbossLiveLocationChannel); yesbossLiveLocationChannel = null; }
  if (yesbossWhatsAppChannel) { await db.removeChannel(yesbossWhatsAppChannel); yesbossWhatsAppChannel = null; }
  if (yesbossBookingChannel) { await db.removeChannel(yesbossBookingChannel); yesbossBookingChannel = null; }
  const pushUserId = yesbossPushActiveUserId || currentUser?.id;
  if (pushUserId) {
    const { error: pushTokenError } = await db.from("push_device_tokens")
      .update({ is_active: false, updated_at: new Date().toISOString() })
      .eq("user_id", pushUserId)
      .eq("device_id", getPushDeviceId());
    if (pushTokenError) console.warn("YESBOSS push token deactivation failed:", pushTokenError.message);
  }
  yesbossPushActiveUserId = null;
  const { error } = await db.auth.signOut();

  currentUser = null;
  currentProfile = null;
  activeDrivers = [];

  if (error) {
    alert("Logout Error: " + error.message);
    return;
  }

  showLogin("You have been logged out.");
              }


/* YESBOSS Vehicle Management: uses the existing five-column vehicles table. */
function decodeVehicleMakeModel(value) {
  const parts = String(value || "").split(" | ");
  return parts.length > 1 ? [parts[0], parts[1]].filter(Boolean).join(" ") : String(value || "");
}
function resetVehicleForm() {
  const form = document.getElementById("vehicleForm");
  if (form) form.reset();
  const id = document.getElementById("vehicleRecordId");
  if (id) id.value = "";
  const button = document.getElementById("saveVehicleButton");
  if (button) button.textContent = "SAVE VEHICLE";
}
async function loadFleetCompliance() {
  if (!isYesbossOffice()) return;
  const rows = document.getElementById("fleetComplianceRows");
  const message = document.getElementById("fleetComplianceMessage");
  if (!rows) return;
  rows.innerHTML = '<tr><td colspan="5">Checking fleet documents and service dates...</td></tr>';
  const [vehicleResult, serviceResult, fuelOdometerResult, importedOdometerResult, serviceOdometerResult] = await Promise.all([
    db.from("vehicles").select("id,make_model,plate_number,status,registration_expiry,insurance_expiry"),
    db.from("maintenance_records").select("id,vehicle_id,service_date,odometer_km,next_service_date,next_service_odometer_km,vehicles(make_model,plate_number)").order("service_date",{ascending:false}).limit(1000),
    db.from("fuel_logs").select("vehicle_id,odometer_km").not("odometer_km","is",null).order("odometer_km",{ascending:false}).limit(5000),
    db.from("fuel_transactions").select("vehicle_id,plate_number,odometer_km").not("odometer_km","is",null).order("odometer_km",{ascending:false}).limit(5000),
    db.from("maintenance_records").select("vehicle_id,odometer_km").not("odometer_km","is",null).order("odometer_km",{ascending:false}).limit(5000)
  ]);
  if (vehicleResult.error) {
    rows.innerHTML = '<tr><td colspan="5">' + escapeText(vehicleResult.error.message) + '</td></tr>';
    if (message) message.textContent = "Could not load vehicle compliance.";
    return;
  }
  // Compliance dates are calendar dates in Dubai, independent of the phone's timezone.
  const todayDubai = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dubai" });
  const todayDay = Date.parse(todayDubai + "T00:00:00Z");
  const dayDiff = (value) => {
    if (!value) return null;
    const d = Date.parse(String(value).slice(0,10) + "T00:00:00Z");
    return Number.isFinite(d) && Number.isFinite(todayDay) ? Math.round((d-todayDay)/86400000) : null;
  };
  const alerts = [];
  let expired = 0, dueSoon = 0, overdueService = 0;
  for (const v of (vehicleResult.data || [])) {
    for (const [label, value] of [["Registration",v.registration_expiry],["Insurance",v.insurance_expiry]]) {
      if (!value) {
        alerts.push({vehicle:v.make_model,plate:v.plate_number,label:label+" expiry not recorded",date:"Not recorded",priority:"MISSING DATA",rank:1});
        continue;
      }
      const diff = dayDiff(value);
      if (diff === null) {
        alerts.push({vehicle:v.make_model,plate:v.plate_number,label:label+" date invalid",date:String(value),priority:"CHECK DATA",rank:1});
        continue;
      }
      if (diff < 0) { expired++; alerts.push({vehicle:v.make_model,plate:v.plate_number,label:label+" expired",date:value,priority:"EXPIRED",rank:0}); }
      else if (diff <= 30) { dueSoon++; alerts.push({vehicle:v.make_model,plate:v.plate_number,label:label+" expiry",date:value,priority:diff<=7?"URGENT":"DUE SOON",rank:1}); }
    }
  }
  const odometerMap = new Map();
  const recordOdometer = (vehicleId, value) => {
    const number = Number(value);
    if (!vehicleId || !Number.isFinite(number) || number < 0) return;
    odometerMap.set(vehicleId, Math.max(odometerMap.get(vehicleId) || 0, number));
  };
  const vehicleByPlate=new Map((vehicleResult.data||[]).map(v=>[String(v.plate_number||"").trim().toLowerCase(),v.id]));
  for (const item of (fuelOdometerResult.data || [])) recordOdometer(item.vehicle_id,item.odometer_km);
  for (const item of (importedOdometerResult.data || [])) recordOdometer(item.vehicle_id||vehicleByPlate.get(String(item.plate_number||"").trim().toLowerCase()),item.odometer_km);
  for (const item of (serviceOdometerResult.data || [])) recordOdometer(item.vehicle_id,item.odometer_km);
  const serviceErrors=[serviceResult.error,fuelOdometerResult.error,importedOdometerResult.error,serviceOdometerResult.error].filter(Boolean);
  if (serviceErrors.length) {
    if (message) message.textContent = "Vehicle documents loaded; service or odometer reminders are incomplete: " + serviceErrors.map(x=>x.message).join(" · ");
  } else {
    const latestServiceByVehicle=new Map();
    for(const item of (serviceResult.data||[]))if(!latestServiceByVehicle.has(item.vehicle_id))latestServiceByVehicle.set(item.vehicle_id,item);
    for (const item of latestServiceByVehicle.values()) {
      const dateDiff = item.next_service_date ? dayDiff(item.next_service_date) : null;
      const nextKm = item.next_service_odometer_km === null ? null : Number(item.next_service_odometer_km);
      const currentKm = odometerMap.get(item.vehicle_id);
      const dateDue = dateDiff !== null && dateDiff <= 30;
      const kmDue = Number.isFinite(nextKm) && currentKm !== undefined && currentKm >= nextKm;
      const missingOdometer = Number.isFinite(nextKm) && currentKm === undefined;
      if (!dateDue && !kmDue && !missingOdometer) continue;
      const dateOverdue = dateDiff !== null && dateDiff < 0;
      const kmOverdue = kmDue && currentKm > nextKm;
      const labelParts=[];
      if(dateDue)labelParts.push(dateOverdue?"Service date overdue":dateDiff===0?"Service due today":"Service date approaching");
      if(kmDue)labelParts.push("Odometer service due");
      if(missingOdometer)labelParts.push("Current odometer not recorded");
      const overdue=dateOverdue||kmOverdue;
      const priority=overdue?"OVERDUE":missingOdometer&&!dateDue?"MISSING ODOMETER":dateDiff===0?"DUE TODAY":"DUE SOON";
      if(overdue)overdueService++;
      else if(dateDue||kmDue)dueSoon++;
      alerts.push({
        vehicle:item.vehicles?.make_model||"Vehicle",plate:item.vehicles?.plate_number||"",
        label:labelParts.join(" · "),
        date:(item.next_service_date||"No date")+(Number.isFinite(nextKm)?" · "+nextKm.toLocaleString()+" km":""),
        priority,rank:overdue?0:1
      });
    }
  }
  const set = (id,value) => { const el=document.getElementById(id); if(el) el.textContent=String(value); };
  set("fleetTotalCount",(vehicleResult.data||[]).length);
  set("fleetExpiredCount",expired);
  set("fleetDueCount",dueSoon);
  set("fleetServiceCount",overdueService);
  alerts.sort((a,b)=>a.rank-b.rank || String(a.date).localeCompare(String(b.date)));
  rows.innerHTML = alerts.length ? alerts.map(a=>'<tr><td>'+escapeText(a.vehicle||"Vehicle")+'</td><td>'+escapeText(a.plate||"—")+'</td><td>'+escapeText(a.label)+'</td><td>'+escapeText(a.date)+'</td><td><strong>'+escapeText(a.priority)+'</strong></td></tr>').join("") : '<tr><td colspan="5">No upcoming document or service alerts found.</td></tr>';
  if (message && !serviceErrors.length) message.textContent = "Fleet compliance checked. " + alerts.length + " alert(s) require attention.";
}

async function loadVehicles() {
  if (!isYesbossOffice()) return;

  const rows = document.getElementById("vehicleRows");
  const message = document.getElementById("vehicleMessage");
  const driverSelect = document.getElementById("vehicleDriver");
  if (!rows) return;
  if (message) message.textContent = "Loading vehicles...";
  const [vehicleResult, driverResult] = await Promise.all([
    db.from("vehicles").select("id, driver_id, make_model, plate_number, vehicle_type, color, status, ownership_type, owner_name, registration_expiry, insurance_expiry, insurance_provider, fuel_card_reference, salik_tag_reference, created_at").order("created_at", { ascending: false }),
    db.from("profiles").select("id, full_name, driver_id").eq("role", "driver").eq("is_active", true).order("full_name")
  ]);
  if (driverResult.error) {
    if (message) message.textContent = "Driver list error: " + driverResult.error.message;
  } else {
    activeDrivers = driverResult.data || [];
    if (driverSelect) {
      driverSelect.innerHTML = '<option value="">No Driver Assigned</option>' +
        activeDrivers.map(d => '<option value="' + escapeText(d.id) + '">' +
          escapeText(d.full_name || "Driver") + (d.driver_id ? " (" + escapeText(d.driver_id) + ")" : "") +
          '</option>').join("");
    }
  }
  if (vehicleResult.error) {
    rows.innerHTML = '<tr><td colspan="10">' + escapeText(vehicleResult.error.message) + '</td></tr>';
    if (message) message.textContent = "Could not load vehicles.";
    return;
  }
  const vehicles = vehicleResult.data || [];
  if (!vehicles.length) rows.innerHTML = '<tr><td colspan="10">No vehicles added yet.</td></tr>';
  else rows.innerHTML = vehicles.map(v => {
    const driver = activeDrivers.find(d => d.id === v.driver_id);
    const ownership = ({company:"Company",leased:"Leased",third_party:"Third-party"})[v.ownership_type] || "Company";
    const expiry = "Reg: " + (v.registration_expiry || "Not set") + " · Ins: " + (v.insurance_expiry || "Not set");
    return '<tr><td>' + escapeText(decodeVehicleMakeModel(v.make_model)) +
      '</td><td>' + escapeText(v.vehicle_type || "Sedan") +
      '</td><td>' + escapeText(v.color || "Black") +
      '</td><td>' + escapeText(v.plate_number || "") +
      '</td><td>' + escapeText(ownership) +
      '</td><td>' + escapeText(v.owner_name || "—") +
      '</td><td>' + escapeText(expiry) +
      '</td><td>' + escapeText(driver?.full_name || (v.driver_id || "Unassigned")) +
      '</td><td>' + escapeText((v.status || "active").toUpperCase()) +
      '</td><td><button type="button" onclick="editVehicle(\'' + escapeText(v.id) + '\')">EDIT</button>' +
      '<button type="button" class="secondary" onclick="removeVehicle(\'' + escapeText(v.id) + '\')">REMOVE</button></td></tr>';
  }).join("");
  if (message && !driverResult.error) message.textContent = vehicles.length + " vehicle(s) loaded.";
  filterVehicleDirectory();
  await loadFleetCompliance();
  if (typeof loadFleetPerformance === "function") await loadFleetPerformance();
}
function filterVehicleDirectory() {
  const query = (document.getElementById("vehicleDirectorySearch")?.value || "").trim().toLowerCase();
  const rows = document.getElementById("vehicleRows");
  const message = document.getElementById("vehicleMessage");
  if (!rows) return;
  const allRows = [...rows.querySelectorAll("tr")];
  let visible = 0;
  allRows.forEach(row => {
    const match = !query || row.textContent.toLowerCase().includes(query);
    row.style.display = match ? "" : "none";
    if (match && row.querySelector("button")) visible++;
  });
  if (query && message) message.textContent = "Showing " + visible + " matching vehicle(s). Clear search to view the full fleet.";
}
async function editVehicle(vehicleId) {
  const { data, error } = await db.from("vehicles")
    .select("id, driver_id, make_model, plate_number, vehicle_type, color, status, ownership_type, owner_name, registration_expiry, insurance_expiry, insurance_provider, fuel_card_reference, salik_tag_reference").eq("id", vehicleId).single();
  if (error || !data) { alert("Could not open vehicle: " + (error?.message || "Not found")); return; }
  document.getElementById("vehicleRecordId").value = data.id;
  document.getElementById("vehicleMakeModel").value = decodeVehicleMakeModel(data.make_model);
  document.getElementById("vehiclePlate").value = data.plate_number || "";
  document.getElementById("vehicleSalikTag").value = data.salik_tag_reference || "";
  document.getElementById("vehicleFuelCard").value = data.fuel_card_reference || "";
  document.getElementById("vehicleType").value = data.vehicle_type || "Sedan";
  document.getElementById("vehicleColor").value = data.color || "Black";
  document.getElementById("vehicleStatus").value = data.status || "active";
  document.getElementById("vehicleOwnership").value = data.ownership_type || "company";
  document.getElementById("vehicleOwnerName").value = data.owner_name || "";
  document.getElementById("vehicleRegistrationExpiry").value = data.registration_expiry || "";
  document.getElementById("vehicleInsuranceExpiry").value = data.insurance_expiry || "";
  document.getElementById("vehicleInsuranceProvider").value = data.insurance_provider || "";
  document.getElementById("vehicleDriver").value = data.driver_id || "";
  document.getElementById("saveVehicleButton").textContent = "UPDATE VEHICLE";
  document.getElementById("vehicleManagement").scrollIntoView({behavior:"smooth"});
}
async function saveVehicle(event) {
  if (!isYesbossOffice()) { alert("Office access required."); return; }

  event.preventDefault();
  const msg = document.getElementById("vehicleMessage");
  const button = document.getElementById("saveVehicleButton");
  const recordId = document.getElementById("vehicleRecordId").value;
  const makeModel = document.getElementById("vehicleMakeModel").value.trim();
  const plate = document.getElementById("vehiclePlate").value.trim().toUpperCase().replace(/\s+/g, " ");
  const salikTagReference = document.getElementById("vehicleSalikTag").value.trim();
  const fuelCardReference = document.getElementById("vehicleFuelCard").value.trim();
  const vehicleType = document.getElementById("vehicleType").value;
  const color = document.getElementById("vehicleColor").value.trim();
  const status = document.getElementById("vehicleStatus").value;
  const ownershipType = document.getElementById("vehicleOwnership").value;
  const ownerName = document.getElementById("vehicleOwnerName").value.trim();
  const registrationExpiry = document.getElementById("vehicleRegistrationExpiry").value || null;
  const insuranceExpiry = document.getElementById("vehicleInsuranceExpiry").value || null;
  const insuranceProvider = document.getElementById("vehicleInsuranceProvider").value.trim();
  const driverId = document.getElementById("vehicleDriver").value || null;
  if (!makeModel || !plate) { msg.textContent = "Please enter Make / Model and Plate Number."; return; }
  if (driverId && !activeDrivers.some(d => d.id === driverId)) { msg.textContent = "Select an active driver from the list."; return; }
  if (!color) { msg.textContent = "Please enter vehicle color."; return; }
  button.disabled = true;
  msg.textContent = "Saving vehicle...";
  const payload = { driver_id: driverId, make_model: makeModel, plate_number: plate, vehicle_type: vehicleType, color, status, ownership_type: ownershipType, owner_name: ownerName || null, registration_expiry: registrationExpiry, insurance_expiry: insuranceExpiry, insurance_provider: insuranceProvider || null, fuel_card_reference: fuelCardReference || null, salik_tag_reference: salikTagReference || null };
  try {
    if (recordId) {
      const { data: currentVehicle, error: currentVehicleError } = await db.from("vehicles")
        .select("id, driver_id, status").eq("id", recordId).maybeSingle();
      if (currentVehicleError || !currentVehicle) {
        msg.textContent = "Could not verify the existing vehicle before saving: " + (currentVehicleError?.message || "Vehicle not found.");
        return;
      }
      const assignmentChanging = (currentVehicle.driver_id || null) !== driverId;
      const vehicleDeactivating = currentVehicle.status === "active" && status !== "active";
      if (assignmentChanging || vehicleDeactivating) {
        const activeBookings = await db.from("bookings").select("id", { count: "exact", head: true })
          .eq("assigned_vehicle_id", recordId).not("status", "in", '("completed","cancelled","rejected")');
        if (activeBookings.error) {
          msg.textContent = "Safety check failed; vehicle assignment was not changed: " + activeBookings.error.message;
          return;
        }
        if ((activeBookings.count || 0) > 0) {
          msg.textContent = "This vehicle has " + activeBookings.count + " active booking(s). Complete or reassign those trips before changing its driver or deactivating it.";
          return;
        }
      }
    }
    let result;
    if (recordId) result = await db.from("vehicles").update(payload).eq("id", recordId).select("id").maybeSingle();
    else result = await db.from("vehicles").insert(payload).select("id").single();
    if (result.error) {
      if (result.error.code === "23505" && String(result.error.message).includes("vehicles_driver_id_unique")) {
        msg.textContent = "This driver already has a vehicle assigned. Unassign the existing vehicle before assigning another.";
      } else if (result.error.code === "23505" && (String(result.error.message).includes("vehicles_plate_number_normalized_key") || String(result.error.message).includes("vehicles_plate_number_key"))) {
        msg.textContent = "This plate number is already registered. Check the plate and remove extra spaces.";
      } else {
        msg.textContent = "Vehicle save error: " + result.error.message;
      }
      return;
    }
    if (!result.data?.id) {
      msg.textContent = "No vehicle record was changed. Refresh the fleet register and verify your office permissions.";
      return;
    }
    msg.textContent = recordId ? "Vehicle updated successfully." : "Vehicle added successfully.";
    resetVehicleForm();
    await loadVehicles();
  } finally {
    button.disabled = false;
    if (button.isConnected) button.textContent = recordId ? "UPDATE VEHICLE" : "SAVE VEHICLE";
  }
}
async function exportFleetRegister() {
  if (!isYesbossOffice()) return;
  const { data: vehicles, error } = await db.from("vehicles")
    .select("make_model,plate_number,vehicle_type,color,status,ownership_type,owner_name,registration_expiry,insurance_expiry,insurance_provider,salik_tag_reference,fuel_card_reference,driver_id")
    .order("plate_number", { ascending: true });
  if (error) { alert("Could not export fleet register: " + error.message); return; }
  const records = vehicles || [];
  const driverIds = [...new Set(records.map(v => v.driver_id).filter(Boolean))];
  let driverMap = new Map();
  if (driverIds.length) {
    const result = await db.from("profiles").select("id,full_name,driver_id").in("id", driverIds);
    if (result.error) { alert("Could not load assigned driver names: " + result.error.message); return; }
    driverMap = new Map((result.data || []).map(d => [d.id, d.full_name || d.driver_id || "Driver"]));
  }
  const columns = ["Make / Model","Plate Number","Vehicle Type","Color","Status","Ownership","Owner / Leasing Company","Registration Expiry","Insurance Expiry","Insurance Provider","Assigned Driver","Salik Tag Reference","Fuel Card Reference"];
  const values = records.map(v => [
    decodeVehicleMakeModel(v.make_model),v.plate_number,v.vehicle_type,v.color,v.status,
    v.ownership_type,v.owner_name,v.registration_expiry,v.insurance_expiry,
    v.insurance_provider,v.driver_id ? (driverMap.get(v.driver_id) || "Assigned") : "Unassigned",
    v.salik_tag_reference,v.fuel_card_reference
  ]);
  yesbossExportExcel("YESBOSS-Fleet-Register-" + new Date().toLocaleDateString("en-CA",{timeZone:"Asia/Dubai"}) + ".xlsx","Fleet Register",columns,values);
}

async function removeVehicle(vehicleId) {
  if (!isYesbossOffice()) { alert("Office access required."); return; }
  const { data: vehicle, error: vehicleError } = await db.from("vehicles")
    .select("id, driver_id, make_model, plate_number").eq("id", vehicleId).single();
  if (vehicleError || !vehicle) { alert("Could not verify vehicle: " + (vehicleError?.message || "Not found")); return; }
  // Protect trips linked to this exact vehicle; a driver's unrelated bookings must not block removal.
  const active = await db.from("bookings").select("id", {count:"exact", head:true})
    .eq("assigned_vehicle_id", vehicle.id).not("status", "in", '("completed","cancelled","rejected")');
  if (active.error) { alert("Safety check failed; vehicle was not removed: " + active.error.message); return; }
  if ((active.count || 0) > 0) {
    alert("This vehicle has " + active.count + " active booking(s). Reassign or complete those trips before removing " + (vehicle.plate_number || "this vehicle") + ".");
    return;
  }
  if (!confirm("Remove " + (vehicle.make_model || "this vehicle") + " · " + (vehicle.plate_number || "no plate") + "? This cannot be undone.")) return;
  const { data: removed, error } = await db.from("vehicles").delete().eq("id", vehicleId).select("id").maybeSingle();
  if (error) { alert("Vehicle removal failed: " + error.message); return; }
  if (!removed?.id) { alert("Vehicle was not removed. Refresh the fleet register and verify your office permissions."); return; }
  await loadVehicles();
  alert("Vehicle record removed.");
}


async function exportDailySchedule() {
  const date = document.getElementById("scheduleDate")?.value;
  if (!date) { alert("Select a date first."); return; }
  const { data, error } = await db.from("bookings")
    .select("booking_reference, guest_name, customer_name, trip_type, pickup_location, dropoff_location, pickup_time, booking_date, flight_number, assigned_driver, status")
    .eq("booking_date", date).order("pickup_time", { ascending: true });
  if (error) { alert("Could not export schedule: " + error.message); return; }
  const records = data || [];
  const driverIds = [...new Set(records.map(b => b.assigned_driver).filter(Boolean))];
  let driverMap = new Map();
  if (driverIds.length) {
    const result = await db.from("profiles").select("id, full_name, driver_id").in("id", driverIds);
    if (!result.error) driverMap = new Map((result.data || []).map(d => [d.id, d.full_name || d.driver_id || "Driver"]));
  }
  const columns = ["Reference","Guest","Trip Type","Pickup","Drop-off","Date","Time","Flight","Driver","Status"];
  const values = records.map(b => [b.booking_reference, b.guest_name || b.customer_name, b.trip_type, b.pickup_location, b.dropoff_location, b.booking_date, b.pickup_time, b.flight_number, b.assigned_driver ? (driverMap.get(b.assigned_driver) || "Assigned") : "Unassigned", b.status]);
  yesbossExportExcel("YESBOSS-Daily-Schedule-" + date + ".xlsx", "Daily Schedule", columns, values);
}

let yesbossReportBookings = [];

function buildYesbossBusinessAnalytics(bookings, start, end) {
  const isoDate = value => {
    const raw = String(value || "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return false;
    const parsed = new Date(raw + "T00:00:00Z");
    return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0,10) === raw;
  };
  if (!isoDate(start) || !isoDate(end) || start > end) {
    throw new Error("A valid ISO date range is required.");
  }
  const startMs = Date.parse(start + "T00:00:00Z");
  const endMs = Date.parse(end + "T00:00:00Z");
  const dayCount = Math.floor((endMs - startMs) / 86400000) + 1;
  if (!Number.isFinite(dayCount) || dayCount < 1 || dayCount > 3660) {
    throw new Error("Report range must not exceed ten years.");
  }
  const byDay = new Map();
  for (let offset = 0; offset < dayCount; offset++) {
    const date = new Date(startMs + offset * 86400000).toISOString().slice(0,10);
    byDay.set(date, { date, total: 0, completed: 0, cancelled: 0, assigned: 0, unassigned: 0 });
  }
  const hours = new Map();
  let total = 0, completed = 0, cancelled = 0, assigned = 0, unassigned = 0;
  (Array.isArray(bookings) ? bookings : []).forEach(booking => {
    const day = byDay.get(String(booking.booking_date || ""));
    if (!day) return;
    const status = String(booking.status || "").toLowerCase();
    day.total++; total++;
    if (status === "completed") { day.completed++; completed++; }
    if (status === "cancelled") { day.cancelled++; cancelled++; }
    if (booking.assigned_driver) { day.assigned++; assigned++; }
    else if (!["cancelled", "rejected"].includes(status)) { day.unassigned++; unassigned++; }
    const hourMatch = String(booking.pickup_time || "").match(/^(\d{1,2})(?::\d{2})?/);
    if (hourMatch) {
      const hour = Number(hourMatch[1]);
      if (hour >= 0 && hour <= 23) hours.set(hour, (hours.get(hour) || 0) + 1);
    }
  });
  const daily = [...byDay.values()];
  const peak = [...hours.entries()].sort((a,b) => b[1] - a[1] || a[0] - b[0])[0];
  return {
    total, completed, cancelled, assigned, unassigned,
    completionRate: total ? completed / total * 100 : 0,
    assignmentRate: total ? assigned / total * 100 : 0,
    averagePerDay: total / dayCount,
    peakHour: peak ? peak[0] : null,
    peakHourBookings: peak ? peak[1] : 0,
    daily
  };
}

let yesbossReportAnalytics = [];

async function loadBusinessReports() {
  if (!isYesbossOffice()) return;

  const start = document.getElementById("reportStartDate")?.value;
  const end = document.getElementById("reportEndDate")?.value;
  const message = document.getElementById("reportMessage");
  const statusRows = document.getElementById("reportStatusRows");
  const driverRows = document.getElementById("reportDriverRows");
  if (!message || !statusRows || !driverRows) return;
  if (!start || !end || start > end) {
    message.textContent = "Please choose a valid date range.";
    return;
  }
  const reportDays = (Date.parse(end + "T00:00:00Z") - Date.parse(start + "T00:00:00Z")) / 86400000 + 1;
  if (!Number.isFinite(reportDays) || reportDays > 3660) {
    message.textContent = "Please choose a reporting period of ten years or less.";
    return;
  }
  message.textContent = "Generating report...";
  statusRows.innerHTML = '<tr><td colspan="2">Loading...</td></tr>';
  driverRows.innerHTML = '<tr><td colspan="4">Loading...</td></tr>';
  const list = [];
  const reportPageSize = 1000;
  const reportMaxRows = 20000;
  let reportOffset = 0;
  let reportError = null;
  while (reportOffset < reportMaxRows) {
    const page = await db.from("bookings")
      .select("id, booking_reference, guest_name, customer_name, trip_type, booking_date, pickup_time, assigned_driver, status, accepted_at, arrived_at, guest_received_at, completed_at")
      .gte("booking_date", start).lte("booking_date", end)
      .order("booking_date", { ascending: true }).order("pickup_time", { ascending: true })
      .order("id", { ascending: true })
      .range(reportOffset, reportOffset + reportPageSize - 1);
    if (page.error) { reportError = page.error; break; }
    const records = page.data || [];
    list.push(...records);
    if (records.length < reportPageSize) break;
    reportOffset += reportPageSize;
  }
  if (reportError) {
    message.textContent = "Report error: " + reportError.message;
    statusRows.innerHTML = '<tr><td colspan="2">Could not load report.</td></tr>';
    driverRows.innerHTML = '<tr><td colspan="4">Could not load report.</td></tr>';
    return;
  }
  yesbossReportBookings = list;
  const analytics = buildYesbossBusinessAnalytics(list, start, end);
  yesbossReportAnalytics = analytics.daily;
  const visibleDays = analytics.daily.slice(-90);
  const analyticsRows = document.getElementById("reportAnalyticsRows");
  if (analyticsRows) analyticsRows.innerHTML = visibleDays.length
    ? visibleDays.map(day => '<tr><td>' + day.date + '</td><td>' + day.total +
      '</td><td>' + day.completed + '</td><td>' + day.cancelled +
      '</td><td>' + day.assigned + '</td><td>' + day.unassigned + '</td></tr>').join("")
    : '<tr><td colspan="6">No daily records.</td></tr>';
  const trend = document.getElementById("reportTrendChart");
  if (trend) {
    const peak = Math.max(1, ...visibleDays.map(day => day.total));
    trend.innerHTML = visibleDays.map(day => {
      const width = Math.round(day.total / peak * 100);
      return '<div class="yb-report-trend-row" style="display:grid;grid-template-columns:92px minmax(0,1fr) 42px;gap:9px;align-items:center;margin:7px 0">' +
        '<span class="muted">' + day.date + '</span><span style="display:block;height:10px;border-radius:8px;background:#263b50;overflow:hidden"><span style="display:block;height:10px;width:' + width + '%;background:#55a6d8;border-radius:8px"></span></span>' +
        '<strong style="text-align:right">' + day.total + '</strong></div>';
    }).join("") || '<p class="muted">No data for this period.</p>';
  }
  const trendSummary = document.getElementById("reportTrendSummary");
  if (trendSummary) trendSummary.textContent =
    "Peak pickup hour: " + (analytics.peakHour === null ? "not recorded" : String(analytics.peakHour).padStart(2,"0") + ":00–" + String(analytics.peakHour + 1).padStart(2,"0") + ":00") +
    " (" + analytics.peakHourBookings + " bookings) · " + analytics.daily.filter(day => day.total > 0).length +
    " active booking day(s) · Showing " + visibleDays.length + " of " + analytics.daily.length + " days in the daily view. Export includes all days. · " +
    (list.length >= reportMaxRows ? "Maximum 20,000 rows reached; narrow the date range for a complete report." : list.length + " records analysed.");
  document.getElementById("reportTotal").textContent = analytics.total;
  document.getElementById("reportCompletionRate").textContent = analytics.completionRate.toFixed(1) + "%";
  document.getElementById("reportAssignmentRate").textContent = analytics.assignmentRate.toFixed(1) + "%";
  document.getElementById("reportDailyAverage").textContent = analytics.averagePerDay.toFixed(1);

  const statusCounts = {};
  list.forEach(b => { const key = String(b.status || "unknown").toLowerCase(); statusCounts[key] = (statusCounts[key] || 0) + 1; });
  const completed = analytics.completed;
  const cancelled = analytics.cancelled;
  const assigned = analytics.assigned;
  const unassigned = analytics.unassigned;
  document.getElementById("reportCompleted").textContent = completed;
  document.getElementById("reportCancelled").textContent = cancelled;
  document.getElementById("reportAssigned").textContent = assigned;
  document.getElementById("reportUnassigned").textContent = unassigned;
  const statuses = Object.entries(statusCounts).sort((a,b) => b[1]-a[1]);
  statusRows.innerHTML = statuses.length ? statuses.map(([name,count]) => '<tr><td class="status">' + escapeText(name) + '</td><td>' + count + '</td></tr>').join("") : '<tr><td colspan="2">No bookings in this period.</td></tr>';
  const driverIds = [...new Set(list.map(b => b.assigned_driver).filter(Boolean))];
  let driverMap = new Map();
  if (driverIds.length) {
    const result = await db.from("profiles").select("id, full_name, driver_id").in("id", driverIds);
    if (!result.error) driverMap = new Map((result.data || []).map(d => [d.id, d.full_name || d.driver_id || "Driver"]));
  }
  const workloads = new Map();
  list.filter(b => b.assigned_driver).forEach(b => {
    const key = b.assigned_driver;
    if (!workloads.has(key)) workloads.set(key, { total: 0, completed: 0, cancelled: 0 });
    const item = workloads.get(key); item.total++;
    if (b.status === "completed") item.completed++;
    if (b.status === "cancelled") item.cancelled++;
  });
  const sortedWorkloads = [...workloads.entries()].sort((a,b) => b[1].total-a[1].total);
  driverRows.innerHTML = sortedWorkloads.length ? sortedWorkloads.map(([id,w]) => '<tr><td>' + escapeText(driverMap.get(id) || "Driver") + '</td><td>' + w.total + '</td><td>' + w.completed + '</td><td>' + w.cancelled + '</td></tr>').join("") : '<tr><td colspan="4">No assigned bookings in this period.</td></tr>';
  const performanceRows = document.getElementById("reportPerformanceRows");
  if (performanceRows) {
    const payrollBounds=yesbossBusinessPayrollBounds(start,end);
    const payrollResult = payrollBounds
      ? await db.from("driver_payroll")
          .select("driver_id, pay_period, net_payable, amount_paid")
          .gte("pay_period", payrollBounds.start).lte("pay_period", payrollBounds.end)
      : {data:[],error:{message:"Invalid payroll reporting period"}};
    const payrollByDriver = new Map();
    (payrollResult.data || []).forEach(p => {
      if (!payrollByDriver.has(p.driver_id)) payrollByDriver.set(p.driver_id, { payable: 0, paid: 0 });
      const pay = payrollByDriver.get(p.driver_id);
      pay.payable += Number(p.net_payable || 0);
      pay.paid += Number(p.amount_paid || 0);
    });
    const metrics = new Map();
    list.filter(b => b.assigned_driver).forEach(b => {
      if (!metrics.has(b.assigned_driver)) metrics.set(b.assigned_driver, {
        total: 0, completed: 0, cancelled: 0, punctual: 0, punctualMeasured: 0,
        durationMinutes: 0, durationMeasured: 0, payrollPayable: 0, payrollPaid: 0
      });
      const m = metrics.get(b.assigned_driver);
      m.total++;
      if (b.status === "completed") m.completed++;
      if (b.status === "cancelled") m.cancelled++;
      if (b.arrived_at && b.booking_date && b.pickup_time) {
        const scheduled = new Date(b.booking_date + "T" + String(b.pickup_time).slice(0,8) + "+04:00");
        const actual = new Date(b.arrived_at);
        if (!Number.isNaN(scheduled.getTime()) && !Number.isNaN(actual.getTime())) {
          m.punctualMeasured++;
          if (actual.getTime() <= scheduled.getTime() + 10 * 60 * 1000) m.punctual++;
        }
      }
      if (b.status === "completed" && b.arrived_at && b.completed_at) {
        const mins = (new Date(b.completed_at) - new Date(b.arrived_at)) / 60000;
        if (Number.isFinite(mins) && mins >= 0 && mins <= 1440) {
          m.durationMinutes += mins;
          m.durationMeasured++;
        }
      }
    });
    payrollByDriver.forEach((pay, id) => {
      if (!metrics.has(id)) metrics.set(id, {
        total: 0, completed: 0, cancelled: 0, punctual: 0, punctualMeasured: 0,
        durationMinutes: 0, durationMeasured: 0, payrollPayable: 0, payrollPaid: 0
      });
      const m = metrics.get(id);
      m.payrollPayable = pay.payable;
      m.payrollPaid = pay.paid;
    });
    const performance = [...metrics.entries()].sort((a,b) =>
      (b[1].completed - a[1].completed) || (b[1].total - a[1].total)
    );
    performanceRows.innerHTML = performance.length ? performance.map(([id,m]) =>
      '<tr><td>' + escapeText(driverMap.get(id) || "Driver") +
      '</td><td>' + m.total +
      '</td><td>' + m.completed +
      '</td><td>' + m.cancelled +
      '</td><td>' + (m.total ? Math.round(m.completed / m.total * 100) : 0) + '%' +
      '</td><td>' + (m.punctualMeasured ? Math.round(m.punctual / m.punctualMeasured * 100) + '% (' + m.punctualMeasured + ')' : '—') +
      '</td><td>' + (m.durationMeasured ? (m.durationMinutes / m.durationMeasured).toFixed(0) + ' min' : '—') +
      '</td><td>AED ' + m.payrollPayable.toFixed(2) +
      '</td><td>AED ' + m.payrollPaid.toFixed(2) +
      '</td></tr>'
    ).join("") : '<tr><td colspan="9">No driver performance or payroll data for this period.</td></tr>';
    const punctualMeasured = performance.reduce((n, entry) => n + entry[1].punctualMeasured, 0);
    const punctualTotal = performance.reduce((n, entry) => n + entry[1].punctual, 0);
    const avgMeasured = performance.reduce((n, entry) => n + entry[1].durationMeasured, 0);
    const avgMinutes = performance.reduce((n, entry) => n + entry[1].durationMinutes, 0);
    const summary = document.getElementById("reportPerformanceSummary");
    if (summary) summary.textContent =
      "Punctual arrivals (within 10 minutes of scheduled pickup): " +
      (punctualMeasured ? Math.round(punctualTotal / punctualMeasured * 100) + "% across " + punctualMeasured + " measured arrivals" : "not enough arrival timestamps") +
      " · Average trip duration (arrival to completion): " +
      (avgMeasured ? (avgMinutes / avgMeasured).toFixed(0) + " minutes across " + avgMeasured + " completed trips" : "not enough completed-trip timestamps") +
      " · Recorded payroll: AED " + performance.reduce((n, entry) => n + entry[1].payrollPayable, 0).toFixed(2) +
      " payable / AED " + performance.reduce((n, entry) => n + entry[1].payrollPaid, 0).toFixed(2) + " paid" +
      (payrollResult.error ? " (payroll could not be loaded: " + payrollResult.error.message + ")" : ".");
  }
  message.textContent = list.length + " booking(s) from " + start + " to " + end + ".";
}

function exportBusinessAnalytics() {
  const start = document.getElementById("reportStartDate")?.value;
  const end = document.getElementById("reportEndDate")?.value;
  if (!start || !end || start > end || !yesbossReportAnalytics.length) {
    alert("Generate a valid business report before exporting analytics.");
    return;
  }
  const columns = ["Date","Total Bookings","Completed","Cancelled","Assigned","Unassigned"];
  const rows = yesbossReportAnalytics.map(day => [
    day.date, day.total, day.completed, day.cancelled, day.assigned, day.unassigned
  ]);
  yesbossExportExcel("YESBOSS-Business-Analytics-" + start + "-to-" + end + ".xlsx","Daily Analytics",columns,rows);
}

function exportBusinessReports() {
  const start = document.getElementById("reportStartDate")?.value;
  const end = document.getElementById("reportEndDate")?.value;
  if (!start || !end || start > end) { alert("Choose a valid date range first."); return; }
  const columns = ["Reference","Guest","Trip Type","Date","Pickup Time","Driver ID","Status"];
  const rows = yesbossReportBookings.map(b => [b.booking_reference, b.guest_name || b.customer_name, b.trip_type, b.booking_date, b.pickup_time, b.assigned_driver, b.status]);
  yesbossExportExcel("YESBOSS-Booking-Report-" + start + "-to-" + end + ".xlsx", "Bookings", columns, rows);
}

let yesbossFinanceExpenses = [];

function resetExpenseForm() {
  const form = document.getElementById("expenseForm");
  if (form) form.reset();
  const id = document.getElementById("expenseRecordId");
  if (id) id.value = "";
  const date = document.getElementById("expenseDate");
  if (date) date.value = yesbossOfficeDubaiDate();
  const title = document.getElementById("expenseFormTitle");
  if (title) title.textContent = "Add Expense";
  const button = document.getElementById("saveExpenseButton");
  if (button) button.textContent = "SAVE EXPENSE";
  const message = document.getElementById("expenseMessage");
  if (message) message.textContent = "Record business expenses.";
}

async function loadFinanceExpenses() {
  if (!isYesbossOffice()) return;
  const rows = document.getElementById("financeExpenseRows");
  const message = document.getElementById("financeMessage");
  if (!rows || !message) return;
  const start = document.getElementById("expenseStartDate")?.value;
  const end = document.getElementById("expenseEndDate")?.value;
  if (!start || !end || start > end) {
    message.textContent = "Please choose a valid expense date range.";
    return;
  }
  message.textContent = "Loading expenses...";
  rows.innerHTML = '<tr><td colspan="7">Loading...</td></tr>';
  const [expenseResult, vehicleResult, driverResult] = await Promise.all([
    db.from("expenses").select("id, expense_date, category, amount, description, vendor, payment_method, vehicle_id, driver_id, notes, created_at")
      .gte("expense_date", start).lte("expense_date", end)
      .order("expense_date", { ascending: false }).order("created_at", { ascending: false }),
    db.from("vehicles").select("id, make_model, plate_number").order("created_at", { ascending: false }),
    db.from("profiles").select("id, full_name, driver_id").eq("role", "driver")
  ]);
  if (expenseResult.error) {
    message.textContent = "Finance error: " + expenseResult.error.message;
    rows.innerHTML = '<tr><td colspan="7">Could not load expenses. Check that the finance SQL migration has been applied.</td></tr>';
    return;
  }
  if (vehicleResult.error || driverResult.error) {
    message.textContent = "Could not load vehicle or driver labels.";
  }
  const vehicles = vehicleResult.data || [];
  const drivers = driverResult.data || [];
  const vehicleMap = new Map(vehicles.map(v => [v.id, (v.make_model || "Vehicle") + (v.plate_number ? " (" + v.plate_number + ")" : "")]));
  const driverMap = new Map(drivers.map(d => [d.id, d.full_name || d.driver_id || "Driver"]));
  const vehicleSelect = document.getElementById("expenseVehicle");
  const driverSelect = document.getElementById("expenseDriver");
  const selectedVehicle = vehicleSelect?.value || "";
  const selectedDriver = driverSelect?.value || "";
  if (vehicleSelect) vehicleSelect.innerHTML = '<option value="">Not linked to a vehicle</option>' + vehicles.map(v => '<option value="' + escapeText(v.id) + '">' + escapeText(vehicleMap.get(v.id)) + '</option>').join("");
  if (driverSelect) driverSelect.innerHTML = '<option value="">Not linked to a driver</option>' + drivers.map(d => '<option value="' + escapeText(d.id) + '">' + escapeText(driverMap.get(d.id)) + '</option>').join("");
  if (vehicleSelect && selectedVehicle) vehicleSelect.value = selectedVehicle;
  if (driverSelect && selectedDriver) driverSelect.value = selectedDriver;
  yesbossFinanceExpenses = expenseResult.data || [];
  const total = yesbossFinanceExpenses.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  document.getElementById("financeTotal").textContent = total.toFixed(2);
  document.getElementById("financeCount").textContent = yesbossFinanceExpenses.length;
  document.getElementById("financeAverage").textContent = (yesbossFinanceExpenses.length ? total / yesbossFinanceExpenses.length : 0).toFixed(2);
  rows.innerHTML = yesbossFinanceExpenses.length ? yesbossFinanceExpenses.map(item => {
    const links = [item.vehicle_id ? vehicleMap.get(item.vehicle_id) : "", item.driver_id ? driverMap.get(item.driver_id) : ""].filter(Boolean).join(" / ") || "—";
    return '<tr><td>' + escapeText(item.expense_date || "") + '</td><td>' + escapeText(item.category || "") +
      '</td><td>' + escapeText(item.description || "") + (item.vendor ? '<br><span class="muted">' + escapeText(item.vendor) + '</span>' : '') +
      '</td><td>' + escapeText(links) + '</td><td>' + Number(item.amount || 0).toFixed(2) +
      '</td><td>' + escapeText(item.payment_method || "—") +
      '</td><td><button type="button" data-expense-edit="' + escapeText(item.id) + '">EDIT</button> <button type="button" class="secondary" data-expense-delete="' + escapeText(item.id) + '">DELETE</button></td></tr>';
  }).join("") : '<tr><td colspan="7">No expenses found for this date range.</td></tr>';
  rows.querySelectorAll("[data-expense-edit]").forEach(button => button.addEventListener("click", () => editExpense(button.getAttribute("data-expense-edit"))));
  rows.querySelectorAll("[data-expense-delete]").forEach(button => button.addEventListener("click", () => deleteExpense(button.getAttribute("data-expense-delete"))));
  message.textContent = yesbossFinanceExpenses.length + " expense record(s) from " + start + " to " + end + ".";
}

async function saveExpense(event) {
  event.preventDefault();
  if (!isYesbossOffice()) { alert("Office access required."); return; }
  const button = document.getElementById("saveExpenseButton");
  const message = document.getElementById("expenseMessage");
  const recordId = document.getElementById("expenseRecordId").value;
  const amount = Number(document.getElementById("expenseAmount").value);
  const description = document.getElementById("expenseDescription").value.trim();
  if (!Number.isFinite(amount) || amount <= 0 || !description) {
    message.textContent = "Enter a valid amount and description.";
    return;
  }
  const payload = {
    category: document.getElementById("expenseCategory").value,
    amount,
    expense_date: document.getElementById("expenseDate").value,
    description,
    vendor: document.getElementById("expenseVendor").value.trim() || null,
    payment_method: document.getElementById("expensePaymentMethod").value,
    vehicle_id: document.getElementById("expenseVehicle").value || null,
    driver_id: document.getElementById("expenseDriver").value || null,
    notes: document.getElementById("expenseNotes").value.trim() || null
  };
  if (!payload.expense_date) { message.textContent = "Choose the expense date."; return; }
  button.disabled = true;
  message.textContent = "Saving expense...";
  try {
    const result = recordId
      ? await db.from("expenses").update(payload).eq("id", recordId)
      : await db.from("expenses").insert({ ...payload, created_by: currentUser.id });
    if (result.error) { message.textContent = "Save error: " + result.error.message; return; }
    resetExpenseForm();
    message.textContent = recordId ? "Expense updated." : "Expense saved.";
    await loadFinanceExpenses();
  } finally {
    button.disabled = false;
  }
}

async function editExpense(expenseId) {
  if (!isYesbossOffice()) return;
  const { data, error } = await db.from("expenses").select("*").eq("id", expenseId).single();
  if (error || !data) { alert("Could not open expense: " + (error?.message || "Not found")); return; }
  document.getElementById("expenseRecordId").value = data.id;
  document.getElementById("expenseCategory").value = data.category;
  document.getElementById("expenseAmount").value = data.amount;
  document.getElementById("expenseDate").value = data.expense_date;
  document.getElementById("expenseDescription").value = data.description || "";
  document.getElementById("expenseVendor").value = data.vendor || "";
  document.getElementById("expensePaymentMethod").value = data.payment_method || "Cash";
  document.getElementById("expenseVehicle").value = data.vehicle_id || "";
  document.getElementById("expenseDriver").value = data.driver_id || "";
  document.getElementById("expenseNotes").value = data.notes || "";
  document.getElementById("expenseFormTitle").textContent = "Edit Expense";
  document.getElementById("saveExpenseButton").textContent = "UPDATE EXPENSE";
  document.getElementById("expenseMessage").textContent = "Editing expense record.";
  document.getElementById("expenseForm").scrollIntoView({ behavior: "smooth", block: "start" });
}

async function deleteExpense(expenseId) {
  if (!isYesbossOffice()) { alert("Office access required."); return; }
  if (!confirm("Delete this expense record? This cannot be undone.")) return;
  const { error } = await db.from("expenses").delete().eq("id", expenseId);
  if (error) { alert("Could not delete expense: " + error.message); return; }
  await loadFinanceExpenses();
}

function exportFinanceExpenses() {
  if (!isYesbossOffice()) return;
  const start = document.getElementById("expenseStartDate")?.value;
  const end = document.getElementById("expenseEndDate")?.value;
  if (!start || !end || start > end) { alert("Choose a valid expense date range first."); return; }
  const columns = ["Date","Category","Amount AED","Description","Vendor","Payment Method","Vehicle ID","Driver ID","Notes"];
  const data = yesbossFinanceExpenses.map(item => [item.expense_date,item.category,item.amount,item.description,item.vendor,item.payment_method,item.vehicle_id,item.driver_id,item.notes]);
  yesbossExportExcel("YESBOSS-Expenses-" + start + "-to-" + end + ".xlsx", "Expenses", columns, data);
}

/* YESBOSS daily dispatch schedule */
function yesbossDispatchTimeConflict(candidateBookings, driverId, vehicleId, currentBookingId, minimumGapMinutes = 60) {
  const toMinutes = booking => {
    const match = String(booking?.pickup_time || "").trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
    if (!match) return NaN;
    const hours = Number(match[1]), minutes = Number(match[2]);
    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return NaN;
    if (booking?.booking_date) {
      const stamp = Date.parse(String(booking.booking_date).slice(0,10) + "T" + String(booking.pickup_time).slice(0,8) + "Z");
      return Number.isFinite(stamp) ? stamp / 60000 : NaN;
    }
    return hours * 60 + minutes;
  };
  const target = (candidateBookings || []).find(b => b.id === currentBookingId);
  const targetTime = toMinutes(target);
  if (!Number.isFinite(targetTime)) return true;
  const gap = Math.max(0, Number(minimumGapMinutes) || 0);
  return (candidateBookings || []).some(b => {
    if (!b || b.id === currentBookingId || ["completed", "cancelled"].includes(String(b.status || "").toLowerCase())) return false;
    if (b.assigned_driver !== driverId && b.assigned_vehicle_id !== vehicleId) return false;
    const otherTime = toMinutes(b);
    return Number.isFinite(otherTime) && Math.abs(otherTime - targetTime) < gap;
  });
}
function yesbossVehicleCompliance(vehicle, today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dubai" })) {
  const todayMs = Date.parse(String(today).slice(0,10) + "T00:00:00Z");
  const checks = [
    ["Registration", vehicle?.registration_expiry],
    ["Insurance", vehicle?.insurance_expiry]
  ];
  const expired = [];
  const missing = [];
  for (const [label, value] of checks) {
    if (!value) { missing.push(label); continue; }
    const expiry = Date.parse(String(value).slice(0,10) + "T00:00:00Z");
    if (!Number.isFinite(expiry) || !Number.isFinite(todayMs)) {
      missing.push(label + " date invalid");
    } else if (expiry < todayMs) {
      expired.push(label);
    }
  }
  return { eligible: expired.length === 0 && missing.length === 0, expired, missing };
}

async function suggestAndAssignDriver(bookingId) {
  if (!isYesbossOffice() || !currentUser) { alert("Office access required."); return; }
  const message = document.getElementById("scheduleMessage");
  if (message) message.textContent = "Checking shifts, attendance, approved leave, vehicle match and workload...";
  const bookingResult = await db.from("bookings")
    .select("id,booking_reference,booking_date,pickup_time,required_vehicle_type,status,assigned_driver")
    .eq("id",bookingId).single();
  if (bookingResult.error || !bookingResult.data) {
    if (message) message.textContent = "Could not load booking: " + (bookingResult.error?.message || "Not found");
    return;
  }
  const booking = bookingResult.data;
  if (booking.assigned_driver || ["completed","cancelled"].includes(String(booking.status||"").toLowerCase())) {
    if (message) message.textContent = "This booking is already assigned or closed. Refresh the dispatch board.";
    return;
  }
  if (!booking.booking_date || !booking.pickup_time) {
    if (message) message.textContent = "Booking date and pickup time are required for shift-based dispatch.";
    return;
  }
  // Dubai local pickup time (UAE is UTC+04:00 year-round).
  const pickupAt = new Date(booking.booking_date + "T" + String(booking.pickup_time).slice(0,8) + "+04:00");
  if (isNaN(pickupAt.getTime())) {
    if (message) message.textContent = "Pickup date/time is invalid. No assignment was made.";
    return;
  }
  const targetDay = new Date(booking.booking_date + "T12:00:00+04:00");
  const weekStart = new Date(targetDay);
  const weekday = (weekStart.getUTCDay() + 6) % 7;
  weekStart.setUTCDate(weekStart.getUTCDate() - weekday);
  const weekEnd = new Date(weekStart);
  weekEnd.setUTCDate(weekEnd.getUTCDate() + 6);
  const dateOnly = d => d.toISOString().slice(0,10);
  const previousDay = new Date(targetDay); previousDay.setUTCDate(previousDay.getUTCDate()-1);
  const nextDay = new Date(targetDay); nextDay.setUTCDate(nextDay.getUTCDate()+1);
  const [driversResult,vehiclesResult,dayResult,attendanceResult,leaveResult,weekResult] = await Promise.all([
    db.from("profiles").select("id,full_name,driver_id,vehicle_id").eq("role","driver").eq("is_active",true).order("full_name"),
    db.from("vehicles").select("id,driver_id,make_model,plate_number,vehicle_type,status,registration_expiry,insurance_expiry").eq("status","active").eq("vehicle_type",booking.required_vehicle_type),
    db.from("bookings").select("id,assigned_driver,assigned_vehicle_id,booking_date,pickup_time,status").gte("booking_date",dateOnly(previousDay)).lte("booking_date",dateOnly(nextDay)).not("status","in",'("completed","cancelled")'),
    db.from("driver_attendance").select("driver_id,attendance_status").eq("work_date",booking.booking_date),
    db.from("driver_leave_requests").select("driver_id").eq("status","approved").lte("start_date",booking.booking_date).gte("end_date",booking.booking_date),
    db.from("bookings").select("id,assigned_driver,status").gte("booking_date",dateOnly(weekStart)).lte("booking_date",dateOnly(weekEnd)).not("status","in",'("completed","cancelled")')
  ]);
  const failed=[driversResult,vehiclesResult,dayResult,attendanceResult,leaveResult,weekResult].find(x=>x.error);
  if (failed) {
    if (message) message.textContent = "Dispatch check failed; no assignment was made: " + failed.error.message;
    return;
  }
  const drivers=driversResult.data||[], vehicles=vehiclesResult.data||[], dayBookings=dayResult.data||[], weekBookings=weekResult.data||[];
  const attendanceMap=new Map((attendanceResult.data||[]).map(x=>[x.driver_id,x.attendance_status]));
  const onLeave=new Set((leaveResult.data||[]).map(x=>x.driver_id));
  const eligibleDrivers=drivers.filter(d=>!onLeave.has(d.id) && !["absent","off","leave"].includes(String(attendanceMap.get(d.id)||"").toLowerCase()));
  const eligibleIds=eligibleDrivers.map(d=>d.id);
  if(!eligibleIds.length) {
    if(message) message.textContent="No active driver is available: all are on approved leave, absent/off, or no active drivers exist.";
    return;
  }
  const shiftResult=await db.from("driver_shifts")
    .select("driver_id,shift_start,shift_end,status")
    .in("driver_id",eligibleIds)
    .in("status",["scheduled","confirmed"])
    .lte("shift_start",pickupAt.toISOString())
    .gte("shift_end",pickupAt.toISOString());
  if(shiftResult.error) {
    if(message) message.textContent="Could not verify driver shifts; no assignment was made: "+shiftResult.error.message;
    return;
  }
  const onShift=new Set((shiftResult.data||[]).map(s=>s.driver_id));
  const complianceBlocked = [];
  const candidates=eligibleDrivers.filter(d=>onShift.has(d.id)).map(driver=>{
    const vehicle=vehicles.find(v=>v.driver_id===driver.id || (driver.vehicle_id && v.id===driver.vehicle_id));
    if(!vehicle) return null;
    const compliance = yesbossVehicleCompliance(vehicle, booking.booking_date);
    if (!compliance.eligible) {
      complianceBlocked.push({ plate: vehicle.plate_number, reasons: [
        ...compliance.expired.map(label => label + " expired"),
        ...compliance.missing.map(label => label + " expiry not recorded")
      ] });
      return null;
    }
    // Conservative 60-minute minimum separation; trip duration/route time is not stored in this schema.
    const timeConflict = yesbossDispatchTimeConflict(dayBookings, driver.id, vehicle.id, booking.id, 60);
    if (timeConflict) return null;
    const dayJobs=dayBookings.filter(b=>b.booking_date===booking.booking_date && b.assigned_driver===driver.id).length;
    const weekJobs=weekBookings.filter(b=>b.assigned_driver===driver.id).length;
    // Fairness score: daily workload weighs more, weekly workload breaks ties.
    // A vehicle already linked to this driver receives a small continuity preference.
    const linkedVehicle=driver.vehicle_id===vehicle.id;
    const score=(dayJobs*4)+(weekJobs*1)-(linkedVehicle?2:0);
    return {driver,vehicle,jobs:dayJobs,dayJobs,weekJobs,score,linkedVehicle};
  }).filter(Boolean).sort((a,b)=>a.score-b.score || a.weekJobs-b.weekJobs || String(a.driver.full_name||"").localeCompare(String(b.driver.full_name||"")));
  if(!candidates.length) {
    if(message) {
      if (complianceBlocked.length) {
        const examples = complianceBlocked.slice(0,3).map(x => (x.plate || "Vehicle") + ": " + x.reasons.join(" + ")).join("; ");
        message.textContent = "Automatic dispatch blocked: vehicle documents are incomplete or expired. " + examples + ". Update the registration/insurance expiry dates or choose a compliant vehicle. No assignment was made.";
      } else {
        message.textContent="No driver passed all checks. A driver must have an active matching vehicle, valid non-expired registration and insurance, a scheduled/confirmed shift covering pickup time, no approved leave, no Absent/Off/Leave attendance and no same-time booking conflict. Review the board or assign manually after checking.";
      }
    }
    return;
  }
  const best=candidates[0];
  // Return the row so a concurrent dispatcher cannot receive a false-success message.
  const {data:assignedRow,error:updateError}=await db.from("bookings").update({
    assigned_driver:best.driver.id,
    assigned_vehicle_id:best.vehicle.id,
    assigned_by:currentUser.id,
    status:"assigned"
  }).eq("id",booking.id).is("assigned_driver",null)
    .not("status","in",'("completed","cancelled")')
    .select("id,assigned_driver,assigned_vehicle_id")
    .maybeSingle();
  if(updateError) {
    if(message) message.textContent="Assignment was not saved: "+updateError.message;
    return;
  }
  if(!assignedRow || assignedRow.assigned_driver!==best.driver.id || assignedRow.assigned_vehicle_id!==best.vehicle.id) {
    if(message) message.textContent="Another dispatcher changed this booking first. No duplicate assignment was made; refresh the dispatch board.";
    await loadDailySchedule();
    return;
  }
  if(message) message.textContent="Smart Dispatch assigned "+(best.driver.full_name||"driver")+" · "+(best.vehicle.make_model||best.vehicle.vehicle_type)+" · "+(best.vehicle.plate_number||"")+" · Fairness score "+best.score+" · "+best.dayJobs+" trip(s) today / "+best.weekJobs+" this week. Lowest-workload eligible driver selected after shift, attendance, approved leave, vehicle match and schedule-conflict checks. Confirm route duration and turnaround manually.";
  await Promise.all([loadDailySchedule(),refreshDashboard()]);
}

async function loadDailySchedule() {
  if (!isYesbossOffice()) return;

  const dateInput = document.getElementById("scheduleDate");
  const rows = document.getElementById("dailyScheduleRows");
  const message = document.getElementById("scheduleMessage");
  if (!dateInput || !rows || !message) return;
  const selectedDate = dateInput.value;
  if (!selectedDate) {
    message.textContent = "Please select a date.";
    rows.innerHTML = '<tr><td colspan="9">Select a date to continue.</td></tr>';
    return;
  }
  message.textContent = "Loading bookings for " + selectedDate + "...";
  rows.innerHTML = '<tr><td colspan="9">Loading...</td></tr>';
  const { data: bookings, error } = await db.from("bookings")
     .select("id, booking_reference, guest_name, customer_name, trip_type, pickup_location, pickup_time, booking_date, assigned_driver, assigned_vehicle_id, required_vehicle_type, status")
    .eq("booking_date", selectedDate)
    .order("pickup_time", { ascending: true });
  if (error) {
    rows.innerHTML = '<tr><td colspan="9">' + escapeText(error.message) + '</td></tr>';
    message.textContent = "Could not load the daily schedule.";
    return;
  }
  const list = bookings || [];
  if (!list.length) {
    dailyScheduleBookings = [];
    dailyScheduleFilter = "all";
    renderYesbossDispatchHealth(dailyScheduleBookings);
    renderDailyScheduleRows();
    message.textContent = "No bookings scheduled for " + selectedDate + ".";
    return;
  }
  const driverIds = [...new Set(list.map(b => b.assigned_driver).filter(Boolean))];
  const vehicleIds = [...new Set(list.map(b => b.assigned_vehicle_id).filter(Boolean))];
  let driverMap = new Map();
  let vehicleMap = new Map();
  if (driverIds.length) {
    const { data: drivers, error: driverError } = await db.from("profiles")
      .select("id, full_name, driver_id").in("id", driverIds);
    if (!driverError) driverMap = new Map((drivers || []).map(d => [d.id, d.full_name || d.driver_id || "Driver"]));
  }
  if (vehicleIds.length) {
    const { data: vehicles, error: vehicleError } = await db.from("vehicles")
      .select("id, make_model, plate_number, vehicle_type").in("id", vehicleIds);
    if (!vehicleError) vehicleMap = new Map((vehicles || []).map(v => [v.id, (v.make_model || v.vehicle_type) + " · " + (v.plate_number || "")]));
  }
  dailyScheduleBookings = list.map(b => ({
    ...b,
    _dispatchDriverName: driverMap.get(b.assigned_driver) || "Assigned",
    _dispatchVehicleLabel: vehicleMap.get(b.assigned_vehicle_id) || b.required_vehicle_type || "Vehicle assigned"
  }));
  renderYesbossDispatchHealth(dailyScheduleBookings);
  dailyScheduleFilter = "all";
  renderDailyScheduleRows();
  const health = getYesbossDispatchHealth(dailyScheduleBookings);
  message.textContent = list.length + " booking(s) · " + health.assigned + " active assigned · " + health.unassigned + " awaiting dispatch. Late pickup alerts use Dubai time (UTC+4).";
}

/* YESBOSS live booking notifications */
let yesbossBookingChannel = null;
let yesbossWhatsAppChannel = null;
let yesbossLiveLocationChannel = null;
let yesbossLiveLocationRefreshTimer = null;
let yesbossLiveLocationPollTimer = null;

// Coalesce bursts of database change events into one dashboard refresh per role.
const yesbossRealtimeRefreshTimers = new Map();
function scheduleYesbossRealtimeRefresh(key, refresh, delay = 300) {
  const previous = yesbossRealtimeRefreshTimers.get(key);
  if (previous) window.clearTimeout(previous);
  const timer = window.setTimeout(() => {
    yesbossRealtimeRefreshTimers.delete(key);
    Promise.resolve().then(refresh).catch(error => {
      console.warn("YESBOSS realtime refresh failed (" + key + "):", error);
    });
  }, delay);
  yesbossRealtimeRefreshTimers.set(key, timer);
}
function showYesbossToast(title, detail) {
  let host = document.getElementById("yesbossNotificationHost");
  if (!host) {
    host = document.createElement("div");
    host.id = "yesbossNotificationHost";
    document.body.appendChild(host);
  }
  const toast = document.createElement("div");
  toast.className = "yesboss-toast";
  const heading = document.createElement("strong");
  heading.textContent = title;
  const body = document.createElement("span");
  body.textContent = detail;
  toast.append(heading, body);
  host.appendChild(toast);
  window.setTimeout(() => toast.remove(), 7000);
}
function setupBookingNotifications() {
  if (!currentUser || !db.channel) return;
  if (yesbossBookingChannel) {
    db.removeChannel(yesbossBookingChannel);
    yesbossBookingChannel = null;
  }
  const role = String(currentProfile?.role || "").toLowerCase();
  yesbossBookingChannel = db.channel("yesboss-bookings-" + currentUser.id)
    .on("postgres_changes", { event: "*", schema: "public", table: "bookings" }, payload => {
      const booking = payload.new || payload.old || {};
      const ref = booking.booking_reference || "Booking";
      if (role === "driver") {
        if (payload.eventType === "INSERT" && booking.assigned_driver === currentUser.id) {
          playYesbossNotificationSound();
          showYesbossToast("New booking assigned", ref + " has been assigned to you.");
          scheduleYesbossRealtimeRefresh("driver-bookings", loadDriverBookings);
        } else if (payload.eventType === "UPDATE" &&
          (payload.new?.assigned_driver === currentUser.id || payload.old?.assigned_driver === currentUser.id)) {
          if (payload.old?.assigned_driver !== payload.new?.assigned_driver &&
              payload.new?.assigned_driver === currentUser.id) {
            playYesbossNotificationSound();
          showYesbossToast("Booking assigned", ref + " is now assigned to you.");
          } else if (payload.old?.status !== payload.new?.status) {
            playYesbossNotificationSound();
          showYesbossToast("Booking update", ref + " status: " + (payload.new?.status || "updated"));
          }
          scheduleYesbossRealtimeRefresh("driver-bookings", loadDriverBookings);
        }
      } else if (["admin", "manager", "staff"].includes(role)) {
        if (payload.eventType === "INSERT") {
          playYesbossNotificationSound();
          showYesbossToast("New booking received", ref + " has entered the dispatch queue.");
          scheduleYesbossRealtimeRefresh("office-dashboard", refreshDashboard);
        } else if (payload.eventType === "UPDATE") {
          const assignedChanged = payload.old?.assigned_driver !== payload.new?.assigned_driver;
          const statusChanged = payload.old?.status !== payload.new?.status;
          if (assignedChanged && payload.new?.assigned_driver) {
            playYesbossNotificationSound();
          showYesbossToast("Booking assigned", ref + " has been assigned to a driver.");
          } else if (statusChanged) {
            playYesbossNotificationSound();
          showYesbossToast("Booking status updated", ref + " · " + (payload.new?.status || "updated"));
          }
          if (assignedChanged || statusChanged) refreshDashboard();
        }
      }
    })
    .subscribe(status => {
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        console.warn("YESBOSS live notifications unavailable:", status);
      }
    });
}

/* YESBOSS Driver Management */
function isYesbossOffice() {
  return ["admin", "manager", "staff"].includes(String(currentProfile?.role || "").toLowerCase()) &&
    currentProfile?.is_active === true;
}

function isYesbossAdmin() {
  return String(currentProfile?.role || "").toLowerCase() === "admin" &&
    currentProfile?.is_active === true;
}


async function createDriverAccount(event) {
  event.preventDefault();
  if (!currentUser || !["admin","manager"].includes(String(currentProfile?.role || "").toLowerCase())) {
    alert("Office account required.");
    return;
  }
  const button = document.getElementById("addDriverAccountButton");
  const message = document.getElementById("addDriverAccountMessage");
  const payload = {
    full_name: document.getElementById("newDriverName").value.trim(),
    email: document.getElementById("newDriverEmail").value.trim(),
    mobile: document.getElementById("newDriverMobile").value.trim(),
    driver_id: document.getElementById("newDriverCode").value.trim()
  };
  if (!payload.full_name || !payload.email) {
    message.textContent = "Driver name and email are required.";
    return;
  }
  button.disabled = true;
  button.textContent = "SENDING INVITATION...";
  message.textContent = "Creating driver account and sending email invitation...";
  try {
    const { data, error } = await db.functions.invoke("yesboss-create-driver", { body: payload });
    if (error) throw error;
    if (!data?.success) throw new Error(data?.error || "Driver account could not be created.");
    message.textContent = "Invitation sent. Driver ID: " + data.driver_id + ". The driver must accept the email, set a password, then request phone approval.";
    document.getElementById("addDriverAccountForm").reset();
    await loadActiveDrivers();
    if (typeof loadDriverManagement === "function" && isYesbossAdmin()) await loadDriverManagement();
  } catch (error) {
    message.textContent = "Could not create driver: " + (error.message || String(error));
  } finally {
    button.disabled = false;
    button.textContent = "CREATE DRIVER & SEND INVITE";
  }
}

function summarizeDriverDocumentCompliance(info = {}, todayDubai = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dubai" })) {
  const fields = [
    info.passport_expiry,
    info.emirates_id_expiry,
    info.driving_license_expiry,
    info.visa_expiry
  ];
  const statuses = fields.map(date => driverDocumentExpiryStatus(date, todayDubai));
  const expired = statuses.filter(status => status.startsWith("Expired")).length;
  const dueSoon = statuses.filter(status => status === "Expires today" || status.startsWith("Expires in ")).length;
  const missing = statuses.filter(status => status === "Not recorded").length;
  const invalid = statuses.filter(status => status === "Invalid date" || status === "Date unavailable").length;
  const valid = statuses.filter(status => status.startsWith("Valid")).length;
  let label = "VALID";
  if (expired) label = "EXPIRED: " + expired;
  else if (dueSoon) label = "DUE SOON: " + dueSoon;
  else if (invalid) label = "INVALID DATE: " + invalid;
  else if (missing === fields.length) label = "NOT RECORDED";
  else if (missing) label = "INCOMPLETE: " + missing + " missing";
  else if (valid !== fields.length) label = "REVIEW REQUIRED";
  return { label, expired, dueSoon, missing, invalid, valid, total: fields.length };
}

async function loadDriverManagement() {
  if (!isYesbossAdmin()) return;
  const rows = document.getElementById("driverManagementRows");
  const message = document.getElementById("driverManagementMessage");
  if (!rows || !message) return;
  message.textContent = "Loading drivers...";
  const { data: drivers, error } = await db.from("profiles")
    .select("id, full_name, driver_id, is_active")
    .eq("role", "driver")
    .order("full_name", { ascending: true });
  if (error) {
    rows.innerHTML = '<tr><td colspan="5">' + escapeText(error.message) + '</td></tr>';
    message.textContent = "Could not load drivers.";
    return;
  }
  const list = drivers || [];
  window.yesbossDriverDirectory = list;
  const privateResult = list.length ? await db.from("driver_private_profiles")
    .select("driver_user_id,passport_expiry,emirates_id_expiry,driving_license_expiry,visa_expiry")
    .in("driver_user_id", list.map(driver => driver.id)) : { data: [], error: null };
  if (privateResult.error) {
    rows.innerHTML = '<tr><td colspan="5">Driver list loaded, but document compliance could not be checked: ' + escapeText(privateResult.error.message) + '</td></tr>';
    message.textContent = "Driver accounts loaded; document compliance unavailable.";
    return;
  }
  const privateByDriver = new Map((privateResult.data || []).map(item => [item.driver_user_id, item]));
  if (!list.length) {
    rows.innerHTML = '<tr><td colspan="5">No driver accounts found.</td></tr>';
  } else {
    rows.innerHTML = list.map(driver => {
      const active = driver.is_active === true;
      const info = privateByDriver.get(driver.id) || {};
      const compliance = summarizeDriverDocumentCompliance(info).label;
      return '<tr><td><button type="button" class="secondary" onclick="showDriverProfile(\'' + escapeText(driver.id) + '\')">' + escapeText(driver.full_name || "Driver") + '</button>' +
        '</td><td>' + escapeText(driver.driver_id || "—") +
        '</td><td class="status">' + (active ? "ACTIVE" : "INACTIVE") +
        '</td><td>' + escapeText(compliance) + '</td><td><button type="button" class="' + (active ? "secondary" : "") +
        '" data-driver-status-id="' + escapeText(driver.id) +
        '" data-next-status="' + (!active) + '">' +
        (active ? "DEACTIVATE" : "ACTIVATE") + '</button></td></tr>';
    }).join("");
  }
  rows.querySelectorAll("[data-driver-status-id]").forEach(button => {
    button.addEventListener("click", () => {
      setDriverActiveStatus(
        button.getAttribute("data-driver-status-id"),
        button.getAttribute("data-next-status") === "true"
      );
    });
  });
  message.textContent = list.length + " driver account(s) found.";
}
async function setDriverActiveStatus(driverUserId, activate) {
  if (!isYesbossAdmin()) { alert("Admin access required."); return; }
  const nextLabel = activate ? "activate" : "deactivate";
  if (!confirm("Are you sure you want to " + nextLabel + " this driver account?")) return;
  const { error } = await db.rpc("yesboss_set_driver_active_status", {
    p_driver_user_id: driverUserId,
    p_is_active: activate
  });
  if (error) {
    alert("Could not update driver status: " + error.message);
    return;
  }
  await Promise.all([loadDriverManagement(), loadActiveDrivers()]);
  alert("Driver account " + (activate ? "activated" : "deactivated") + ".");
}

/* YESBOSS Driver Device Approval */
function getOrCreateDriverDeviceId() {
  const key = "yesboss_driver_device_id";
  let deviceId = localStorage.getItem(key);
  if (!deviceId) {
    deviceId = (window.crypto && typeof window.crypto.randomUUID === "function")
      ? window.crypto.randomUUID()
      : "yb-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
    localStorage.setItem(key, deviceId);
  }
  return deviceId;
}

function showDriverDevicePending(status) {
  const title = status === "blocked" ? "This driver account is already approved on another phone." :
    status === "revoked" ? "This phone's access was revoked." :
    "Your phone registration is waiting for office approval.";
  document.body.innerHTML = `
    ${appHeader()}
    <div class="container">
      <div class="card">
        <h2>Device Approval Required</h2>
        <p>${escapeText(title)}</p>
        <p class="muted">Please contact the YESBOSS office. You can use the driver dashboard after the administrator approves this phone.</p>
        <button class="full" onclick="logoutUser()">LOGOUT</button>
      </div>
    </div>
  `;
}

async function loadDriverDeviceRequests() {
  if (!isYesbossAdmin()) return;
  const rows = document.getElementById("driverDeviceRows");
  const message = document.getElementById("deviceRequestMessage");
  if (!rows || !message) return;

  message.textContent = "Loading driver device records...";
  const { data: requests, error } = await db
    .from("driver_device_access")
    .select("user_id, device_id, status, requested_at")
    .in("status", ["pending", "approved"])
    .order("requested_at", { ascending: true });

  if (error) {
    rows.innerHTML = '<tr><td colspan="5">' + escapeText(error.message) + '</td></tr>';
    message.textContent = "Could not load device records.";
    return;
  }

  if (!requests || requests.length === 0) {
    rows.innerHTML = '<tr><td colspan="5">No device records.</td></tr>';
    message.textContent = "No device records to display.";
    return;
  }

  const ids = requests.map(item => item.user_id);
  const { data: profiles, error: profileError } = await db
    .from("profiles")
    .select("id, full_name, driver_id")
    .in("id", ids);

  if (profileError) {
    rows.innerHTML = '<tr><td colspan="5">' + escapeText(profileError.message) + '</td></tr>';
    message.textContent = "Could not load driver names.";
    return;
  }

  const profileMap = new Map((profiles || []).map(profile => [profile.id, profile]));
  rows.innerHTML = requests.map(request => {
    const driver = profileMap.get(request.user_id);
    const name = driver?.full_name || "Driver";
    const code = driver?.driver_id ? " (" + driver.driver_id + ")" : "";
    const action = request.status === "pending"
      ? '<button type="button" data-device-action="approve" data-user-id="' + escapeText(request.user_id) + '">APPROVE</button>'
      : '<button type="button" class="secondary" data-device-action="revoke" data-user-id="' + escapeText(request.user_id) + '">REVOKE ACCESS</button>';
    return '<tr><td>' + escapeText(name + code) +
      '</td><td style="overflow-wrap:anywhere">' + escapeText(request.device_id) +
      '</td><td>' + escapeText(request.requested_at ? new Date(request.requested_at).toLocaleString() : "—") +
      '</td><td>' + escapeText(request.status.toUpperCase()) +
      '</td><td>' + action + '</td></tr>';
  }).join("");

  rows.querySelectorAll("[data-device-action]").forEach(button => {
    button.addEventListener("click", () => {
      const userId = button.getAttribute("data-user-id");
      if (button.getAttribute("data-device-action") === "approve") approveDriverDevice(userId);
      else revokeDriverDevice(userId);
    });
  });
  message.textContent = requests.length + " driver device record(s).";
}

async function approveDriverDevice(userId) {
  if (!isYesbossAdmin()) { alert("Admin access required."); return; }
  if (!confirm("Approve this phone for the selected driver account?")) return;
  const { error } = await db.rpc("yesboss_approve_driver_device", {
    p_driver_user_id: userId
  });
  if (error) {
    alert("Approval failed: " + error.message);
    return;
  }
  alert("Driver phone approved. The driver can now log in.");
  await loadDriverDeviceRequests();
}

async function revokeDriverDevice(userId) {
  if (!isYesbossAdmin()) { alert("Admin access required."); return; }
  if (!confirm("Revoke this driver's current phone access? The driver will need a new approval.")) return;
  const { error } = await db.rpc("yesboss_revoke_driver_device", {
    p_driver_user_id: userId
  });
  if (error) {
    alert("Revoke failed: " + error.message);
    return;
  }
  alert("Device access revoked.");
  await loadDriverDeviceRequests();
}


let yesbossPeopleDriverMap = new Map();
function peopleDateLocal(v){const d=new Date(v);return isNaN(d)? "—":d.toLocaleString();}
async function loadPeopleOperations(){
 if(!isYesbossOffice())return;
 const msg=document.getElementById("shiftMessage");if(msg)msg.textContent="Loading HR records...";
 const {data:drivers,error}=await db.from("profiles").select("id,full_name,driver_id").eq("role","driver").eq("is_active",true).order("full_name");
 if(error){if(msg)msg.textContent=error.message;return;}
 yesbossPeopleDriverMap=new Map((drivers||[]).map(d=>[d.id,d]));
 ["shiftDriver","attendanceDriver"].forEach(id=>{const s=document.getElementById(id);if(!s)return;const old=s.value;s.innerHTML='<option value="">Select driver</option>'+(drivers||[]).map(d=>'<option value="'+escapeText(d.id)+'">'+escapeText(d.full_name||d.driver_id||"Driver")+'</option>').join("");if(old&&yesbossPeopleDriverMap.has(old))s.value=old;});
 const dt=document.getElementById("attendanceDate");if(dt&&!dt.value)dt.value=yesbossOfficeDubaiDate();
 await Promise.all([loadDriverShifts(),loadAttendanceRegister(),loadLeaveRequests()]);
 if(msg)msg.textContent=(drivers||[]).length+" active drivers loaded.";
}
function driverShiftLocalInput(value){
 const date=new Date(value);if(Number.isNaN(date.getTime()))return "";
 const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Dubai",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(date);
 const values=Object.fromEntries(parts.filter(x=>x.type!=="literal").map(x=>[x.type,x.value]));
 return values.year+"-"+values.month+"-"+values.day+"T"+values.hour+":"+values.minute;
}
function driverShiftTimestamp(value){
 const match=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(String(value||""));
 if(!match)return null;
 const [year,month,day,hour,minute]=match.slice(1).map(Number);
 const check=new Date(Date.UTC(year,month-1,day,hour,minute));
 if(check.getUTCFullYear()!==year||check.getUTCMonth()!==month-1||check.getUTCDate()!==day||check.getUTCHours()!==hour||check.getUTCMinutes()!==minute)return null;
 return new Date(Date.UTC(year,month-1,day,hour-4,minute)).toISOString();
}
function driverShiftDisplay(value){
 const date=new Date(value);if(Number.isNaN(date.getTime()))return "—";
 return new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Dubai",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(date);
}
function resetDriverShiftForm(){
 const form=document.getElementById("driverShiftForm");if(form)form.reset();
 const id=document.getElementById("shiftRecordId");if(id)id.value="";
 const button=document.getElementById("saveDriverShiftButton");if(button)button.textContent="SAVE DRIVER SHIFT";
 const exit=document.getElementById("cancelDriverShiftEdit");if(exit)exit.hidden=true;
 const msg=document.getElementById("shiftMessage");if(msg)msg.textContent="";
}
async function loadDriverShifts(){
 const el=document.getElementById("shiftRows");if(!el)return;
 const {data,error}=await db.from("driver_shifts").select("id,driver_id,shift_start,shift_end,status,notes").order("shift_start",{ascending:false}).limit(250);
 if(error){el.innerHTML='<tr><td colspan="6">'+escapeText(error.message)+'</td></tr>';return;}
 const rows=data||[];
 el.innerHTML=rows.length?rows.map(x=>{
  const id=escapeText(x.id),status=String(x.status||"scheduled").toLowerCase();
  const actions='<button class="secondary" type="button" onclick="editDriverShift(\''+id+'\')">EDIT</button>'+
   (status==="scheduled"?'<button class="secondary" type="button" onclick="setDriverShiftStatus(\''+id+'\',\'confirmed\')">CONFIRM</button>':"")+
   (status==="confirmed"?'<button class="secondary" type="button" onclick="setDriverShiftStatus(\''+id+'\',\'completed\')">COMPLETE</button>':"")+
   (status==="scheduled"||status==="confirmed"?'<button class="secondary" type="button" onclick="setDriverShiftStatus(\''+id+'\',\'cancelled\')">CANCEL</button>':"");
  return '<tr><td>'+escapeText(yesbossPeopleDriverMap.get(x.driver_id)?.full_name||"Driver")+'</td><td>'+escapeText(driverShiftDisplay(x.shift_start))+'</td><td>'+escapeText(driverShiftDisplay(x.shift_end))+'</td><td>'+escapeText(status.toUpperCase())+'</td><td>'+escapeText(x.notes||"—")+'</td><td><div class="dispatch-filter-row">'+actions+'</div></td></tr>';
 }).join(""):'<tr><td colspan="6">No shifts scheduled.</td></tr>';
 const counts=rows.reduce((acc,x)=>(acc[x.status]=(acc[x.status]||0)+1,acc),{});
 const summary=document.getElementById("shiftSummary");
 if(summary)summary.textContent=rows.length+" total · "+(counts.scheduled||0)+" scheduled · "+(counts.confirmed||0)+" confirmed · "+(counts.completed||0)+" completed · "+(counts.cancelled||0)+" cancelled";
}
async function editDriverShift(id){
 if(!isYesbossOffice())return;
 const msg=document.getElementById("shiftMessage");msg.textContent="Loading shift...";
 const {data,error}=await db.from("driver_shifts").select("id,driver_id,shift_start,shift_end,status,notes").eq("id",id).maybeSingle();
 if(error||!data){msg.textContent=error?.message||"Shift not found or access denied.";return;}
 document.getElementById("shiftRecordId").value=data.id;
 document.getElementById("shiftDriver").value=data.driver_id;
 document.getElementById("shiftStart").value=driverShiftLocalInput(data.shift_start);
 document.getElementById("shiftEnd").value=driverShiftLocalInput(data.shift_end);
 document.getElementById("shiftStatus").value=data.status;
 document.getElementById("shiftNotes").value=data.notes||"";
 document.getElementById("saveDriverShiftButton").textContent="UPDATE DRIVER SHIFT";
 document.getElementById("cancelDriverShiftEdit").hidden=false;
 msg.textContent="Editing shift. Update the fields and save.";
 document.getElementById("driverShiftForm").scrollIntoView({behavior:"smooth",block:"center"});
}
async function setDriverShiftStatus(id,status){
 if(!isYesbossOffice()||!["confirmed","completed","cancelled"].includes(status))return;
 const msg=document.getElementById("shiftMessage");
 if(status==="cancelled"&&!confirm("Cancel this driver shift?"))return;
 const {data:current,error:readError}=await db.from("driver_shifts").select("id,driver_id,shift_start,shift_end,status").eq("id",id).maybeSingle();
 if(readError||!current){msg.textContent=readError?.message||"Shift not found.";return;}
 const allowed={scheduled:["confirmed","cancelled"],confirmed:["completed","cancelled"],completed:[],cancelled:[]};
 if(!(allowed[current.status]||[]).includes(status)){msg.textContent="Invalid shift transition: "+current.status+" cannot become "+status+".";return;}
 if(status==="confirmed"||status==="completed"){
  if(status==="confirmed"){
   const {data:overlap,error:check}=await db.from("driver_shifts").select("id").eq("driver_id",current.driver_id).in("status",["scheduled","confirmed"]).neq("id",id).lt("shift_start",current.shift_end).gt("shift_end",current.shift_start).limit(1);
   if(check||overlap?.length){msg.textContent=check?.message||"Cannot confirm: this driver has an overlapping active shift.";return;}
  }
 }
 const {data:updated,error}=await db.from("driver_shifts").update({status}).eq("id",id).eq("status",current.status).select("id").maybeSingle();
 if(error||!updated){msg.textContent=error?.message||"Shift changed elsewhere. Reload the register and try again.";return;}
 msg.textContent="Shift "+status+" successfully.";await loadDriverShifts();
}
async function saveDriverShift(e){
 e.preventDefault();if(!isYesbossOffice()||!currentUser)return;
 const driver=document.getElementById("shiftDriver").value,start=document.getElementById("shiftStart").value,end=document.getElementById("shiftEnd").value,msg=document.getElementById("shiftMessage");
 const id=document.getElementById("shiftRecordId").value,status=document.getElementById("shiftStatus").value;
 const startIso=driverShiftTimestamp(start),endIso=driverShiftTimestamp(end);
 const startDate=startIso?new Date(startIso):new Date(NaN),endDate=endIso?new Date(endIso):new Date(NaN);
 if(!driver||!startIso||!endIso||Number.isNaN(startDate.getTime())||Number.isNaN(endDate.getTime())||endDate<=startDate){msg.textContent="Choose a driver and valid Dubai shift times. End must be after start.";return;}
 if(!["scheduled","confirmed","completed","cancelled"].includes(status)){msg.textContent="Choose a valid shift status.";return;}
 if(!id&&status!=="scheduled"&&status!=="confirmed"){msg.textContent="A new shift must start as scheduled or confirmed.";return;}
 if(id){
  const {data:existing,error:existingError}=await db.from("driver_shifts").select("status").eq("id",id).maybeSingle();
  if(existingError||!existing){msg.textContent=existingError?.message||"Shift not found.";return;}
  const allowed={scheduled:["scheduled","confirmed","cancelled"],confirmed:["confirmed","completed","cancelled"],completed:["completed"],cancelled:["cancelled"]};
  if(!(allowed[existing.status]||[]).includes(status)){msg.textContent="Invalid shift transition from "+existing.status+" to "+status+".";return;}
 }
 msg.textContent="Checking overlapping shifts...";
 if(status==="scheduled"||status==="confirmed"){
  let query=db.from("driver_shifts").select("id").eq("driver_id",driver).in("status",["scheduled","confirmed"]).lt("shift_start",endDate.toISOString()).gt("shift_end",startDate.toISOString());
  if(id)query=query.neq("id",id);
  const {data:overlap,error:check}=await query.limit(1);
  if(check){msg.textContent=check.message;return;}if(overlap?.length){msg.textContent="This driver already has an overlapping scheduled/confirmed shift. No changes were saved.";return;}
 }
 const payload={driver_id:driver,shift_start:startIso,shift_end:endIso,status,notes:document.getElementById("shiftNotes").value.trim()||null};
 let result;
 if(id)result=await db.from("driver_shifts").update(payload).eq("id",id).select("id").maybeSingle();
 else result=await db.from("driver_shifts").insert({...payload,created_by:currentUser.id}).select("id").single();
 if(result.error){msg.textContent=result.error.message;return;}
 if(!result.data){msg.textContent="No shift was changed. Check your office permissions.";return;}
 resetDriverShiftForm();msg.textContent=id?"Driver shift updated.":"Driver shift created.";await loadDriverShifts();
}
function driverAttendanceTimestamp(date,time,nextDay=false){
 if(!date||!time)return null;
 const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date));
 if(!match)return null;
 const [year,month,day]=match.slice(1).map(Number);
 const original=new Date(Date.UTC(year,month-1,day));
 if(original.getUTCFullYear()!==year||original.getUTCMonth()!==month-1||original.getUTCDate()!==day)return null;
 const base=new Date(Date.UTC(year,month-1,day+(nextDay?1:0)));
 const localDate=base.toISOString().slice(0,10);
 return driverShiftTimestamp(localDate+"T"+time);
}
function driverDocumentExpiryStatus(value,todayDubai=new Date().toLocaleDateString("en-CA",{timeZone:"Asia/Dubai"})){
 if(!value)return "Not recorded";
 const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value));
 if(!match)return "Invalid date";
 const [year,month,day]=match.slice(1).map(Number);
 const expiry=new Date(Date.UTC(year,month-1,day));
 if(expiry.getUTCFullYear()!==year||expiry.getUTCMonth()!==month-1||expiry.getUTCDate()!==day)return "Invalid date";
 const todayMatch=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(todayDubai));
 if(!todayMatch)return "Date unavailable";
 const [ty,tm,td]=todayMatch.slice(1).map(Number);
 const today=new Date(Date.UTC(ty,tm-1,td));
 if(today.getUTCFullYear()!==ty||today.getUTCMonth()!==tm-1||today.getUTCDate()!==td)return "Date unavailable";
 const days=Math.round((expiry.getTime()-today.getTime())/86400000);
 if(days<0)return "Expired "+Math.abs(days)+" day(s) ago";
 if(days===0)return "Expires today";
 if(days<=30)return "Expires in "+days+" day(s)";
 return "Valid · "+days+" day(s) left";
}
function driverAttendanceTimeDisplay(value){
 if(!value)return "—";
 const date=new Date(value);if(Number.isNaN(date.getTime()))return "—";
 return new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Dubai",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(date);
}
async function loadAttendanceRegister(){
 const el=document.getElementById("attendanceRows"),date=document.getElementById("attendanceDate")?.value;if(!el)return;if(!date){el.innerHTML="";return;}
 const {data,error}=await db.from("driver_attendance").select("driver_id,work_date,attendance_status,clock_in,clock_out,notes").eq("work_date",date);
 if(error){el.innerHTML='<tr><td colspan="6">'+escapeText(error.message)+'</td></tr>';return;}
 el.innerHTML=(data||[]).length?(data||[]).map(x=>'<tr><td>'+escapeText(yesbossPeopleDriverMap.get(x.driver_id)?.full_name||"Driver")+'</td><td>'+escapeText(x.work_date)+'</td><td>'+escapeText(x.attendance_status.toUpperCase())+'</td><td>'+escapeText(driverAttendanceTimeDisplay(x.clock_in))+'</td><td>'+escapeText(driverAttendanceTimeDisplay(x.clock_out))+'</td><td>'+escapeText(x.notes||"—")+'</td></tr>').join(""):'<tr><td colspan="6">No attendance records for this date.</td></tr>';
}
async function saveDriverAttendance(){
 if(!isYesbossOffice()||!currentUser)return;
 const driver=document.getElementById("attendanceDriver").value,date=document.getElementById("attendanceDate").value,msg=document.getElementById("attendanceMessage"),status=document.getElementById("attendanceStatus").value;
 if(!driver||!date){msg.textContent="Select driver and date.";return;}
 const ci=document.getElementById("attendanceClockIn").value,co=document.getElementById("attendanceClockOut").value;
 const clockInAt=ci?driverAttendanceTimestamp(date,ci):null;
 const clockOutAt=co?driverAttendanceTimestamp(date,co,Boolean(ci&&co<ci)):null;
 if((ci&&!clockInAt)||(co&&!clockOutAt)||(clockInAt&&clockOutAt&&Date.parse(clockOutAt)<=Date.parse(clockInAt))){msg.textContent="Enter valid attendance times; clock-out must be after clock-in.";return;}
 const {data:saved,error}=await db.from("driver_attendance").upsert({driver_id:driver,work_date:date,attendance_status:status,clock_in:clockInAt,clock_out:clockOutAt,notes:document.getElementById("attendanceNotes").value.trim()||null,marked_by:currentUser.id,updated_at:new Date().toISOString()},{onConflict:"driver_id,work_date"}).select("driver_id").single();
 if(error||!saved){msg.textContent=error?.message||"Attendance was not confirmed as saved. Check permissions and try again.";return;}msg.textContent="Attendance saved.";await loadAttendanceRegister();
}
async function loadLeaveRequests(){
 const el=document.getElementById("leaveRows");if(!el)return;
 const {data,error}=await db.from("driver_leave_requests").select("id,driver_id,start_date,end_date,leave_type,reason,status").order("created_at",{ascending:false}).limit(100);
 if(error){el.innerHTML='<tr><td colspan="6">'+escapeText(error.message)+'</td></tr>';return;}
 el.innerHTML=(data||[]).length?(data||[]).map(x=>'<tr><td>'+escapeText(yesbossPeopleDriverMap.get(x.driver_id)?.full_name||"Driver")+'</td><td>'+escapeText(x.start_date+" → "+x.end_date)+'</td><td>'+escapeText(x.leave_type)+'</td><td>'+escapeText(x.reason||"—")+'</td><td>'+escapeText(x.status.toUpperCase())+'</td><td>'+(x.status==="pending"?'<button data-leave-id="'+escapeText(x.id)+'" data-leave-status="approved">APPROVE</button> <button class="secondary" data-leave-id="'+escapeText(x.id)+'" data-leave-status="rejected">REJECT</button>':"—")+'</td></tr>').join(""):'<tr><td colspan="6">No leave requests.</td></tr>';
 el.querySelectorAll("[data-leave-id]").forEach(b=>b.addEventListener("click",()=>reviewDriverLeave(b.dataset.leaveId,b.dataset.leaveStatus)));
 document.getElementById("leaveSummary").textContent=(data||[]).filter(x=>x.status==="pending").length+" pending";
}
async function reviewDriverLeave(id,status){
 if(!isYesbossOffice()||!currentUser)return;
 const {data:updated,error}=await db.from("driver_leave_requests").update({status,reviewed_by:currentUser.id,reviewed_at:new Date().toISOString()}).eq("id",id).eq("status","pending").select("id").maybeSingle();
 if(error||!updated){alert(error?.message||"This request is no longer pending or you do not have permission to review it.");await loadLeaveRequests();return;}await loadLeaveRequests();
}


async function submitDriverLeave(event){
 event.preventDefault();if(!currentUser)return;
 const start=document.getElementById("driverLeaveStart").value,end=document.getElementById("driverLeaveEnd").value,msg=document.getElementById("driverLeaveMessage");
 if(!start||!end||end<start){msg.textContent="Choose valid leave dates.";return;}
 msg.textContent="Submitting request...";
 const {error}=await db.from("driver_leave_requests").insert({driver_id:currentUser.id,start_date:start,end_date:end,leave_type:document.getElementById("driverLeaveType").value,reason:document.getElementById("driverLeaveReason").value.trim()||null,status:"pending"});
 if(error){msg.textContent="Request not submitted: "+error.message;return;}
 event.target.reset();msg.textContent="Leave request sent to the office.";await loadMyDriverLeaveRequests();
}
async function loadMyDriverLeaveRequests(){
 const host=document.getElementById("driverLeaveHistory");if(!host||!currentUser)return;
 const {data,error}=await db.from("driver_leave_requests").select("start_date,end_date,leave_type,status,review_note").eq("driver_id",currentUser.id).order("created_at",{ascending:false}).limit(30);
 if(error){host.textContent="Could not load leave history: "+error.message;return;}
 host.innerHTML=(data||[]).length?(data||[]).map(x=>'<div class="card"><strong>'+escapeText(x.start_date+" → "+x.end_date)+'</strong><p>'+escapeText(x.leave_type.toUpperCase())+' · '+escapeText(x.status.toUpperCase())+'</p>'+(x.review_note?'<small>'+escapeText(x.review_note)+'</small>':"")+'</div>').join(""):'No leave requests submitted yet.';
}


function setupWhatsAppInboxRealtime() {
  if (!currentUser || !isYesbossOffice() || !db.channel) return;
  if (yesbossWhatsAppChannel) {
    db.removeChannel(yesbossWhatsAppChannel);
    yesbossWhatsAppChannel = null;
  }
  yesbossWhatsAppChannel = db.channel("yesboss-whatsapp-inbox-" + currentUser.id)
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "whatsapp_inbox" }, payload => {
      const item = payload.new || {};
      playYesbossNotificationSound();
      showYesbossToast("New WhatsApp message", (item.contact_name || item.from_phone || "A customer") + " sent a new message.");
      const panel = document.getElementById("whatsappInboxCard");
      if (panel && panel.style.display !== "none") loadWhatsAppInbox();
    })
    .subscribe(status => {
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        console.warn("YESBOSS WhatsApp live inbox unavailable:", status);
      }
    });
}

async function loadWhatsAppInbox() {
  const rows = document.getElementById("whatsappInboxRows");
  const message = document.getElementById("whatsappInboxMessage");
  if (!rows) return;
  rows.innerHTML = '<tr><td colspan="7">Loading WhatsApp messages...</td></tr>';
  const { data, error } = await db.from("whatsapp_inbox")
    .select("id,from_phone,contact_name,message_type,message_text,processing_status,received_at")
    .order("received_at", { ascending: false }).limit(100);
  if (error) {
    rows.innerHTML = '<tr><td colspan="7">WhatsApp inbox is not available: ' + escapeText(error.message) + '</td></tr>';
    if (message) message.textContent = "Connect WhatsApp Cloud API and configure its webhook secrets to receive messages.";
    return;
  }
  if (!data?.length) {
    rows.innerHTML = '<tr><td colspan="7">No WhatsApp messages received yet.</td></tr>';
    if (message) message.textContent = "Inbox ready. Connect the company's existing eligible number or a new WhatsApp Cloud API number.";
    return;
  }
  rows.innerHTML = data.map((item) => {
    const stamp = item.received_at ? new Date(item.received_at).toLocaleString() : "—";
    const sender = (item.contact_name ? item.contact_name + " · " : "") + (item.from_phone || "");
    const text = item.message_text || ("[" + (item.message_type || "message") + " message]");
    const checkbox = item.message_text
      ? '<input type="checkbox" class="whatsapp-inbox-select" value="' + escapeText(item.id) + '" aria-label="Select WhatsApp message from ' + escapeText(sender) + '">'
      : '<span class="muted">—</span>';
    const action = item.message_text
      ? '<button type="button" onclick="sendWhatsAppToBulkImport(\'' + item.id + '\')">REVIEW AS BOOKING</button>'
      : '<span class="muted">No text to import</span>';
    const reviewAction = item.processing_status === "pending"
      ? '<button type="button" class="secondary" onclick="updateWhatsAppInboxStatus(\'' + item.id + '\',\'reviewed\')">MARK REVIEWED</button>'
      : '<span class="muted">—</span>';
    return '<tr><td>' + checkbox + '</td><td>' + escapeText(stamp) + '</td><td>' + escapeText(sender) + '</td><td>' + escapeText(text) + '</td><td>' + escapeText(item.message_type || "—") + '</td><td>' + escapeText(item.processing_status || "pending") + '</td><td>' + action + '<br>' + reviewAction + '</td></tr>';
  }).join("");
  if (message) message.textContent = data.length + " latest message(s). Messages are staged for office review; they are not automatically confirmed as bookings.";
}

function selectWhatsAppInboxMessages(checked) {
  document.querySelectorAll(".whatsapp-inbox-select").forEach((input) => {
    input.checked = !!checked;
  });
}

async function sendSelectedWhatsAppToBulkImport() {
  if (!isYesbossOffice()) return;
  const ids = [...document.querySelectorAll(".whatsapp-inbox-select:checked")]
    .map((input) => String(input.value || "")).filter(Boolean);
  const message = document.getElementById("whatsappInboxMessage");
  if (!ids.length) {
    if (message) message.textContent = "Select at least one text message first.";
    return;
  }
  const { data, error } = await db.from("whatsapp_inbox")
    .select("id,from_phone,contact_name,message_text")
    .in("id", ids)
    .order("received_at", { ascending: true });
  if (error || !data?.length) {
    if (message) message.textContent = "Could not load selected messages: " + (error?.message || "No messages found.");
    return;
  }
  const blocks = data.map((item) => {
    let text = String(item.message_text || "").trim();
    if (!text) return "";
    if (!bulkFindValue(text, ["customer","guest","guest name","passenger","passenger name","name"]) && item.contact_name) {
      text = "Customer: " + item.contact_name + "\n" + text;
    }
    if (!bulkFindValue(text, ["phone","mobile","guest phone","contact"]) && item.from_phone) {
      text = "Phone: " + item.from_phone + "\n" + text;
    }
    if (!bulkFindValue(text, ["reference","ref","booking ref","company reference"])) {
      text = "Reference: WA-" + item.id + "\n" + text;
    }
    return text;
  }).filter(Boolean);
  if (!blocks.length) {
    if (message) message.textContent = "Selected messages contain no readable text.";
    return;
  }
  pendingWhatsAppImportIds = data.map((item) => item.id);
  const textarea = document.getElementById("bulkBookingText");
  if (!textarea) return;
  textarea.value = blocks.join("\n\n");
  showOfficeSection("bulkBookingImport");
  previewBulkBookings();
  const importMessage = document.getElementById("bulkBookingMessage");
  if (importMessage) importMessage.textContent = blocks.length + " WhatsApp message(s) loaded. Review every row, correct missing fields, then import.";
}

async function sendWhatsAppToBulkImport(id) {
  if (!isYesbossOffice() || !id) return;
  const { data, error } = await db.from("whatsapp_inbox")
    .select("id,from_phone,contact_name,message_text")
    .eq("id", id).single();
  if (error || !data) {
    alert("Could not open WhatsApp message: " + (error?.message || "Message not found."));
    return;
  }
  let messageText = String(data.message_text || "").trim();
  if (!messageText) {
    alert("This WhatsApp message does not contain readable text. Review it manually.");
    return;
  }
  if (!bulkFindValue(messageText, ["customer","guest","guest name","passenger","passenger name","name"]) && data.contact_name) {
    messageText = "Customer: " + data.contact_name + "\n" + messageText;
  }
  if (!bulkFindValue(messageText, ["phone","mobile","guest phone","contact"]) && data.from_phone) {
    messageText = "Phone: " + data.from_phone + "\n" + messageText;
  }
  if (!bulkFindValue(messageText, ["reference","ref","booking ref","company reference"])) {
    messageText = "Reference: WA-" + data.id + "\n" + messageText;
  }
  const textarea = document.getElementById("bulkBookingText");
  if (!textarea) return;
  pendingWhatsAppImportIds = [data.id];
  textarea.value = messageText;
  showOfficeSection("bulkBookingImport");
  previewBulkBookings();
  const message = document.getElementById("bulkBookingMessage");
  if (message) message.textContent = "WhatsApp message loaded for review. Correct missing fields, preview details, then import to create the booking.";
}

async function updateWhatsAppInboxStatus(id, status) {
  if (!id || !["reviewed", "ignored"].includes(status)) return;
  const { error } = await db.from("whatsapp_inbox").update({
    processing_status: status,
    processed_at: new Date().toISOString()
  }).eq("id", id);
  if (error) {
    alert("Could not update WhatsApp message: " + error.message);
    return;
  }
  await loadWhatsAppInbox();
}


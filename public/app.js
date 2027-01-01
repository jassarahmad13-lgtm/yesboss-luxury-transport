// YESBOSS welcome screen and emerald theme release
// Final QA source revision

const YESBOSS_PAGE_STARTED_AT = Date.now();
const YESBOSS_SPLASH_MIN_MS = 2800;

const SUPABASE_URL = "https://dotrvdjesmwsmokyzszp.supabase.co";
const SUPABASE_KEY = "sb_publishable_HX8WxtUnOkYA6RPo8o0YyA_tVcFKLCY";

const db = window.supabase?.createClient ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null;

let currentUser = null;
let currentProfile = null;
let activeDrivers = [];
let bulkParsedBookings = [];
let isPasswordRecovery = false;
const isCustomerOnlyPortal = new URLSearchParams(window.location.search).get("portal") === "customer";
let selectedLoginRole = isCustomerOnlyPortal ? "customer" : null;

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

if (db) db.auth.onAuthStateChange((event) => {
  if (event === "PASSWORD_RECOVERY") {
    isPasswordRecovery = true;
    appStyles();
    showResetForm();
  }
});

document.addEventListener("DOMContentLoaded", async () => {
  appStyles();

  if (!db) {
    showStartupDependencyError();
    return;
  }

  // Keep the installable app shell fresh; authentication and Supabase data stay network-only.
  if ("serviceWorker" in navigator && window.isSecureContext) {
    navigator.serviceWorker.register("/service-worker.js", { updateViaCache: "none" }).then((registration) => registration.update()).catch((error) => {
      console.warn("YESBOSS offline shell registration failed:", error);
    });
  }

  try {
    await holdWelcomeScreen();

    const { data: { session }, error } = await db.auth.getSession();

    if (isPasswordRecovery && session) {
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
    }
  } catch (startupError) {
    console.error("YESBOSS app startup/session restoration failed:", startupError);
    const message = startupError?.message || String(startupError);
    showLogin("Could not restore your session or open the dashboard. Please retry. " + message);
  }
});



function showStartupDependencyError() {
  const splash = document.querySelector(".yb-splash");
  const status = splash?.querySelector(".yb-splash-status");
  const loader = splash?.querySelector(".yb-splash-loader");
  if (status) {
    status.textContent = "A required secure connection component did not load. Check your internet connection and retry.";
  }
  if (loader) loader.hidden = true;
  const host = splash?.querySelector(".yb-splash-inner") || document.body;
  if (host && !host.querySelector("[data-yb-startup-retry]")) {
    const retry = document.createElement("button");
    retry.type = "button";
    retry.dataset.ybStartupRetry = "true";
    retry.textContent = "Retry";
    retry.addEventListener("click", () => window.location.reload());
    host.appendChild(retry);
  }
}

function holdWelcomeScreen() {
  const splash = document.querySelector(".yb-splash");
  if (!splash) return Promise.resolve();
  const elapsed = Date.now() - YESBOSS_PAGE_STARTED_AT;
  const remaining = Math.max(0, YESBOSS_SPLASH_MIN_MS - elapsed);
  return new Promise(resolve => {
    window.setTimeout(() => {
      splash.classList.add("yb-splash-exit");
      window.setTimeout(resolve, 430);
    }, remaining);
  });
}

function appStyles() {
  if (document.getElementById("yesboss-styles-v3")) return;

  const style = document.createElement("style");
  style.id = "yesboss-styles-v3";

  style.textContent = `
    * { box-sizing: border-box; }

    body {
      margin: 0;
      background: #101820;
      color: white;
      font-family: Arial, sans-serif;
    }

    .header {
      background: #080d12;
      padding: 22px 15px;
      text-align: center;
      border-bottom: 2px solid #c9a45c;
    }

    .header h1 {
      color: #d6b56d;
      margin: 0;
      font-size: 23px;
    }

    .header p { color: #ccc; margin-bottom: 0; }

    .container {
      max-width: 1100px;
      margin: 25px auto;
      padding: 15px;
    }

    .card {
      background: #1b2732;
      padding: 20px;
      border-radius: 12px;
      border: 1px solid #394653;
      margin-bottom: 18px;
    }

    h2, h3 { color: #d6b56d; }

    input, select {
      width: 100%;
      padding: 13px;
      margin: 8px 0 15px;
      border: 1px solid #596775;
      border-radius: 7px;
      background: #101820;
      color: white;
      font-size: 16px;
    }

    label {
      display: block;
      color: #ddd;
      font-size: 14px;
      margin-top: 5px;
    }

    button {
      padding: 13px 18px;
      background: #c9a45c;
      color: #101820;
      border: none;
      border-radius: 7px;
      font-size: 15px;
      font-weight: bold;
      cursor: pointer;
      margin: 5px 0;
    }

    button:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    button.secondary {
      background: #394653;
      color: white;
    }

    .full { width: 100%; }

    .message {
      color: #f0c879;
      margin: 12px 0;
      overflow-wrap: anywhere;
    }

    .stats {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(145px, 1fr));
      gap: 12px;
      margin-bottom: 20px;
    }

    .stat {
      background: #1b2732;
      border: 1px solid #c9a45c;
      border-radius: 10px;
      padding: 17px;
    }

    .stat span { color: #ccc; font-size: 14px; }

    .stat strong {
      display: block;
      font-size: 28px;
      color: #d6b56d;
      margin-top: 10px;
    }

    .table-wrap { overflow-x: auto; }

    table {
      width: 100%;
      border-collapse: collapse;
      min-width: 650px;
    }

    th, td {
      padding: 12px;
      border-bottom: 1px solid #394653;
      text-align: left;
      font-size: 13px;
    }

    th { color: #d6b56d; }

    .topline {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px;
    }

    .muted { color: #b8c1c9; font-size: 13px; }

    .status {
      color: #f0c879;
      text-transform: capitalize;
    }
    #yesbossNotificationHost { position: fixed; top: 12px; right: 12px; z-index: 99999; width: min(360px, calc(100vw - 24px)); }
    .yesboss-toast { background: #263746; border: 1px solid #d6b56d; border-radius: 10px; padding: 14px; margin-bottom: 9px; box-shadow: 0 8px 28px #0008; color: #fff; }
    .yesboss-toast strong { color: #f0c879; display: block; margin-bottom: 5px; }


    /* Mobile-first layout: tuned for Android phones used by drivers and office staff. */
    html { -webkit-text-size-adjust: 100%; }
    body { min-height: 100vh; min-height: 100dvh; }
    button, input, select, textarea { font: inherit; }
    button, a, input, select { touch-action: manipulation; }
    button { min-height: 46px; }
    input, select, textarea { min-height: 46px; }
    textarea { width: 100%; padding: 13px; margin: 8px 0 15px; border: 1px solid #596775; border-radius: 7px; background: #101820; color: white; font-size: 16px; }
    button:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible { outline: 3px solid #f0c879; outline-offset: 2px; }
    .container { width: min(100%, 1100px); }
    .card, .stat { min-width: 0; }
    .table-wrap { max-width: 100%; -webkit-overflow-scrolling: touch; }
    img, video { max-width: 100%; height: auto; }
    @media(max-width: 700px) {
      .header { padding: 16px 12px; }
      .header h1 { font-size: clamp(18px, 5vw, 22px); line-height: 1.25; }
      .header p { font-size: 12px; }
      .container { margin: 12px auto; padding: 10px; }
      .card { padding: 15px; margin-bottom: 12px; border-radius: 11px; }
      .topline { align-items: stretch; flex-direction: column; gap: 8px; }
      .topline > * { max-width: 100%; }
      .topline button { width: 100%; }
      .stats { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
      .stat { padding: 12px; }
      .stat span { font-size: 12px; line-height: 1.35; }
      .stat strong { font-size: clamp(21px, 6vw, 27px); overflow-wrap: anywhere; }
      th, td { padding: 10px 9px; white-space: nowrap; }
      #yesbossNotificationHost { top: max(8px, env(safe-area-inset-top)); right: 8px; width: min(360px, calc(100vw - 16px)); }
    }
    @media(max-width: 360px) {
      .container { padding: 7px; }
      .card { padding: 12px; }
      .stats { grid-template-columns: 1fr 1fr; }
      button { padding: 12px 10px; font-size: 14px; }
    }
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after { scroll-behavior: auto !important; animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }
    }

  `;

  document.head.appendChild(style);
}

function appHeader() {
  return `
    <div class="header">
      <h1>YESBOSS Luxury Transport LLC</h1>
      <p>Transport Management System</p>
    </div>
  `;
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

function installPasswordVisibilityToggles(root = document) {
  root.querySelectorAll('input[type="password"]:not([data-yb-password-ready])').forEach(input => {
    input.dataset.ybPasswordReady = "true";
    const wrapper = document.createElement("div");
    wrapper.className = "yb-password-field";
    input.parentNode.insertBefore(wrapper, input);
    wrapper.appendChild(input);

    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "yb-password-toggle secondary";
    toggle.textContent = "SHOW";
    toggle.setAttribute("aria-label", "Show password");
    toggle.setAttribute("aria-pressed", "false");
    wrapper.appendChild(toggle);

    toggle.addEventListener("click", () => {
      const reveal = input.type === "password";
      input.type = reveal ? "text" : "password";
      toggle.textContent = reveal ? "HIDE" : "SHOW";
      toggle.setAttribute("aria-label", reveal ? "Hide password" : "Show password");
      toggle.setAttribute("aria-pressed", String(reveal));
      input.focus();
    });
  });
}

function showLogin(message = "") {
  if (!selectedLoginRole) selectedLoginRole = "customer";
  const staffExpanded = selectedLoginRole !== "customer";
  document.body.innerHTML = `
    ${appHeader()}
    <main class="container yb-login-layout">
      <section class="yb-login-hero">
        <p class="eyebrow">YESBOSS LUXURY TRANSPORT</p>
        <h2>Every journey, professionally managed.</h2>
        <p class="muted">Premium chauffeur service, made simple.</p>
        <img class="yb-login-car" src="/yesboss-splash-car.svg" alt="YESBOSS executive vehicle">
      </section>
      <section class="card yb-login-card">
        <h2 id="ybLoginTitle">Customer Login</h2>
        <div class="yb-role-grid yb-customer-login-choice" role="group" aria-label="Customer account">
          <button type="button" class="yb-role-choice" data-login-role="customer" aria-pressed="${selectedLoginRole === "customer"}" onclick="selectLoginRole('customer')"><span>◈</span>Customer Account</button>
        </div>
        <button type="button" class="yb-staff-access-toggle secondary full" id="ybStaffAccessToggle" aria-expanded="${staffExpanded}" aria-controls="ybStaffAccess" onclick="toggleStaffLogin()">Staff &amp; Driver Login</button>
        <div id="ybStaffAccess" class="yb-staff-access" ${staffExpanded ? "" : "hidden"}>
          <p class="muted">Authorized company personnel only.</p>
          <div class="yb-role-grid" role="group" aria-label="Staff workspace">
            <button type="button" class="yb-role-choice" data-login-role="office" aria-pressed="${selectedLoginRole === "office"}" onclick="selectLoginRole('office')"><span>▦</span>Office</button>
            <button type="button" class="yb-role-choice" data-login-role="driver" aria-pressed="${selectedLoginRole === "driver"}" onclick="selectLoginRole('driver')"><span>▣</span>Driver</button>
            <button type="button" class="yb-role-choice" data-login-role="admin" aria-pressed="${selectedLoginRole === "admin"}" onclick="selectLoginRole('admin')"><span>◆</span>Admin</button>
          </div>
        </div>
        <p class="muted" id="selectedRoleHint">${staffExpanded ? "Authorized staff workspace access" : "Sign in to manage your YESBOSS journeys."}</p>
        <form id="loginForm">
          <label for="email">Email Address</label>
          <input id="email" type="email" inputmode="email" autocomplete="username" placeholder="name@example.com">
          <p class="muted" style="text-align:center;margin:2px 0 8px">OR SIGN IN WITH PHONE</p>
          <label for="phone">Phone Number</label>
          <input id="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="+971 5X XXX XXXX">
          <label for="password">Password</label>
          <input id="password" type="password" autocomplete="current-password" required placeholder="Enter your password">
          <button class="full" type="submit">SIGN IN</button>
        </form>
        <p class="message" id="message">${escapeText(message)}</p>
        <button class="secondary full" type="button" id="ybCustomerSignupButton" onclick="showCustomerSignup()" ${selectedLoginRole === "customer" ? "" : "hidden"}>CREATE CUSTOMER ACCOUNT</button>
        <button class="secondary full" type="button" onclick="showForgotForm()">Forgot Password?</button>
      </section>
    </main>
  `;
  if (isCustomerOnlyPortal) {
    document.getElementById("ybStaffAccessToggle")?.remove();
    document.getElementById("ybStaffAccess")?.remove();
  }
  document.getElementById("loginForm").addEventListener("submit", loginUser);
  installPasswordVisibilityToggles(document);
}


function showCustomerSignup(message = "") {
  if (!isCustomerOnlyPortal && selectedLoginRole && selectedLoginRole !== "customer") {
    showLogin();
    return;
  }
  selectedLoginRole = "customer";
  document.body.innerHTML = `
    ${appHeader()}
    <main class="container yb-login-layout">
      <section class="yb-login-hero">
        <p class="eyebrow">YESBOSS CUSTOMER ACCOUNT</p>
        <h2>Your journey starts here.</h2>
        <p class="muted">Create a secure account to book and manage your chauffeur journeys.</p>
        <img class="yb-login-car" src="/yesboss-splash-car.svg" alt="YESBOSS executive vehicle">
      </section>
      <section class="card yb-login-card">
        <h2>Create Customer Account</h2>
        <form id="customerSignupForm">
          <label for="customerSignupName">Full Name *</label>
          <input id="customerSignupName" required minlength="2" maxlength="100" autocomplete="name" placeholder="Your full name">
          <label for="customerSignupEmail">Email Address *</label>
          <input id="customerSignupEmail" required type="email" maxlength="254" autocomplete="email" placeholder="name@example.com">
          <label for="customerSignupMobile">Mobile / WhatsApp *</label>
          <input id="customerSignupMobile" required type="tel" inputmode="tel" maxlength="30" autocomplete="tel" placeholder="+971 5X XXX XXXX">
          <label for="customerSignupPassword">Password *</label>
          <input id="customerSignupPassword" required type="password" minlength="10" maxlength="72" autocomplete="new-password" placeholder="At least 10 characters">
          <label for="customerSignupConfirm">Confirm Password *</label>
          <input id="customerSignupConfirm" required type="password" minlength="10" maxlength="72" autocomplete="new-password" placeholder="Re-enter your password">
          <button class="full" type="submit" id="customerSignupSubmit">CREATE CUSTOMER ACCOUNT</button>
        </form>
        <p class="message" id="customerSignupMessage" role="status">${escapeText(message)}</p>
        <button class="secondary full" type="button" onclick="showLogin()">BACK TO CUSTOMER LOGIN</button>
      </section>
    </main>`;
  document.getElementById("customerSignupForm").addEventListener("submit", registerCustomer);
  installPasswordVisibilityToggles(document);
}

async function registerCustomer(event) {
  event.preventDefault();
  if (!db || (!isCustomerOnlyPortal && selectedLoginRole !== "customer")) return;
  const message = document.getElementById("customerSignupMessage");
  const button = document.getElementById("customerSignupSubmit");
  const fullName = document.getElementById("customerSignupName").value.trim();
  const email = document.getElementById("customerSignupEmail").value.trim().toLowerCase();
  const rawMobile = document.getElementById("customerSignupMobile").value.trim();
  const password = document.getElementById("customerSignupPassword").value;
  const confirm = document.getElementById("customerSignupConfirm").value;
  let mobile = rawMobile.replace(/[\s()-]/g, "");
  if (/^0[0-9]{9}$/.test(mobile)) mobile = "+971" + mobile.slice(1);
  else if (/^971[0-9]{9}$/.test(mobile)) mobile = "+" + mobile;
  if (fullName.length < 2 || fullName.length > 100) {
    message.textContent = "Enter your full name (2–100 characters).";
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    message.textContent = "Enter a valid email address.";
    return;
  }
  if (!/^\+[1-9]\d{7,14}$/.test(mobile)) {
    message.textContent = "Enter a valid mobile number, such as +971 5X XXX XXXX.";
    return;
  }
  if (password.length < 10 || password.length > 72) {
    message.textContent = "Password must contain 10–72 characters.";
    return;
  }
  if (password !== confirm) {
    message.textContent = "Passwords do not match.";
    return;
  }
  button.disabled = true;
  button.textContent = "CREATING ACCOUNT…";
  message.textContent = "Creating your secure customer account…";
  try {
    const redirectTo = window.location.origin + window.location.pathname + (isCustomerOnlyPortal ? "?portal=customer" : "");
    const { data, error } = await db.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: redirectTo,
        data: {
          yesboss_signup_type: "customer",
          full_name: fullName,
          mobile
        }
      }
    });
    if (error) throw error;
    if (data?.session && data?.user) {
      await loadUserProfile(data.user);
      return;
    }
    showLogin("Customer registration submitted. Check your email (including spam) for the verification link, then sign in.");
  } catch (error) {
    console.error("YESBOSS customer signup:", error);
    message.textContent = error?.message || "Customer registration could not be completed. Please try again.";
  } finally {
    if (button?.isConnected) {
      button.disabled = false;
      button.textContent = "CREATE CUSTOMER ACCOUNT";
    }
  }
}

function toggleStaffLogin() {
  const panel = document.getElementById("ybStaffAccess");
  const toggle = document.getElementById("ybStaffAccessToggle");
  if (!panel || !toggle) return;
  const willOpen = panel.hidden;
  panel.hidden = !willOpen;
  toggle.setAttribute("aria-expanded", String(willOpen));
  if (!willOpen && selectedLoginRole !== "customer") selectLoginRole("customer");
}

function selectLoginRole(role) {
  if (isCustomerOnlyPortal && role !== "customer") return;
  if (!["customer","office","driver","admin"].includes(role)) return;
  selectedLoginRole = role;
  const staffPanel = document.getElementById("ybStaffAccess");
  const staffToggle = document.getElementById("ybStaffAccessToggle");
  const staffExpanded = role !== "customer";
  if (staffPanel) staffPanel.hidden = !staffExpanded;
  if (staffToggle) staffToggle.setAttribute("aria-expanded", String(staffExpanded));
  document.querySelectorAll("[data-login-role]").forEach(button => {
    const active = button.dataset.loginRole === role;
    button.setAttribute("aria-pressed", String(active));
    button.classList.toggle("is-active", active);
  });
  const title = document.getElementById("ybLoginTitle");
  if (title) title.textContent = role === "customer" ? "Customer Login" : ({office:"Office Login",driver:"Driver Login",admin:"Admin Login"})[role];
  const signupButton = document.getElementById("ybCustomerSignupButton");
  if (signupButton) signupButton.hidden = role !== "customer";
  const hint = document.getElementById("selectedRoleHint");
  if (hint) hint.textContent = ({customer:"Sign in to manage your YESBOSS journeys.",office:"Office operations workspace",driver:"Driver trips and schedule",admin:"Administrator control centre"})[role];
}

function showPostLoginWelcome(profile) {
  return new Promise(resolve => {
    const layer = document.createElement("div");
    layer.className = "yb-post-login";
    layer.setAttribute("role","status");
    layer.innerHTML = '<div class="yb-post-login-scene"><img class="yb-post-login-car" src="https://images.unsplash.com/photo-1764605206511-7a649d9df63b?auto=format&fit=crop&fm=jpg&q=85&w=1800" alt="YESBOSS luxury executive sedan"><div class="yb-post-login-shade"></div><div class="yb-post-login-content"><img src="/yesboss-icon.svg" alt="YESBOSS" class="yb-post-login-logo"><p class="eyebrow">LUXURY TRANSPORT LLC</p><h1>Welcome to<br>YESBOSS</h1><p class="yb-post-login-tagline">Premium Chauffeur &amp; Fleet Services</p><p class="yb-post-login-user">' + escapeText(profile.full_name || "Welcome") + '</p></div><span class="yb-post-login-line"></span></div>';
    document.body.appendChild(layer);
    window.setTimeout(() => { layer.classList.add("is-leaving"); window.setTimeout(() => { layer.remove(); resolve(); }, 450); }, 4800);
  });
}

async function loginUser(event) {
  event.preventDefault();

  const message = document.getElementById("message");
  message.textContent = "Signing in...";

  const email = document.getElementById("email").value.trim();
  const phoneInput = document.getElementById("phone").value.trim();
  const password = document.getElementById("password").value;
  if (Boolean(email) === Boolean(phoneInput)) {
    message.textContent = "Enter either your email address or your phone number, not both.";
    return;
  }
  let normalizedPhone = phoneInput.replace(/[\s()-]/g, "");
  if (/^0[0-9]{9}$/.test(normalizedPhone)) normalizedPhone = "+971" + normalizedPhone.slice(1);
  else if (/^971[0-9]{9}$/.test(normalizedPhone)) normalizedPhone = "+" + normalizedPhone;
  if (phoneInput && !/^\+[1-9]\d{7,14}$/.test(normalizedPhone)) {
    message.textContent = "Enter a valid UAE mobile number (05X...) or international number (+971...).";
    return;
  }

  try {
    const credentials = email
      ? { email, password }
      : { phone: normalizedPhone, password };
    const { data, error } = await db.auth.signInWithPassword(credentials);

    if (error) {
      message.textContent = error.message;
      return;
    }

    await loadUserProfile(data.user);
  } catch (error) {
    console.error("YESBOSS login/dashboard initialization failed:", error);
    const currentMessage = document.getElementById("message");
    if (currentMessage) {
      currentMessage.textContent = "Login succeeded, but the dashboard could not finish loading. Please retry. " +
        (error?.message || String(error));
    } else {
      document.body.innerHTML = appHeader() +
        '<div class="container"><div class="card"><h2>Dashboard loading issue</h2><p class="message">' +
        escapeText(error?.message || String(error)) +
        '</p><button class="full" onclick="location.reload()">RETRY</button></div></div>';
    }
  }
}

async function loadUserProfile(user) {
  currentUser = user;

  const { data: profile, error } = await db
    .from("profiles")
    .select("full_name, role, is_active")
    .eq("id", user.id)
    .single();

  if (error) {
    showLogin("Profile Error: " + error.message);
    return;
  }

  if (!profile || !profile.is_active) {
    currentUser = null;
    currentProfile = null;
    try {
      const { error: signOutError } = await db.auth.signOut();
      if (signOutError) {
        console.warn("YESBOSS inactive-profile sign-out warning:", signOutError.message);
      }
    } catch (signOutError) {
      console.warn("YESBOSS inactive-profile sign-out failed:", signOutError?.message || signOutError);
    }
    showLogin("This account is inactive or its profile is unavailable. Please contact the administrator.");
    return;
  }

  currentProfile = profile;

  const role = String(profile.role || "").toLowerCase();
  if (isCustomerOnlyPortal && role !== "customer") {
    await db.auth.signOut();
    currentUser = null;
    currentProfile = null;
    showLogin("This link is reserved for YESBOSS customer accounts.");
    return;
  }
  const allowedForSelection = {
    customer: ["customer"],
    driver: ["driver"],
    office: ["staff","manager","admin"],
    admin: ["admin"]
  };
  if (selectedLoginRole && !(allowedForSelection[selectedLoginRole] || []).includes(role)) {
    await db.auth.signOut();
    currentUser = null;
    currentProfile = null;
    showLogin("This account does not have permission for the selected " + selectedLoginRole.toUpperCase() + " workspace.");
    return;
  }
  selectedLoginRole = null;
  const enablePush = () => {
    if (window.YesbossPush?.initializePushNotifications) {
      void window.YesbossPush.initializePushNotifications(db, user.id).catch(error => {
        console.warn("YESBOSS push initialization skipped:", error?.message || error);
      });
    }
  };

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

    await showPostLoginWelcome(profile);
    enablePush();
    await showDriverDashboard(profile);
    return;
  }

  if (role === "customer") {
    await showPostLoginWelcome(profile);
    enablePush();
    await showCustomerDashboard(profile);
    return;
  }

  if (role === "staff") {
    await showPostLoginWelcome(profile);
    enablePush();
    await showStaffDashboard(profile);
    return;
  }

  if (!["admin", "manager"].includes(role)) {
    showLogin("Access denied.");
    return;
  }

  await showPostLoginWelcome(profile);
  enablePush();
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
    redirectTo: window.location.origin + window.location.pathname + (isCustomerOnlyPortal ? "?portal=customer" : "")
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
  installPasswordVisibilityToggles(document);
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

async function showStaffDashboard(profile) {
  document.body.innerHTML = `
    ${appHeader()}
    <div class="container">
      <div class="card">
        <div class="topline">
          <div>
            <h2>Staff Workspace</h2>
            <p>Welcome, <strong>${escapeText(profile.full_name || "YESBOSS Staff")}</strong></p>
            <p class="muted">Role: Staff · WhatsApp message review only</p>
          </div>
          <button type="button" onclick="logoutUser()">LOGOUT</button>
        </div>
      </div>
      <section class="card" id="bulkBookingImport">
        <h3>WhatsApp Message Operations</h3>
        <p class="muted">Review incoming company WhatsApp messages and update their review status. Booking creation, customer records, finance, fleet and staff administration remain restricted to authorized office roles.</p>
      </section>
    </div>
  `;
}

async function showDashboard(profile) {
  document.body.innerHTML = `
    ${appHeader()}

    <div class="container">

      <div class="card">
        <div class="topline">
          <div>
            <h2>Office Dashboard</h2>
            <p>Welcome, <strong>${escapeText(profile.full_name)}</strong></p>
            <p class="muted">Account Role: ${escapeText(profile.role)}</p>
          </div>

          <button onclick="logoutUser()">LOGOUT</button>
        </div>
      </div>

      <div class="stats">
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
          <span>Active Bookings Missing Vehicle</span>
          <strong id="missingVehicleBookings">...</strong>
        </div>
      </div>


      <div class="card" id="businessReports">
        <div class="topline">
          <h3>Business Reports</h3>
          <button class="secondary" type="button" onclick="loadBusinessReports()">REFRESH REPORTS</button>
        </div>
        <div class="stats">
          <div class="stat"><span>Completed</span><strong id="reportCompleted">—</strong></div>
          <div class="stat"><span>Cancelled</span><strong id="reportCancelled">—</strong></div>
          <div class="stat"><span>Assigned</span><strong id="reportAssigned">—</strong></div>
          <div class="stat"><span>Unassigned</span><strong id="reportUnassigned">—</strong></div>
        </div>
        <div class="topline">
          <div><label for="reportStartDate">From Date</label><input id="reportStartDate" type="date"></div>
          <div><label for="reportEndDate">To Date</label><input id="reportEndDate" type="date"></div>
          <div><button type="button" onclick="loadBusinessReports()">GENERATE REPORT</button><button type="button" class="secondary" onclick="exportBusinessReports()">EXPORT CSV</button></div>
        </div>
        <p class="muted" id="reportMessage">Loading report...</p>
        <h3>Booking Status Summary</h3>
        <div class="table-wrap"><table><thead><tr><th>Status</th><th>Bookings</th></tr></thead><tbody id="reportStatusRows"><tr><td colspan="2">Loading...</td></tr></tbody></table></div>
        <h3>Driver Workload</h3>
        <div class="table-wrap"><table><thead><tr><th>Driver</th><th>Assigned Bookings</th><th>Completed</th><th>Cancelled</th></tr></thead><tbody id="reportDriverRows"><tr><td colspan="4">Loading...</td></tr></tbody></table></div>
      </div>

      <section class="card yb-service-catalog-manager" id="customerServiceCatalog" hidden>
        <div class="topline">
          <div><h3>Customer Services & Pricing</h3><p class="muted">Manage the ride services, packages, optional extras and customer-visible prices.</p></div>
          <button class="secondary" type="button" onclick="loadYesbossServiceCatalogAdmin()">REFRESH CATALOG</button>
        </div>
        <div id="yesbossCatalogAdminList"><p class="muted">Open this category to load the customer service catalogue.</p></div>
        <form id="yesbossCatalogAdminForm" onsubmit="saveYesbossServiceCatalogItem(event)">
          <input type="hidden" id="yesbossCatalogItemId">
          <h4 id="yesbossCatalogFormTitle">Add a Customer Service Item</h4>
          <div class="yb-catalog-form-grid">
            <div><label for="yesbossCatalogItemType">Item Category *</label><select id="yesbossCatalogItemType" required><option value="service">Ride Service</option><option value="package">Service Package</option><option value="extra">Optional Extra</option></select></div>
            <div><label for="yesbossCatalogCode">System Code *</label><input id="yesbossCatalogCode" required maxlength="64" pattern="[a-z0-9_]+" placeholder="e.g. airport_transfer"></div>
            <div><label for="yesbossCatalogName">Customer Display Name *</label><input id="yesbossCatalogName" required maxlength="80" placeholder="e.g. Airport Transfer"></div>
            <div><label for="yesbossCatalogOrder">Display Order</label><input id="yesbossCatalogOrder" type="number" min="0" max="9999" step="1" value="100"></div>
            <div><label for="yesbossCatalogPriceMode">Price Type *</label><select id="yesbossCatalogPriceMode" required><option value="quote">Price on Request</option><option value="fixed">Fixed AED Price</option></select></div>
            <div><label for="yesbossCatalogPriceAmount">Price (AED)</label><input id="yesbossCatalogPriceAmount" type="number" min="0.01" max="1000000" step="0.01" placeholder="Enter company-approved price"></div>
            <div><label for="yesbossCatalogActive">Visibility</label><select id="yesbossCatalogActive"><option value="true">Active — visible to customers</option><option value="false">Inactive — hidden from customers</option></select></div>
          </div>
          <label for="yesbossCatalogDescription">Description</label>
          <textarea id="yesbossCatalogDescription" maxlength="500" rows="2" placeholder="Short customer-facing description"></textarea>
          <label for="yesbossCatalogFeatures">Included Features (one per line)</label>
          <textarea id="yesbossCatalogFeatures" maxlength="2000" rows="4" placeholder="Meet & Greet\nComplimentary waiting time"></textarea>
          <div class="topline"><button type="submit" id="yesbossCatalogSaveButton">SAVE CUSTOMER ITEM</button><button class="secondary" type="button" onclick="resetYesbossServiceCatalogForm()">CLEAR FORM</button></div>
          <p class="message" id="yesbossCatalogAdminMessage" role="status"></p>
        </form>
      </section>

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

      <div class="card" id="vehicleManagement">
        <div class="topline">
          <h3>Vehicle Management</h3>
          <button class="secondary" type="button" onclick="loadVehicles()">REFRESH VEHICLES</button>
        </div>
        <div class="fleet-overview-stats">
          <div class="stat"><span>Total Fleet</span><strong id="fleetTotal">0</strong></div>
          <div class="stat"><span>Active</span><strong id="fleetActive">0</strong></div>
          <div class="stat"><span>Inactive</span><strong id="fleetInactive">0</strong></div>
          <div class="stat"><span>Assigned</span><strong id="fleetAssigned">0</strong></div>
        </div>
        <h3 class="fleet-section-title">Fleet Overview</h3>
        <div id="fleetVehicleCards" class="fleet-vehicle-grid" aria-live="polite">
          <div class="fleet-empty">Fleet vehicles will appear here.</div>
        </div>
        <div class="fleet-form-heading"><h3>Add / Update Vehicle</h3><p class="muted">Keep vehicle details and driver assignments up to date.</p></div>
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
          <label>Ownership Type</label>
          <select id="vehicleOwnershipType"><option value="company">Company owned</option><option value="leased">Leased</option><option value="third_party">Third-party</option></select>
          <label>Owner / Lessor Name</label>
          <input id="vehicleOwnerName" maxlength="160" placeholder="Optional owner or lessor name">
          <label>Registration Expiry</label>
          <input id="vehicleRegistrationExpiry" type="date">
          <label>Insurance Expiry</label>
          <input id="vehicleInsuranceExpiry" type="date">
          <label>Insurance Provider</label>
          <input id="vehicleInsuranceProvider" maxlength="160" placeholder="Insurance company">
          <label>Fuel Card Reference</label>
          <input id="vehicleFuelCardReference" maxlength="100" placeholder="Optional fuel card reference">
          <label>Salik Tag Reference</label>
          <input id="vehicleSalikTagReference" maxlength="100" placeholder="Optional Salik tag reference">
          <label>Upload Vehicle Photo (JPG, PNG or WEBP, max 5 MB)</label>
          <input id="vehicleImageFile" type="file" accept="image/jpeg,image/png,image/webp">
          <label>Or use an existing HTTPS Photo URL</label>
          <input id="vehicleImageUrl" type="url" inputmode="url" placeholder="https://example.com/vehicle-photo.jpg" maxlength="1000">
          <div id="vehiclePhotoPreview" class="vehicle-photo-preview" hidden aria-live="polite"></div>
          <p class="muted">Take a photo or choose one from your phone. Uploaded vehicle photos are saved securely to YESBOSS Storage.</p>
          <label>Vehicle Status</label>
          <select id="vehicleStatus"><option value="active">Active</option><option value="inactive">Inactive</option></select>
          <label>Assign Driver</label>
          <select id="vehicleDriver"><option value="">No Driver Assigned</option></select>
          <p class="muted" id="vehicleMessage">Loading vehicles...</p>
          <button type="submit" id="saveVehicleButton" class="full">SAVE VEHICLE</button>
          <button type="button" class="secondary full" onclick="resetVehicleForm()">CLEAR FORM</button>
        </form>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Vehicle</th><th>Type</th><th>Color</th><th>Plate Number</th><th>Driver</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody id="vehicleRows"><tr><td colspan="4">Loading...</td></tr></tbody>
          </table>
        </div>
      </div>

      <div class="card" id="driverManagement">
        <div class="topline">
          <h3>Driver Management</h3>
          <button class="secondary" type="button" onclick="loadDriverManagement()">REFRESH DRIVERS</button>
        </div>
        <p class="muted" id="driverManagementMessage">Loading drivers...</p>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Driver</th><th>Driver ID</th><th>Account</th><th>Action</th></tr></thead>
            <tbody id="driverManagementRows"><tr><td colspan="4">Loading...</td></tr></tbody>
          </table>
        </div>
      </div>

      <div class="card" id="driverShiftManagement">
        <div class="topline"><h3>Driver Shift Management</h3><button class="secondary" type="button" onclick="loadDriverShifts()">REFRESH SHIFTS</button></div>
        <p class="muted">Create and manage driver availability. Times are entered and displayed in Dubai time. The database overlap guard remains authoritative.</p>
        <form id="driverShiftForm">
          <input id="shiftRecordId" type="hidden">
          <label>Driver *</label><select id="shiftDriverId" required><option value="">Select active driver</option></select>
          <label>Shift starts (Dubai time) *</label><input id="shiftStart" type="datetime-local" required>
          <label>Shift ends (Dubai time) *</label><input id="shiftEnd" type="datetime-local" required>
          <label>Status *</label><select id="shiftStatus" required><option value="scheduled">Scheduled</option><option value="confirmed">Confirmed</option></select>
          <label>Notes</label><textarea id="shiftNotes" rows="2" maxlength="500" placeholder="Optional shift notes"></textarea>
          <p class="message" id="shiftMessage">Admin can schedule driver availability here.</p>
          <button type="submit" id="saveShiftButton">SAVE SHIFT</button><button type="button" class="secondary" onclick="resetDriverShiftForm()">CLEAR FORM</button>
        </form>
        <div class="topline"><div><label for="shiftFromDate">From</label><input id="shiftFromDate" type="date"></div><div><label for="shiftToDate">To</label><input id="shiftToDate" type="date"></div><div><button type="button" onclick="loadDriverShifts()">FILTER</button></div></div>
        <div class="table-wrap"><table><thead><tr><th>Driver</th><th>Start · Dubai</th><th>End · Dubai</th><th>Status</th><th>Notes</th><th>Actions</th></tr></thead><tbody id="driverShiftRows"><tr><td colspan="6">Loading shifts...</td></tr></tbody></table></div>
      </div>

      <div class="card" id="staffRoleManagement">
        <div class="topline">
          <h3>Manager Access</h3>
          <button class="secondary" type="button" onclick="loadStaffRoleManagement()">REFRESH STAFF</button>
        </div>
        <p class="muted">Assign Manager access to an existing active account. A login account must already exist before it can be assigned here.</p>
        <p class="muted" id="staffRoleMessage">Loading staff accounts...</p>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Name</th><th>Mobile</th><th>Current Role</th><th>Set Role</th><th>Action</th></tr></thead>
            <tbody id="staffRoleRows"><tr><td colspan="5">Loading...</td></tr></tbody>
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

      <div class="card">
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

      <div class="card" id="createBookingSection">
        <h3>Create New Booking</h3>
        <p class="muted">Enter passenger and trip information.</p>

        <form id="bookingForm">
          <label>Guest Name *</label>
          <input id="guestName" type="text" required placeholder="Enter guest name">

          <label>Guest Phone</label>
          <input id="guestPhone" type="tel" placeholder="Enter phone number">

          <label>Trip Type *</label>
          <select id="tripType" required>
            <option value="arrival">Arrival</option>
            <option value="departure">Departure</option>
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

          <label>Vehicle Class *</label>
          <select id="requiredVehicleType" required>
            <option value="Sedan">Sedan</option>
            <option value="SUV">SUV</option>
            <option value="Van">Van</option>
          </select>

          <label>Passenger Count *</label>
          <input id="passengerCount" type="number" min="1" max="20" step="1" value="1" required>

          <label>Special Instructions</label>
          <textarea id="specialInstructions" rows="2" maxlength="1000" placeholder="Optional passenger or trip notes"></textarea>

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
          <h3>Daily Booking Schedule</h3>
          <div><button class="secondary" type="button" onclick="loadDailySchedule()">REFRESH SCHEDULE</button><button type="button" onclick="exportDailySchedule()">EXPORT CSV</button></div>
        </div>
        <label for="scheduleDate">Select Date</label>
        <input id="scheduleDate" type="date">
        <p class="muted" id="scheduleMessage">Choose a date to view all bookings.</p>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Time</th><th>Reference</th><th>Guest</th><th>Trip</th><th>Pickup</th><th>Driver</th><th>Status</th><th>Details</th></tr></thead>
            <tbody id="dailyScheduleRows"><tr><td colspan="8">Loading schedule...</td></tr></tbody>
          </table>
        </div>
      </div>

      <div id="bookingDetails"></div>

      <div class="card" id="recentBookingsSection">
        <div class="topline">
          <h3>Recent Bookings</h3>
          <button class="secondary" onclick="refreshDashboard()">REFRESH</button>
        </div>

        <p class="muted" id="bookingMessage">Loading bookings...</p>
        <div class="booking-list-tools">
          <input id="bookingSearch" type="search" placeholder="Search guest, reference, pickup..." aria-label="Search bookings" oninput="renderRecentBookings()">
          <select id="bookingStatusFilter" aria-label="Filter bookings by status" onchange="renderRecentBookings()">
            <option value="all">All statuses</option>
            <option value="pending">Pending</option>
            <option value="assigned">Assigned</option>
            <option value="accepted">Accepted</option>
            <option value="arrived">Arrived</option>
            <option value="guest_received">Guest Received</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>

        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Reference</th>
                <th>Guest</th>
                <th>Trip</th>
                <th>Pickup</th>
                <th>Date</th>
                <th>Vehicle</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody id="recentBookings">
              <tr><td colspan="8">Loading...</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <p class="muted">YESBOSS Luxury Transport LLC | Office Management System</p>
    </div>
  `;

  const officeRole = String(profile.role || "").toLowerCase();
  const isAdmin = officeRole === "admin";
  if (!isAdmin) {
    ["driverManagement", "driverShiftManagement", "driverDeviceManagement", "staffRoleManagement"].forEach(id => {
      const section = document.getElementById(id);
      if (section) section.remove();
    });
  }

  // Admin-only panels are hidden entirely for manager accounts.
  if (!isYesbossAdmin()) {
    document.getElementById("driverManagement")?.remove();
    document.getElementById("driverShiftManagement")?.remove();
    document.getElementById("driverDeviceManagement")?.remove();
  }

  document.getElementById("driverShiftForm")?.addEventListener("submit", saveDriverShift);

  document.getElementById("bookingForm")
    .addEventListener("submit", createBooking);

  document.getElementById("vehicleForm")?.addEventListener("submit", saveVehicle);
  document.getElementById("vehicleImageUrl")?.addEventListener("input", event => {
    const file = document.getElementById("vehicleImageFile")?.files?.[0];
    if (!file) renderVehiclePhotoPreview(event.target.value);
  });
  document.getElementById("vehicleImageFile")?.addEventListener("change", event => {
    const file = event.target.files?.[0];
    if (!file) { renderVehiclePhotoPreview(document.getElementById("vehicleImageUrl")?.value || ""); return; }
    if (!["image/jpeg","image/png","image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      event.target.value = "";
      alert("Choose a JPG, PNG or WEBP photo up to 5 MB.");
      return;
    }
    const localUrl = URL.createObjectURL(file);
    const preview = document.getElementById("vehiclePhotoPreview");
    if (preview) {
      preview.hidden = false;
      preview.innerHTML = '<img src="' + escapeText(localUrl) + '" alt="Selected vehicle photo preview"><span>Selected photo</span>';
    }
  });
  document.getElementById("expenseForm")?.addEventListener("submit", saveExpense);
  const expenseToday = new Date().toLocaleDateString("en-CA");
  const expenseMonthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toLocaleDateString("en-CA");
  if (document.getElementById("expenseDate")) document.getElementById("expenseDate").value = expenseToday;
  if (document.getElementById("expenseStartDate")) document.getElementById("expenseStartDate").value = expenseMonthStart;
  if (document.getElementById("expenseEndDate")) document.getElementById("expenseEndDate").value = expenseToday;

  const scheduleDate = document.getElementById("scheduleDate");
  if (scheduleDate) {
    scheduleDate.value = new Date().toLocaleDateString("en-CA");
    scheduleDate.addEventListener("change", loadDailySchedule);
  }

  const reportStart = document.getElementById("reportStartDate");
  const reportEnd = document.getElementById("reportEndDate");
  const todayForReport = new Date();
  const monthStart = new Date(todayForReport.getFullYear(), todayForReport.getMonth(), 1);
  if (reportStart) reportStart.value = monthStart.toLocaleDateString("en-CA");
  if (reportEnd) reportEnd.value = todayForReport.toLocaleDateString("en-CA");

  setupBookingNotifications();
  buildDashboardCategoryTiles();

  const dashboardTasks = [
    ["booking dashboard", refreshDashboard],
    ["business reports", loadBusinessReports],
    ["finance", loadFinanceExpenses],
    ["daily schedule", loadDailySchedule],
    ["active drivers", loadActiveDrivers],
    ["vehicles", loadVehicles],
    ...(isAdmin ? [
      ["driver management", loadDriverManagement],
      ["driver shifts", loadDriverShifts],
      ["staff roles", loadStaffRoleManagement],
      ["driver device approvals", loadDriverDeviceRequests]
    ] : [])
  ];

  const dashboardResults = await Promise.allSettled(
    dashboardTasks.map(([, task]) => Promise.resolve().then(task))
  );
  const failedTasks = dashboardResults
    .map((result, index) => result.status === "rejected"
      ? dashboardTasks[index][0] + ": " + (result.reason?.message || String(result.reason))
      : null)
    .filter(Boolean);
  if (failedTasks.length) {
    console.error("YESBOSS dashboard modules failed:", failedTasks);
    const message = document.getElementById("bookingMessage");
    if (message) message.textContent =
      "Dashboard opened with some sections unavailable: " + failedTasks.join(" | ");
  }
      }
function buildDashboardCategoryTiles() {
  const container = document.querySelector(".container");
  const firstSection = document.getElementById("businessReports");
  if (!container || !firstSection || document.getElementById("dashboardCategoryHub")) return;

  const groups = [
    { id: "create-booking", title: "Create New Booking", subtitle: "Enter passenger, route, flight and driver details", icon: "✚", sections: ["createBookingSection"] },
    { id: "bulk-import", title: "Bulk Booking Import", subtitle: "Import WhatsApp or CSV bookings and dispatch", icon: "▤", sections: ["bulkBookingImport"] },
    { id: "schedule", title: "Daily Booking Schedule", subtitle: "Open the day plan, filter dates and export", icon: "▦", sections: ["dailySchedule"] },
    { id: "recent-bookings", title: "Recent Bookings", subtitle: "Search bookings and open full details", icon: "◷", sections: ["recentBookingsSection", "bookingDetails"] },
    { id: "service-catalog", title: "Customer Services & Pricing", subtitle: "Manage ride categories, packages, extras and AED prices", icon: "✧", sections: ["customerServiceCatalog"] },
    { id: "drivers", title: "Driver Management", subtitle: "View and manage driver accounts", icon: "♙", sections: ["driverManagement"] },
    { id: "shifts", title: "Driver Shift Management", subtitle: "Schedule driver availability and shifts", icon: "◷", sections: ["driverShiftManagement"] },
    { id: "staff-access", title: "Manager Access", subtitle: "Manage staff and manager permissions", icon: "♧", sections: ["staffRoleManagement"] },
    { id: "device-approval", title: "Driver Device Approval", subtitle: "Approve or revoke a driver's registered phone", icon: "▣", sections: ["driverDeviceManagement"] },
    { id: "vehicles", title: "Vehicle Management", subtitle: "Manage fleet, details and driver assignments", icon: "▰", sections: ["vehicleManagement"] },
    { id: "finance", title: "Finance & Expenses", subtitle: "Record expenses, filter and export", icon: "◫", sections: ["financeManagement"] },
    { id: "reports", title: "Business Reports", subtitle: "Booking status, driver workload and performance", icon: "▥", sections: ["businessReports"] }
  ];
  const isAdminWorkspace = String(currentProfile?.role || "").toLowerCase() === "admin";
  const visibleGroups = groups.filter(group =>
    isAdminWorkspace || !["drivers", "shifts", "staff-access", "device-approval"].includes(group.id)
  );

  const hub = document.createElement("section");
  hub.id = "dashboardCategoryHub";
  hub.className = "yb-dashboard-hub";
  hub.innerHTML = `
    <div class="yb-hub-heading">
      <div><p class="yb-hub-eyebrow">YESBOSS CONTROL CENTRE</p><h2>Dashboard</h2><p class="muted">Choose a category to open its tools.</p></div>
      <button type="button" class="secondary" id="ybOverviewButton">OVERVIEW</button>
    </div>
    <label class="yb-hub-search-label" for="ybDashboardSearch">Search dashboard categories</label>
    <input id="ybDashboardSearch" type="search" placeholder="Search bookings, drivers, vehicles..." autocomplete="off">
    <div class="yb-category-grid" id="ybCategoryGrid">
      ${visibleGroups.map(group => `
        <button type="button" class="yb-category-tile" data-category="${group.id}" aria-controls="ybCategoryPanel">
          <span class="yb-category-icon" aria-hidden="true">${group.icon}</span>
          <span class="yb-category-title">${group.title}</span>
          <span class="yb-category-subtitle">${group.subtitle}</span>
          <span class="yb-category-open">OPEN CATEGORY →</span>
        </button>
      `).join("")}
    </div>
    <div id="ybCategoryPanel" class="yb-category-panel" hidden>
      <div class="yb-panel-heading"><h2 id="ybPanelTitle"></h2><button type="button" class="secondary" id="ybBackToCategories">BACK TO CATEGORIES</button></div>
    </div>
  `;

  firstSection.parentNode.insertBefore(hub, firstSection);
  const allSections = [...new Set(visibleGroups.flatMap(group => group.sections))]
    .map(id => document.getElementById(id)).filter(Boolean);
  allSections.forEach(section => { section.hidden = true; section.classList.add("yb-dashboard-module"); });
  const panel = hub.querySelector("#ybCategoryPanel");
  const grid = hub.querySelector("#ybCategoryGrid");
  const title = hub.querySelector("#ybPanelTitle");
  const panelHeading = panel.querySelector(".yb-panel-heading");
  const sectionPlaceholders = new Map();

  // Keep every module in its original document position when the user returns
  // to Overview, but render the selected module directly inside the category panel.
  allSections.forEach(section => {
    const placeholder = document.createComment("YESBOSS module position: " + section.id);
    section.parentNode.insertBefore(placeholder, section);
    sectionPlaceholders.set(section.id, placeholder);
  });

  function restoreDashboardModules() {
    allSections.forEach(section => {
      const placeholder = sectionPlaceholders.get(section.id);
      if (placeholder?.parentNode) placeholder.parentNode.insertBefore(section, placeholder.nextSibling);
      section.hidden = true;
    });
  }

  function showOverview() {
    restoreDashboardModules();
    allSections.forEach(section => { section.hidden = true; });
    panel.hidden = true;
    grid.hidden = false;
    hub.querySelector(".yb-hub-search-label").hidden = false;
    hub.querySelector("#ybDashboardSearch").hidden = false;
    hub.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function openCategory(group) {
    restoreDashboardModules();
    grid.hidden = true;
    hub.querySelector(".yb-hub-search-label").hidden = true;
    hub.querySelector("#ybDashboardSearch").hidden = true;
    title.textContent = group.title;
    panel.hidden = false;
    group.sections.forEach(sectionId => {
      const section = allSections.find(item => item.id === sectionId);
      if (section) {
        section.hidden = false;
        panel.appendChild(section);
      }
    });
    if (group.id === "service-catalog" && typeof window.loadYesbossServiceCatalogAdmin === "function") window.loadYesbossServiceCatalogAdmin();
    hub.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  hub.querySelectorAll("[data-category]").forEach(button => {
    button.addEventListener("click", () => {
      const group = visibleGroups.find(item => item.id === button.dataset.category);
      if (group) openCategory(group);
    });
  });
  hub.querySelector("#ybOverviewButton").addEventListener("click", showOverview);
  hub.querySelector("#ybBackToCategories").addEventListener("click", showOverview);
  hub.querySelector("#ybDashboardSearch").addEventListener("input", event => {
    const query = event.target.value.trim().toLowerCase();
    hub.querySelectorAll("[data-category]").forEach(button => {
      button.hidden = query.length > 0 && !button.textContent.toLowerCase().includes(query);
    });
  });

  if (!document.getElementById("ybDashboardCategoryStyles")) {
    const style = document.createElement("style");
    style.id = "ybDashboardCategoryStyles";
    style.textContent = `
      .yb-dashboard-hub{background:linear-gradient(145deg,#101f31,#0b1726)!important;border:1px solid rgba(214,181,109,.42)!important;border-radius:18px!important;padding:16px!important;margin:14px 0 20px!important;box-shadow:0 18px 42px rgba(0,0,0,.3)!important}
      .yb-hub-heading,.yb-panel-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
      .yb-hub-heading h2,.yb-panel-heading h2{margin:4px 0;color:#f0d18a!important}
      .yb-hub-eyebrow{margin:0;color:#e6c47d!important;font-size:11px;letter-spacing:1.5px;font-weight:800}
      .yb-hub-search-label{display:block;margin-top:14px;color:#d8e2ed!important}
      .yb-category-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:12px}
      button.yb-category-tile{display:flex!important;flex-direction:column!important;align-items:flex-start!important;justify-content:flex-start!important;text-align:left!important;white-space:normal!important;gap:8px!important;min-width:0!important;min-height:158px!important;padding:15px!important;margin:0!important;background:linear-gradient(145deg,#203b57,#14283e 58%,#101e31)!important;border:1px solid rgba(226,190,115,.5)!important;border-radius:15px!important;color:#f7f9fc!important;cursor:pointer!important;box-shadow:0 9px 22px rgba(0,0,0,.24),inset 0 1px rgba(255,255,255,.05)!important}
      button.yb-category-tile:hover{filter:brightness(1.12)!important;transform:translateY(-2px)}
      button.yb-category-tile:active{transform:scale(.985)}
      .yb-category-icon{display:grid;place-items:center;width:38px;height:38px;border-radius:11px;background:rgba(226,190,115,.13);border:1px solid rgba(226,190,115,.25);font-size:22px;color:#f0d18a!important}
      .yb-category-title{font-size:15px!important;line-height:1.25;font-weight:800!important;color:#fff!important;overflow-wrap:anywhere}
      .yb-category-subtitle{font-size:11px!important;line-height:1.4;color:#c5d3e2!important;font-weight:500!important}
      .yb-category-open{margin-top:auto;font-size:9px;font-weight:900;letter-spacing:.9px;color:#f0d18a!important}
      .yb-category-panel{margin-top:14px}
      .yb-dashboard-module[hidden]{display:none!important}
      @media(min-width:900px){.yb-category-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
      @media(max-width:390px){.yb-category-grid{gap:8px}.yb-dashboard-hub{padding:12px!important}button.yb-category-tile{padding:11px!important;min-height:148px!important}.yb-category-title{font-size:13px!important}.yb-category-subtitle{font-size:10px!important}}
    `;
    document.head.appendChild(style);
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
  const rawTime = bulkFindValue(block, ["pickup time","pick up time","arrival time","departure time","flight eta","flight estimated time","service time","time"]);
  const driverSectionStart = block.search(/\bDriver\s*&\s*Vehicle\s*Details\s*:/i);
  const guestInfoBlock = driverSectionStart >= 0 ? block.slice(0, driverSectionStart) : block;
  // A company message may label the chauffeur's phone as "Mobile". Never
  // mistake that number for the guest's phone when it appears in the driver section.
  const phone = bulkFindValue(guestInfoBlock, ["phone","mobile","guest phone","contact","contact number","whatsapp"]);
  const reference = bulkFindValue(block, ["booking ref","booking reference","ref","reference","company reference","confirmation"]);
  const corporateReferenceMatch = block.match(/^\s*Reference\s*[:：=]\s*(.*?)\s*$/im);
  const corporateReference = corporateReferenceMatch ? corporateReferenceMatch[1].trim() : "";
  const vehiclePlate = bulkFindValue(block, ["plate no","plate number","vehicle plate","registration number"]);
  const vehicleSection = driverSectionStart >= 0 ? block.slice(driverSectionStart) : "";
  const vehicleModel = bulkFindValue(vehicleSection, ["vehicle model","car model","vehicle","car"]) ||
    (vehicleSection.match(/\bDriver\s*&\s*Vehicle\s*Details\s*:\s*\r?\n\s*([A-Za-z][A-Za-z0-9 -]{1,30})/i)?.[1] || "").trim();
  const passengerText = bulkFindValue(block, ["passengers","passenger count","pax","pax count","no. of passengers"]) || "1";
  const passengerMatch = String(passengerText).match(/\d+/);
  const passengerCount = passengerMatch ? Number(passengerMatch[0]) : NaN;
  const specialInstructions = [
    bulkFindValue(block, ["notes","remarks","special instructions","comments","requirements"]),
    corporateReference ? "Corporate reference: " + corporateReference : "",
    vehicleModel ? "Vehicle model: " + vehicleModel : "",
    vehiclePlate ? "Vehicle plate: " + vehiclePlate : ""
  ].filter(Boolean).join("\n");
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
  if (!Number.isInteger(passengerCount) || passengerCount < 1 || passengerCount > 20) errors.push("Passenger count must be 1–20.");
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
    passenger_count: Number.isInteger(passengerCount) && passengerCount >= 1 && passengerCount <= 20 ? passengerCount : 1,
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
    <div class="table-wrap"><table><thead><tr><th>#</th><th>Guest</th><th>Pickup → Drop-off</th><th>Date / Time</th><th>Vehicle</th><th>Corporate / vehicle details</th><th>Driver</th><th>Validation</th></tr></thead>
    <tbody>${bulkParsedBookings.map((b,i) => `
      <tr><td>${i+1}</td><td><input aria-label="Guest name" data-bulk-edit="${i}" data-bulk-field="guest_name" value="${escapeText(b.guest_name || "")}"><input aria-label="Guest phone" data-bulk-edit="${i}" data-bulk-field="guest_phone" value="${escapeText(b.guest_phone || "")}" placeholder="Phone"><input aria-label="Flight number" data-bulk-edit="${i}" data-bulk-field="flight_number" value="${escapeText(b.flight_number || "")}" placeholder="Flight"></td>
      <td><input aria-label="Pickup" data-bulk-edit="${i}" data-bulk-field="pickup_location" value="${escapeText(b.pickup_location || "")}"><input aria-label="Drop-off" data-bulk-edit="${i}" data-bulk-field="dropoff_location" value="${escapeText(b.dropoff_location || "")}"></td>
      <td><input aria-label="Date YYYY-MM-DD" data-bulk-edit="${i}" data-bulk-field="booking_date" value="${escapeText(b.booking_date || "")}"><input aria-label="Time HH:MM" data-bulk-edit="${i}" data-bulk-field="pickup_time" value="${escapeText(b.pickup_time || "")}"></td>
      <td><select aria-label="Vehicle" data-bulk-edit="${i}" data-bulk-field="required_vehicle_type"><option value="Sedan" ${b.required_vehicle_type==="Sedan"?"selected":""}>Sedan</option><option value="SUV" ${b.required_vehicle_type==="SUV"?"selected":""}>SUV</option><option value="Van" ${b.required_vehicle_type==="Van"?"selected":""}>Van</option></select><select aria-label="Trip type" data-bulk-edit="${i}" data-bulk-field="trip_type"><option value="arrival" ${b.trip_type==="arrival"?"selected":""}>Arrival</option><option value="departure" ${b.trip_type==="departure"?"selected":""}>Departure</option></select></td>
      <td class="yb-bulk-corporate-details">${b.special_instructions ? escapeText(b.special_instructions).replace(/\n/g,"<br>") : '<span class="muted">No extra details</span>'}</td>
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
    if (!Number.isInteger(Number(booking.passenger_count)) || Number(booking.passenger_count) < 1 || Number(booking.passenger_count) > 20) booking._errors.push("Passenger count must be 1–20");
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
  if (!currentUser || !["admin","manager"].includes(String(currentProfile?.role || "").toLowerCase()) || currentProfile?.is_active !== true) { message.textContent = "Active Admin or Manager access required."; return; }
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
    document.getElementById("bulkBookingText").value = "";
    document.getElementById("bulkBookingPreview").innerHTML = "";
    bulkParsedBookings = [];
    await refreshDashboard(); await loadDailySchedule(); await loadBusinessReports();
  } catch (error) {
    message.textContent = "Import stopped. " + (error.message || String(error)) + " Previously completed batches are saved; safely preview and retry because duplicate protection will skip bookings already created.";
  }
  finally { button.disabled = bulkParsedBookings.length === 0; button.textContent = "IMPORT & ASSIGN BOOKINGS"; }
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
  if (!["admin", "manager"].includes(role) || currentProfile?.is_active !== true) {
    message.textContent = "Only active Admin or Manager accounts can create bookings.";
    return;
  }

  const guestName = document.getElementById("guestName").value.trim();
  const guestPhone = document.getElementById("guestPhone").value.trim();
  const tripType = document.getElementById("tripType").value;
  const pickup = document.getElementById("pickupLocation").value.trim();
  const dropoff = document.getElementById("dropoffLocation").value.trim();
  const flight = document.getElementById("flightNumber").value.trim();
  const bookingDate = document.getElementById("bookingDate").value;
  const pickupTime = document.getElementById("pickupTime").value;
  const driverId = document.getElementById("assignedDriver").value;
  const requiredVehicleType = document.getElementById("requiredVehicleType").value;
  const passengerCount = Number(document.getElementById("passengerCount").value);
  const specialInstructions = document.getElementById("specialInstructions").value.trim();

  if (!guestName || !pickup || !dropoff || !bookingDate || !pickupTime) {
    message.textContent = "Please complete all required fields.";
    return;
  }

  if (!["arrival", "departure"].includes(tripType)) {
    message.textContent = "Please select a valid trip type.";
    return;
  }

  if (!["Sedan", "SUV", "Van"].includes(requiredVehicleType) ||
      !Number.isInteger(passengerCount) || passengerCount < 1 || passengerCount > 20) {
    message.textContent = "Select a valid vehicle class and passenger count (1–20).";
    return;
  }

  const validDriver = !driverId || activeDrivers.some(driver => driver.id === driverId);
  if (!validDriver) {
    message.textContent = "Please select a valid active driver.";
    return;
  }

  const bookingPayload = {
    guest_name: guestName,
    guest_phone: guestPhone || null,
    trip_type: tripType,
    pickup_location: pickup,
    dropoff_location: dropoff,
    flight_number: flight || null,
    booking_date: bookingDate,
    pickup_time: pickupTime,
    assigned_driver: driverId || null,
    passenger_count: passengerCount,
    required_vehicle_type: requiredVehicleType,
    special_instructions: specialInstructions || null,
    source_reference: null
  };

  button.disabled = true;
  button.textContent = "SAVING BOOKING...";
  message.textContent = "Checking driver, vehicle, shift and schedule before saving...";

  try {
    const { data, error } = await db.rpc("yesboss_bulk_create_bookings", {
      p_bookings: [bookingPayload],
      p_auto_assign: false
    });

    if (error) throw error;

    const results = yesbossValidateBulkImportResults(data, 1);
    const result = results[0];

    if (result.status === "duplicate") {
      message.textContent = "Possible duplicate booking detected. Existing reference: " + result.booking_reference + ". No new booking was created.";
      return;
    }

    if (result.status === "pending") {
      message.textContent = "Booking created as Pending. No driver was assigned.";
    } else {
      message.textContent = "Booking created and assigned successfully! Reference: " + result.booking_reference;
    }

    document.getElementById("bookingForm").reset();
    await refreshDashboard();
    await loadDailySchedule();
  } catch (error) {
    message.textContent = "Booking could not be saved: " + (error.message || String(error));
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

  const today = new Date().toLocaleDateString("en-CA");

  const [
    totalResult,
    todayResult,
    driverResult,
    pendingResult,
    recentResult,
    missingVehicleResult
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
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50),

    db.from("bookings")
      .select("id", { count: "exact", head: true })
      .not("assigned_driver", "is", null)
      .is("assigned_vehicle_id", null)
      .not("status", "in", '("completed","cancelled","rejected")')
  ]);

  setStat("totalBookings", totalResult);
  setStat("todayBookings", todayResult);
  setStat("activeDrivers", driverResult);
  setStat("pendingBookings", pendingResult);
  setStat("missingVehicleBookings", missingVehicleResult);

  const tbody = document.getElementById("recentBookings");

  if (!tbody) return;

  if (recentResult.error) {
    tbody.innerHTML = `
      <tr>
        <td colspan="8">${escapeText(recentResult.error.message)}</td>
      </tr>
    `;

    if (message) message.textContent = "Could not load bookings.";
    return;
  }

  yesbossRecentBookingCache = recentResult.data || [];
  renderRecentBookings();
}

let yesbossRecentBookingCache = [];
function renderRecentBookings() {
  const tbody = document.getElementById("recentBookings");
  const message = document.getElementById("bookingMessage");
  if (!tbody) return;
  const filter = document.getElementById("bookingStatusFilter")?.value || "all";
  const search = String(document.getElementById("bookingSearch")?.value || "").trim().toLowerCase();
  const bookings = yesbossRecentBookingCache.filter(booking => {
    const status = String(booking.status || "").toLowerCase();
    const matchesStatus = filter === "all" || status === filter;
    const vehicleWarning = booking.assigned_driver && !booking.assigned_vehicle_id &&
      !["completed", "cancelled", "rejected"].includes(status) ? "missing vehicle vehicle not assigned" : "";
    const searchable = [booking.booking_reference, booking.guest_name, booking.customer_name, booking.pickup_location, booking.dropoff_location, booking.flight_number, vehicleWarning]
      .filter(Boolean).join(" ").toLowerCase();
    return matchesStatus && (!search || searchable.includes(search));
  });
  if (!bookings.length) {
    tbody.innerHTML = '<tr><td colspan="8">No bookings match this filter.</td></tr>';
    if (message) message.textContent = "0 bookings match your search.";
    return;
  }
  tbody.innerHTML = bookings.map(booking => {
    const guest = booking.guest_name || booking.customer_name || "N/A";
    const status = String(booking.status || "pending").toLowerCase();
    const label = status.replace(/_/g, " ");
    return '<tr>' +
      '<td>' + escapeText(booking.booking_reference || "N/A") + '</td>' +
      '<td>' + escapeText(guest) + '</td>' +
      '<td>' + escapeText(booking.trip_type || "N/A") + '</td>' +
      '<td>' + escapeText(booking.pickup_location || "N/A") + '</td>' +
      '<td>' + escapeText(booking.booking_date || "N/A") + '</td>' +
      '<td>' + (booking.assigned_driver && !booking.assigned_vehicle_id && !["completed", "cancelled", "rejected"].includes(status)
        ? '<span class="booking-status-chip status-pending" title="Assigned driver has no linked vehicle">MISSING VEHICLE</span>'
        : escapeText(booking.assigned_vehicle_id ? "Vehicle linked" : booking.assigned_driver ? "—" : "Not assigned")) + '</td>' +
      '<td><span class="booking-status-chip status-' + escapeText(status.replace(/[^a-z_]/g, "")) + '">' + escapeText(label) + '</span></td>' +
      '<td><button type="button" onclick="showBookingDetails(\'' + escapeText(booking.id) + '\')">VIEW DETAILS</button></td>' +
      '</tr>';
  }).join("");
  if (message) {
    const missing = yesbossRecentBookingCache.filter(booking =>
      booking.assigned_driver && !booking.assigned_vehicle_id &&
      !["completed", "cancelled", "rejected"].includes(String(booking.status || "").toLowerCase())
    ).length;
    message.textContent = "Showing " + bookings.length + " of " + yesbossRecentBookingCache.length +
      " recent bookings." + (missing ? " " + missing + " active booking(s) need vehicle reconciliation." : "");
  }
}

async function showDriverDashboard(profile) {
  document.body.innerHTML = `
    ${appHeader()}
    <main class="container driver-workspace">
      <section class="card driver-hero">
        <div class="driver-hero-copy">
          <p class="eyebrow">YESBOSS DRIVER WORKSPACE</p>
          <h2>Good day, ${escapeText(profile.full_name || "Driver")}</h2>
          <p class="muted">Your trips, pickup details and daily activity in one place.</p>
          <span class="driver-role-pill">VERIFIED DRIVER ACCOUNT</span>
        </div>
        <button class="secondary driver-logout" onclick="logoutUser()">LOG OUT</button>
      </section>
      <section class="driver-stat-grid" aria-label="Your trip summary">
        <article class="driver-stat"><span>Today's Trips</span><strong id="driverTodayTrips">—</strong><small>Scheduled for today</small></article>
        <article class="driver-stat"><span>Needs Your Action</span><strong id="driverActionTrips">—</strong><small>Accept or update status</small></article>
        <article class="driver-stat"><span>Completed Trips</span><strong id="driverCompletedTrips">—</strong><small>All assigned history</small></article>
        <article class="driver-stat"><span>Total Assigned</span><strong id="driverTotalTrips">—</strong><small>Your trip list</small></article>
      </section>
      <section class="card driver-tools" id="driverToolsSection">
        <div><p class="eyebrow">ON THE ROAD</p><h3>Driver tools</h3><p class="muted">Open your trip list, refresh new assignments or contact a guest directly from a booking.</p></div>
        <button type="button" onclick="loadDriverBookings()">REFRESH MY TRIPS</button>
      </section>
      <section class="card driver-bookings-section" id="driverTripsSection">
        <div class="topline"><div><p class="eyebrow">YOUR SCHEDULE</p><h3>My Assigned Trips</h3></div><span class="driver-live-label"><i></i> LIVE ACCOUNT DATA</span></div>
        <nav class="driver-filter-bar" aria-label="Filter your trips">
          <button type="button" class="driver-filter is-active" data-driver-filter="all" aria-pressed="true" onclick="setDriverBookingFilter('all')">ALL TRIPS</button>
          <button type="button" class="driver-filter" data-driver-filter="today" aria-pressed="false" onclick="setDriverBookingFilter('today')">TODAY</button>
          <button type="button" class="driver-filter" data-driver-filter="upcoming" aria-pressed="false" onclick="setDriverBookingFilter('upcoming')">UPCOMING</button>
          <button type="button" class="driver-filter" data-driver-filter="completed" aria-pressed="false" onclick="setDriverBookingFilter('completed')">COMPLETED</button>
        </nav>
        <div id="driverBookings" aria-live="polite">Loading your trips...</div>
      </section>
      <p class="driver-footer">YESBOSS Luxury Transport LLC · Professional service, every journey.</p>
    </main>
  `;
  buildDriverCategoryTiles();
  setupBookingNotifications();
  await loadDriverBookings();
}

function buildDriverCategoryTiles() {
  const main = document.querySelector("main.driver-workspace");
  const stats = main?.querySelector(".driver-stat-grid");
  if (!main || !stats || document.getElementById("driverCategoryHub")) return;
  const hub = document.createElement("section");
  hub.id = "driverCategoryHub";
  hub.className = "yb-dashboard-hub";
  hub.innerHTML = `
    <div class="yb-hub-heading"><div><p class="yb-hub-eyebrow">YOUR DRIVER WORKSPACE</p><h2>Quick Access</h2><p class="muted">Choose what you need to do.</p></div></div>
    <div class="yb-category-grid">
      <button type="button" class="yb-category-tile" data-driver-open="driverTripsSection"><span class="yb-category-icon">▤</span><span class="yb-category-title">My Assigned Trips</span><span class="yb-category-subtitle">View bookings, pickup details and update trip status.</span><span class="yb-category-open">OPEN TRIPS →</span></button>
      <button type="button" class="yb-category-tile" data-driver-open="driverToolsSection"><span class="yb-category-icon">⌖</span><span class="yb-category-title">Driver Tools</span><span class="yb-category-subtitle">Refresh assignments and access your on-road tools.</span><span class="yb-category-open">OPEN TOOLS →</span></button>
    </div>`;
  stats.insertAdjacentElement("afterend", hub);
  const sections = ["driverTripsSection","driverToolsSection"].map(id=>document.getElementById(id)).filter(Boolean);
  sections.forEach(section=>section.hidden=true);
  hub.querySelectorAll("[data-driver-open]").forEach(button=>button.addEventListener("click",()=>{
    const target=document.getElementById(button.dataset.driverOpen);
    sections.forEach(section=>section.hidden=section!==target);
    target?.scrollIntoView({behavior:"smooth",block:"start"});
  }));
  if(!document.getElementById("ybDriverCategoryStyles")){
    const style=document.createElement("style");style.id="ybDriverCategoryStyles";
    style.textContent=".yb-dashboard-hub{background:#121e29;border:1px solid #8e7448;border-radius:16px;padding:16px;margin:14px 0 20px}.yb-hub-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}.yb-hub-heading h2{margin:4px 0;color:#e4c27b}.yb-hub-eyebrow{margin:0;color:#e4c27b;font-size:11px;letter-spacing:1.5px;font-weight:700}.yb-category-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:12px}.yb-category-tile{display:flex;flex-direction:column;align-items:flex-start;text-align:left;gap:7px;min-height:140px;padding:14px;background:linear-gradient(145deg,#223342,#17232e);border:1px solid #74613f;border-radius:13px;color:#fff}.yb-category-icon{font-size:24px;color:#e4c27b}.yb-category-title{font-size:15px;font-weight:700;color:#f5dfb1}.yb-category-subtitle{font-size:12px;line-height:1.4;color:#c3cbd1;font-weight:400}.yb-category-open{margin-top:auto;font-size:10px;letter-spacing:.8px;color:#e4c27b}#driverToolsSection[hidden],#driverTripsSection[hidden]{display:none!important}@media(max-width:390px){.yb-category-grid{gap:8px}.yb-category-tile{padding:11px;min-height:136px}.yb-category-title{font-size:13px}.yb-category-subtitle{font-size:11px}}";
    document.head.appendChild(style);
  }
}

function renderNavigationLinks(location) {
  const address = String(location || "").trim();
  if (!address) return '<span class="muted">Location unavailable</span>';
  const query = encodeURIComponent(address);
  const googleUrl = "https://www.google.com/maps/search/?api=1&query=" + query;
  const wazeUrl = "https://waze.com/ul?q=" + query + "&navigate=yes";
  return '<div class="booking-navigation-links">' +
    '<a class="secondary" href="' + escapeText(googleUrl) + '" target="_blank" rel="noopener noreferrer">GOOGLE MAPS</a> ' +
    '<a class="secondary" href="' + escapeText(wazeUrl) + '" target="_blank" rel="noopener noreferrer">WAZE</a>' +
    '</div>';
}

function renderTripRouteLink(pickup, dropoff) {
  const origin = String(pickup || "").trim();
  const destination = String(dropoff || "").trim();
  if (!origin || !destination) return "";
  const routeUrl = "https://www.google.com/maps/dir/?api=1&origin=" +
    encodeURIComponent(origin) + "&destination=" + encodeURIComponent(destination) +
    "&travelmode=driving";
  return '<div class="booking-navigation-links"><a class="secondary" href="' +
    escapeText(routeUrl) + '" target="_blank" rel="noopener noreferrer">NAVIGATE FULL TRIP · ETA IN MAPS ↗</a></div>';
}

async function updateDriverTripSummary(bookings) {
  const rows = Array.isArray(bookings) ? bookings : [];
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dubai", year: "numeric", month: "2-digit", day: "2-digit"
  }).format(new Date());
  const set = (id, value) => {
    const node = document.getElementById(id);
    if (node) node.textContent = String(value);
  };
  set("driverTodayTrips", rows.filter(item => item.booking_date === today).length);
  set("driverActionTrips", rows.filter(item => ["assigned","accepted","arrived","guest_received"].includes(String(item.status || "").toLowerCase())).length);
  set("driverCompletedTrips", rows.filter(item => String(item.status || "").toLowerCase() === "completed").length);
  set("driverTotalTrips", rows.length);
}

function setDriverBookingFilter(filter) {
  const allowed = ["all","today","upcoming","completed"];
  if (!allowed.includes(filter)) return;
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dubai", year: "numeric", month: "2-digit", day: "2-digit"
  }).format(new Date());
  document.querySelectorAll("[data-driver-filter]").forEach(button => {
    const active = button.dataset.driverFilter === filter;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", active ? "true" : "false");
  });
  const cards = document.querySelectorAll("#driverBookings .driver-booking-card");
  cards.forEach(card => {
    const status = String(card.dataset.status || "").toLowerCase();
    const date = String(card.dataset.date || "");
    const visible = filter === "all" ||
      (filter === "today" && date === today) ||
      (filter === "upcoming" && date >= today && !["completed","rejected","cancelled"].includes(status)) ||
      (filter === "completed" && status === "completed");
    card.hidden = !visible;
  });
  const empty = document.getElementById("driverFilterEmpty");
  if (empty) empty.hidden = [...cards].some(card => !card.hidden);
}

async function loadDriverBookings() {
  const container = document.getElementById("driverBookings");
  if (!container || !currentUser) return;
  container.innerHTML = '<div class="driver-loading"><span class="driver-spinner"></span><span>Loading your assigned trips…</span></div>';
  const loadAllAssignedBookings = async () => {
    const pageSize = 250;
    const maxRows = 10000;
    const rows = [];
    for (let offset = 0; offset < maxRows; offset += pageSize) {
      const { data: page, error } = await db.from("bookings")
        .select("*")
        .eq("assigned_driver", currentUser.id)
        .order("booking_date", { ascending: true })
        .order("id", { ascending: true })
        .range(offset, offset + pageSize - 1);
      if (error) throw error;
      rows.push(...(page || []));
      if (!page || page.length < pageSize) return rows;
    }
    const { data: overflow, error: overflowError } = await db.from("bookings")
      .select("id")
      .eq("assigned_driver", currentUser.id)
      .order("booking_date", { ascending: true })
      .order("id", { ascending: true })
      .range(maxRows, maxRows);
    if (overflowError) throw overflowError;
    if (overflow?.length) throw new Error("Your trip history exceeds the 10,000-record safety limit. Please contact YESBOSS support.");
    return rows;
  };

  return loadAllAssignedBookings()
    .then(async data => {
      updateDriverTripSummary(data || []);
      if (!data || data.length === 0) {
        container.innerHTML = '<div class="driver-empty"><span class="driver-empty-icon">✦</span><h3>No trips assigned yet</h3><p>Your new YESBOSS assignments will appear here. Keep notifications enabled and refresh this page when needed.</p></div>';
        return;
      }
      container.innerHTML = data.map(booking => `
    <article class="driver-booking-card" data-booking-id="${escapeText(booking.id)}" data-date="${escapeText(booking.booking_date || "")}" data-status="${escapeText(String(booking.status || "").toLowerCase())}">
      <div class="driver-booking-topline"><div><p class="eyebrow">TRIP REFERENCE</p><h3>${escapeText(booking.booking_reference || "YESBOSS TRIP")}</h3></div><span class="booking-status-chip status-${escapeText(String(booking.status || "pending").toLowerCase())}">${escapeText(String(booking.status || "pending").replaceAll("_"," "))}</span></div>

      <p><strong>Guest:</strong>
        ${escapeText(booking.guest_name || booking.customer_name || "")}
      </p>

      <p><strong>Guest contact:</strong>
        ${booking.guest_phone ? '<a class="driver-call-link" href="tel:' + escapeText(String(booking.guest_phone).replace(/[^+0-9]/g, "")) + '">CALL GUEST · ' + escapeText(booking.guest_phone) + '</a>' : '<span class="muted">Not provided</span>'}
      </p>

      <p><strong>Trip:</strong>
        ${escapeText(booking.trip_type || "")}
      </p>

      <p><strong>Pickup:</strong>
        ${escapeText(booking.pickup_location || "")}
      </p>
      ${renderNavigationLinks(booking.pickup_location)}

      <p><strong>Drop-off:</strong>
        ${escapeText(booking.dropoff_location || "")}
      </p>
      ${renderNavigationLinks(booking.dropoff_location)}
      ${renderTripRouteLink(booking.pickup_location, booking.dropoff_location)}

      <p><strong>Date:</strong>
        ${escapeText(booking.booking_date || "")}
      </p>

      <p><strong>Time:</strong>
        ${escapeText(booking.pickup_time || "")}
      </p>

      <p><strong>Flight:</strong>
        ${escapeText(booking.flight_number || "N/A")}
      </p>
      <div class="yb-driver-trip-facts">
        <span><small>PASSENGERS</small><strong>${Number.isInteger(Number(booking.passenger_count)) ? Number(booking.passenger_count) : 1}</strong></span>
        <span><small>REQUIRED VEHICLE</small><strong>${escapeText(booking.required_vehicle_type || "Sedan")}</strong></span>
      </div>
      ${renderYesbossBookingServiceDetails(booking.special_instructions)}


      <p><strong>Status:</strong>
        <span class="status">${escapeText(booking.status || "")}</span>
      </p>

      <details class="driver-lazy-panel" data-lazy-kind="activity" data-booking-id="${escapeText(booking.id)}">
        <summary>Booking Activity · Open to view</summary>
        <div id="driverActivity-${escapeText(booking.id)}" class="muted">Open this panel to load activity.</div>
      </details>

      <details class="driver-lazy-panel photo-panel" data-lazy-kind="photos" data-booking-id="${escapeText(booking.id)}">
        <summary>Trip Photo Evidence · Open to view</summary>
        <p class="muted">${booking.trip_type === "departure" ? "Upload a clear photo of the hotel pickup / meeting point." : "Upload a clear photo of the airport terminal / meeting point."}</p>
        <input id="photoFile-${escapeText(booking.id)}" type="file" accept="image/jpeg,image/png,image/webp" capture="environment">
        <button type="button" onclick="uploadBookingPhoto('${escapeText(booking.id)}')">UPLOAD TRIP PHOTO</button>
        <p class="message" id="photoMessage-${escapeText(booking.id)}"></p>
        <div id="photoList-${escapeText(booking.id)}" class="muted">Open this panel to load uploaded photos.</div>
      </details>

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
    </article>
  `).join("") + '<p id="driverFilterEmpty" class="driver-empty" hidden>No trips match this filter.</p>';
      setDriverBookingFilter("all");

      container.querySelectorAll(".driver-lazy-panel").forEach(panel => {
        panel.addEventListener("toggle", () => {
          if (!panel.open || panel.dataset.loaded === "true") return;
          panel.dataset.loaded = "true";
          const bookingId = panel.dataset.bookingId;
          const targetId = (panel.dataset.lazyKind === "activity" ? "driverActivity-" : "photoList-") + bookingId;
          const loadResult = panel.dataset.lazyKind === "activity"
            ? loadBookingActivity(bookingId, targetId)
            : loadBookingPhotoGallery(bookingId, targetId);
          Promise.resolve(loadResult).then(loaded => {
            if (loaded === false) {
              panel.dataset.loaded = "false";
              const target = document.getElementById(targetId);
              if (target) target.textContent += " Close and reopen this panel to retry.";
            }
          }).catch(error => {
            console.warn("YESBOSS lazy trip evidence load:", error);
            panel.dataset.loaded = "false";
            const target = document.getElementById(targetId);
            if (target) target.textContent = "Could not load this section. Close and reopen this panel to retry.";
          });
        });
      });
    })
    .catch(error => {
      console.error("YESBOSS driver trip list failed:", error);
      if (container) container.textContent = "Could not load trips. Please refresh and try again.";
    });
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
    return false;
  }

  if (!events || events.length === 0) {
    target.textContent = "No activity recorded for this booking yet.";
    return true;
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
  return true;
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
  if (!["driver", "admin", "manager"].includes(role)) {
    if (message) message.textContent = "Only assigned drivers and active Admin/Manager accounts can upload trip photos.";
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
    return false;
  }

  if (!data || data.length === 0) {
    target.textContent = "No trip photos uploaded yet.";
    return true;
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
  return true;
}

const yesbossDriverActionsInProgress = new Set();

async function driverBookingAction(bookingId, action) {
  const messages = {
    accepted: "Accepting booking...",
    rejected: "Rejecting booking...",
    arrived: "Updating arrival status...",
    guest_received: "Updating guest received status...",
    completed: "Completing booking..."
  };
  const allowedActions = new Set(Object.keys(messages));
  const key = String(bookingId || "");
  if (!currentUser || !key || !allowedActions.has(action) || yesbossDriverActionsInProgress.has(key)) return;
  if (!confirm("Are you sure you want to " + action.replace("_", " ") + "?")) return;

  const container = document.getElementById("driverBookings");
  const card = container?.querySelector('.driver-booking-card [onclick*="' + key + '"]')?.closest(".driver-booking-card");
  const status = document.createElement("p");
  status.className = "message driver-action-status";
  status.setAttribute("role","status");
  status.textContent = messages[action] || "Updating booking...";
  if (card) {
    const oldStatus = card.querySelector(".driver-action-status");
    oldStatus?.remove();
    card.appendChild(status);
    card.querySelectorAll('button[onclick*="driverBookingAction"]').forEach(button => {
      button.disabled = true;
      button.setAttribute("aria-busy","true");
    });
  }

  yesbossDriverActionsInProgress.add(key);
  try {
    const { data, error } = await db.rpc("yesboss_driver_update", {
      p_booking_id: bookingId,
      p_action: action
    });
    if (error) throw error;
    if (status.isConnected) status.textContent = data || "Booking updated successfully.";
    await loadDriverBookings();
  } catch (error) {
    console.error("YESBOSS driver booking action:",error);
    if (status.isConnected) status.textContent = "Could not update this trip. Check your connection and refresh before trying again.";
    else alert("Booking update failed. Please refresh your trips before retrying.");
    await loadDriverBookings();
  } finally {
    yesbossDriverActionsInProgress.delete(key);
    if (card?.isConnected) card.querySelectorAll('button[onclick*="driverBookingAction"]').forEach(button => {
      button.disabled = false;
      button.removeAttribute("aria-busy");
    });
  }
}

function renderYesbossBookingServiceDetails(instructions) {
  const lines=String(instructions||"").split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
  const labels=[
    ["Service type:","Booking service"],["Service price:","Service price"],
    ["YESBOSS service package:","Selected package"],["Package price:","Package price"],
    ["Requested extras:","Optional extras"],["Extra pricing:","Extras price"],
    ["Requested chauffeur duration:","Chauffeur duration"],["Flight number:","Flight number"],
    ["Corporate reference:","Corporate reference"],["Vehicle model:","Vehicle model"],["Vehicle plate:","Vehicle plate"],
    ["Return date:","Return date"],["Return pickup time:","Return time"],
    ["Preferred vehicle:","Vehicle preference"]
  ];
  const rows=[];
  for(const line of lines){
    const match=labels.find(([prefix])=>line.startsWith(prefix));
    if(match)rows.push('<div class="yb-booking-service-line"><span>'+escapeText(match[1])+'</span><strong>'+escapeText(line.slice(match[0].length).trim())+'</strong></div>');
    else if(line.startsWith("Additional stops:"))rows.push('<div class="yb-booking-service-line"><span>Additional stops</span><strong>'+escapeText(line.slice(17).trim())+'</strong></div>');
    else if(line)rows.push('<div class="yb-booking-service-line"><span>Instructions</span><strong>'+escapeText(line)+'</strong></div>');
  }
  return rows.length?'<section class="yb-booking-service-details"><h4>Service & Package Details</h4>'+rows.join("")+'</section>':'<p class="muted">No additional service details.</p>';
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
      ${renderNavigationLinks(booking.pickup_location)}

      <p><strong>Drop-off:</strong>
        ${escapeText(booking.dropoff_location || "N/A")}
      </p>
      ${renderNavigationLinks(booking.dropoff_location)}
      ${renderTripRouteLink(booking.pickup_location, booking.dropoff_location)}

      <p><strong>Flight:</strong>
        ${escapeText(booking.flight_number || "N/A")}
      </p>

      <p><strong>Date:</strong>
        ${escapeText(booking.booking_date || "N/A")}
      </p>

      <p><strong>Pickup Time:</strong>
        ${escapeText(booking.pickup_time || "N/A")}
      </p>

      <p><strong>Status:</strong>
        ${escapeText(booking.status || "N/A")}
      </p>
      ${renderYesbossBookingServiceDetails(booking.special_instructions)}


      <div id="officeBookingPhotos" class="card">
        <h3>Booking Photo Evidence</h3>
        <p class="muted">Loading uploaded photos...</p>
      </div>

      <div class="card">
        <h3>Booking Activity Log</h3>
        <div id="officeBookingActivity" class="muted">Loading activity...</div>
      </div>

      <button onclick="editBooking('${escapeText(booking.id)}')">
        EDIT BOOKING
      </button>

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
  if (!currentUser || !["admin", "manager"].includes(
    String(currentProfile?.role || "").toLowerCase()
  )) {
    alert("Only authorized office accounts can cancel bookings.");
    return;
  }

  const confirmed = confirm(
    "Are you sure you want to cancel this booking? This action will change its status to Cancelled."
  );

  if (!confirmed) return;

  const { error } = await db
    .from("bookings")
    .update({ status: "cancelled" })
    .eq("id", bookingId)
    .not("status", "in", '("completed","cancelled")');

  if (error) {
    alert("Cancellation failed: " + error.message);
    return;
  }

  await refreshDashboard();
  await showBookingDetails(bookingId);
  alert("Booking cancelled successfully.");
}

async function editBooking(bookingId) {
  if (!isYesbossOffice()) { alert("Office access required."); return; }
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
      updateBooking(event, booking.id, booking.assigned_driver, booking.status);
    });

  container.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function updateBooking(event, bookingId, oldDriverId, oldStatus) {
  event.preventDefault();

  const button = document.getElementById("updateBookingButton");
  const message = document.getElementById("editBookingMessage");

  if (!currentUser) {
    message.textContent = "Please sign in again.";
    return;
  }

  const role = String(currentProfile?.role || "").toLowerCase();
  if (!["admin", "manager"].includes(role) || currentProfile?.is_active !== true) {
    message.textContent = "Only active Admin or Manager accounts can edit bookings.";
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
  const driverId = document.getElementById("editAssignedDriver").value;

  if (!guestName || !pickup || !dropoff || !bookingDate || !pickupTime) {
    message.textContent = "Please complete all required fields.";
    return;
  }

  if (!["arrival", "departure"].includes(tripType)) {
    message.textContent = "Please select a valid trip type.";
    return;
  }

  const validDriver = !driverId || activeDrivers.some(driver => driver.id === driverId);
  if (!validDriver) {
    message.textContent = "Please select a valid active driver.";
    return;
  }

  const driverChanged = driverId !== (oldDriverId || "");
  const currentStatus = String(oldStatus || "").toLowerCase();

  if (driverChanged && ["completed", "cancelled"].includes(currentStatus)) {
    message.textContent = "A completed or cancelled booking cannot be reassigned.";
    return;
  }

  const updateData = {
    customer_name: guestName,
    guest_name: guestName,
    guest_phone: guestPhone || null,
    trip_type: tripType,
    pickup_location: pickup,
    dropoff_location: dropoff,
    flight_number: flight || null,
    booking_date: bookingDate,
    pickup_time: pickupTime,
    assigned_driver: driverId || null
  };

  button.disabled = true;
  button.textContent = "SAVING...";
  message.textContent = "Validating driver, vehicle documents, shift and schedule...";

  try {
    const { data, error } = await db.rpc("yesboss_update_booking_office", {
      p_booking_id: bookingId,
      p_booking: updateData
    });

    if (error) throw error;
    if (!data || data.ok !== true) {
      throw new Error(data?.message || "The booking update was not confirmed.");
    }

    message.textContent = "Booking updated successfully.";
    await refreshDashboard();
    await showBookingDetails(bookingId);

  } catch (error) {
    message.textContent = "Update Error: " + (error.message || String(error));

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
  if (window.YesbossPush?.deactivatePushNotifications && currentUser?.id) {
    try {
      const pushCleanupSucceeded = await window.YesbossPush.deactivatePushNotifications(db, currentUser.id);
      if (pushCleanupSucceeded === false) {
        alert("Secure notification cleanup could not finish. Check your internet connection and retry logout before switching accounts.");
        return;
      }
    } catch (pushCleanupError) {
      console.warn("YESBOSS push cleanup skipped:", pushCleanupError?.message || pushCleanupError);
      alert("Secure notification cleanup could not finish. Check your internet connection and retry logout before switching accounts.");
      return;
    }
  }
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
  const fileInput = document.getElementById("vehicleImageFile");
  if (fileInput) fileInput.value = "";
  renderVehiclePhotoPreview("");
}
function safeVehicleImageUrl(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  try { const parsed = new URL(raw); return parsed.protocol === "https:" ? parsed.href : ""; }
  catch (_) { return ""; }
}
function renderVehiclePhotoPreview(value) {
  const preview = document.getElementById("vehiclePhotoPreview");
  if (!preview) return;
  const url = safeVehicleImageUrl(value);
  preview.hidden = !url;
  preview.innerHTML = url
    ? '<img src="' + escapeText(url) + '" alt="Vehicle photo preview" loading="lazy" referrerpolicy="no-referrer"><span>Vehicle photo preview</span>'
    : "";
}
async function loadVehicles() {
  if (!isYesbossOffice()) return;

  const rows = document.getElementById("vehicleRows");
  const message = document.getElementById("vehicleMessage");
  const driverSelect = document.getElementById("vehicleDriver");
  if (!rows) return;
  if (message) message.textContent = "Loading vehicles...";
  const [vehicleResult, driverResult] = await Promise.all([
    db.from("vehicles").select("id, driver_id, make_model, plate_number, vehicle_type, color, status, image_url, ownership_type, owner_name, registration_expiry, insurance_expiry, insurance_provider, fuel_card_reference, salik_tag_reference, created_at").order("created_at", { ascending: false }),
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
    rows.innerHTML = '<tr><td colspan="7">' + escapeText(vehicleResult.error.message) + '</td></tr>';
    if (message) message.textContent = "Could not load vehicles.";
    return;
  }
  const vehicles = vehicleResult.data || [];
  const activeCount = vehicles.filter(v => String(v.status || "active").toLowerCase() === "active").length;
  const assignedCount = vehicles.filter(v => !!v.driver_id).length;
  const setFleetValue = (id, value) => { const node = document.getElementById(id); if (node) node.textContent = String(value); };
  setFleetValue("fleetTotal", vehicles.length);
  setFleetValue("fleetActive", activeCount);
  setFleetValue("fleetInactive", vehicles.length - activeCount);
  setFleetValue("fleetAssigned", assignedCount);
  const fleetCards = document.getElementById("fleetVehicleCards");
  if (fleetCards) {
    const todayDubaiParts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Dubai", year: "numeric", month: "2-digit", day: "2-digit"
    }).formatToParts(new Date());
    const todayDubaiPart = type => todayDubaiParts.find(item => item.type === type)?.value || "";
    const todayDubai = todayDubaiPart("year") + "-" + todayDubaiPart("month") + "-" + todayDubaiPart("day");
    fleetCards.innerHTML = vehicles.length ? vehicles.map(v => {
      const driver = activeDrivers.find(d => d.id === v.driver_id);
      const photo = safeVehicleImageUrl(v.image_url);
      const active = String(v.status || "active").toLowerCase() === "active";
      const registrationStatus = v.registration_expiry && v.registration_expiry < todayDubai ? " · EXPIRED" : "";
      const insuranceStatus = v.insurance_expiry && v.insurance_expiry < todayDubai ? " · EXPIRED" : "";
      return '<article class="fleet-vehicle-card">' +
        '<div class="fleet-vehicle-image">' +
          (photo ? '<img src="' + escapeText(photo) + '" alt="' + escapeText(decodeVehicleMakeModel(v.make_model)) + '" loading="lazy" referrerpolicy="no-referrer">' : '<div class="fleet-vehicle-placeholder"><span>YESBOSS</span><strong>' + escapeText(decodeVehicleMakeModel(v.make_model) || "VEHICLE") + '</strong></div>') +
          '<span class="fleet-status ' + (active ? 'is-active' : 'is-inactive') + '">' + (active ? 'ACTIVE' : 'INACTIVE') + '</span>' +
        '</div><div class="fleet-vehicle-content"><h4>' + escapeText(decodeVehicleMakeModel(v.make_model)) + '</h4>' +
        '<p class="fleet-plate">' + escapeText(v.plate_number || "Plate not set") + '</p>' +
        '<div class="fleet-vehicle-meta"><span>' + escapeText(v.vehicle_type || "Sedan") + '</span><span>' + escapeText(v.color || "Black") + '</span><span>' + escapeText((v.ownership_type || "company").replace("_", " ").toUpperCase()) + '</span></div>' +
        '<p class="muted">Registration expiry: ' + escapeText(v.registration_expiry || "Not recorded") + escapeText(registrationStatus) + ' · Insurance expiry: ' + escapeText(v.insurance_expiry || "Not recorded") + escapeText(insuranceStatus) + '</p>' +
        '<p class="muted">Owner: ' + escapeText(v.owner_name || "Not recorded") + ' · Insurer: ' + escapeText(v.insurance_provider || "Not recorded") + '</p>' +
        '<p class="muted">Fuel card: ' + escapeText(v.fuel_card_reference || "Not recorded") + ' · Salik: ' + escapeText(v.salik_tag_reference || "Not recorded") + '</p>' +
        '<p class="fleet-driver-label">DRIVER</p><strong class="fleet-driver-name">' + escapeText(driver?.full_name || (v.driver_id ? "Assigned driver" : "Unassigned")) + '</strong>' +
        '<button type="button" class="secondary fleet-edit-button" data-fleet-edit="' + escapeText(v.id) + '">EDIT VEHICLE</button></div></article>';
    }).join("") : '<div class="fleet-empty">No vehicles in the fleet yet. Add the first vehicle below.</div>';
  }
  if (!vehicles.length) rows.innerHTML = '<tr><td colspan="7">No vehicles added yet.</td></tr>';
  else rows.innerHTML = vehicles.map(v => {
    const driver = activeDrivers.find(d => d.id === v.driver_id);
    const photo = safeVehicleImageUrl(v.image_url);
    return '<tr><td><div class="vehicle-table-cell">' +
      (photo ? '<img class="vehicle-thumb" src="' + escapeText(photo) + '" alt="' + escapeText(decodeVehicleMakeModel(v.make_model)) + '" loading="lazy" referrerpolicy="no-referrer">' : '<div class="vehicle-thumb vehicle-thumb-empty" aria-label="No vehicle photo">CAR</div>') +
      '<strong>' + escapeText(decodeVehicleMakeModel(v.make_model)) + '</strong></div>' +
      '</td><td>' + escapeText(v.vehicle_type || "Sedan") +
      '</td><td>' + escapeText(v.color || "Black") +
      '</td><td>' + escapeText(v.plate_number || "") +
      '</td><td>' + escapeText(driver?.full_name || (v.driver_id || "Unassigned")) +
      '</td><td>' + escapeText((v.status || "active").toUpperCase()) +
      '</td><td><button type="button" data-vehicle-edit="' + escapeText(v.id) + '">EDIT</button>' +
      '<button type="button" class="secondary" data-vehicle-remove="' + escapeText(v.id) + '">REMOVE</button></td></tr>';
  }).join("");
  fleetCards?.querySelectorAll("[data-fleet-edit]").forEach(button => button.addEventListener("click", () => editVehicle(button.dataset.fleetEdit)));
  rows.querySelectorAll("[data-vehicle-edit]").forEach(button => button.addEventListener("click", () => editVehicle(button.dataset.vehicleEdit)));
  rows.querySelectorAll("[data-vehicle-remove]").forEach(button => button.addEventListener("click", () => removeVehicle(button.dataset.vehicleRemove)));
  if (message && !driverResult.error) message.textContent = vehicles.length + " vehicle(s) loaded.";
}
async function editVehicle(vehicleId) {

  if (!isYesbossOffice()) { alert("Office access required."); return; }
  const { data, error } = await db.from("vehicles")
    .select("id, driver_id, make_model, plate_number, vehicle_type, color, status, image_url, ownership_type, owner_name, registration_expiry, insurance_expiry, insurance_provider, fuel_card_reference, salik_tag_reference").eq("id", vehicleId).single();
  if (error || !data) { alert("Could not open vehicle: " + (error?.message || "Not found")); return; }
  document.getElementById("vehicleRecordId").value = data.id;
  document.getElementById("vehicleMakeModel").value = decodeVehicleMakeModel(data.make_model);
  document.getElementById("vehiclePlate").value = data.plate_number || "";
  document.getElementById("vehicleType").value = data.vehicle_type || "Sedan";
  document.getElementById("vehicleColor").value = data.color || "Black";
  document.getElementById("vehicleOwnershipType").value = data.ownership_type || "company";
  document.getElementById("vehicleOwnerName").value = data.owner_name || "";
  document.getElementById("vehicleRegistrationExpiry").value = data.registration_expiry || "";
  document.getElementById("vehicleInsuranceExpiry").value = data.insurance_expiry || "";
  document.getElementById("vehicleInsuranceProvider").value = data.insurance_provider || "";
  document.getElementById("vehicleFuelCardReference").value = data.fuel_card_reference || "";
  document.getElementById("vehicleSalikTagReference").value = data.salik_tag_reference || "";
  document.getElementById("vehicleImageUrl").value = data.image_url || "";
  const fileInput = document.getElementById("vehicleImageFile");
  if (fileInput) fileInput.value = "";
  renderVehiclePhotoPreview(data.image_url || "");
  document.getElementById("vehicleStatus").value = data.status || "active";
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
  const plate = document.getElementById("vehiclePlate").value.trim();
  const vehicleType = document.getElementById("vehicleType").value;
  const color = document.getElementById("vehicleColor").value.trim();
  const imageUrlInput = document.getElementById("vehicleImageUrl").value.trim();
  const selectedPhoto = document.getElementById("vehicleImageFile")?.files?.[0] || null;
  const imageUrl = safeVehicleImageUrl(imageUrlInput);
  const status = document.getElementById("vehicleStatus").value;
  const driverId = document.getElementById("vehicleDriver").value || null;
  const ownershipType = document.getElementById("vehicleOwnershipType").value;
  const ownerName = document.getElementById("vehicleOwnerName").value.trim() || null;
  const registrationExpiry = document.getElementById("vehicleRegistrationExpiry").value || null;
  const insuranceExpiry = document.getElementById("vehicleInsuranceExpiry").value || null;
  const insuranceProvider = document.getElementById("vehicleInsuranceProvider").value.trim() || null;
  const fuelCardReference = document.getElementById("vehicleFuelCardReference").value.trim() || null;
  const salikTagReference = document.getElementById("vehicleSalikTagReference").value.trim() || null;
  if (!makeModel || !plate) { msg.textContent = "Please enter Make / Model and Plate Number."; return; }
  if (!color) { msg.textContent = "Please enter vehicle color."; return; }
  if (imageUrlInput && !imageUrl) { msg.textContent = "Vehicle photo URL must use HTTPS."; return; }
  if (selectedPhoto && (!["image/jpeg","image/png","image/webp"].includes(selectedPhoto.type) || selectedPhoto.size > 5 * 1024 * 1024)) {
    msg.textContent = "Choose a JPG, PNG or WEBP photo up to 5 MB."; return;
  }
  if (driverId && !activeDrivers.some(d => d.id === driverId)) { msg.textContent = "Select an active driver from the list."; return; }
  button.disabled = true;
  msg.textContent = "Saving vehicle...";
  try {
    const payload = {
      driver_id: driverId, make_model: makeModel, plate_number: plate, vehicle_type: vehicleType,
      color, status, ownership_type: ownershipType, owner_name: ownerName,
      registration_expiry: registrationExpiry, insurance_expiry: insuranceExpiry,
      insurance_provider: insuranceProvider, fuel_card_reference: fuelCardReference,
      salik_tag_reference: salikTagReference,
      ...(selectedPhoto ? {} : { image_url: imageUrl || null })
    };
    let vehicleId = recordId;
    if (recordId) {
      const result = await db.from("vehicles").update(payload).eq("id", recordId).select("id").single();
      if (result.error) throw result.error;
      vehicleId = result.data.id;
    } else {
      const result = await db.from("vehicles").insert(payload).select("id").single();
      if (result.error) throw result.error;
      vehicleId = result.data.id;
    }
    if (selectedPhoto) {
      msg.textContent = "Uploading vehicle photo...";
      const extension = selectedPhoto.type === "image/png" ? "png" : selectedPhoto.type === "image/webp" ? "webp" : "jpg";
      const storagePath = "fleet/" + vehicleId + "/" + Date.now() + "-" + Math.random().toString(36).slice(2,8) + "." + extension;
      const upload = await db.storage.from("vehicle-photos").upload(storagePath, selectedPhoto, {
        cacheControl: "3600", contentType: selectedPhoto.type, upsert: false
      });
      if (upload.error) {
        if (!recordId) {
          const rollback = await db.from("vehicles").delete().eq("id", vehicleId);
          if (rollback.error) console.warn("Vehicle record rollback warning:", rollback.error.message);
        }
        throw upload.error;
      }
      const publicUrl = db.storage.from("vehicle-photos").getPublicUrl(storagePath).data.publicUrl;
      const photoUpdate = await db.from("vehicles").update({ image_url: publicUrl }).eq("id", vehicleId);
      if (photoUpdate.error) {
        const cleanup = await db.storage.from("vehicle-photos").remove([storagePath]);
        if (cleanup.error) console.warn("Vehicle photo cleanup warning:", cleanup.error.message);
        if (!recordId) {
          const rollback = await db.from("vehicles").delete().eq("id", vehicleId);
          if (rollback.error) console.warn("Vehicle record rollback warning:", rollback.error.message);
        }
        throw photoUpdate.error;
      }
    }
    msg.textContent = recordId ? "Vehicle updated successfully." : "Vehicle added successfully.";
    resetVehicleForm();
    await loadVehicles();
  } catch (error) {
    msg.textContent = "Vehicle save error: " + (error?.message || "Unexpected error");
  } finally {
    button.disabled = false;
    if (button.isConnected) button.textContent = recordId ? "UPDATE VEHICLE" : "SAVE VEHICLE";
  }
}
async function removeVehicle(vehicleId) {

  if (!isYesbossOffice()) { alert("Office access required."); return; }
  const { data: vehicle, error: vehicleError } = await db.from("vehicles")
    .select("id, driver_id, image_url").eq("id", vehicleId).single();
  if (vehicleError || !vehicle) { alert("Could not verify vehicle: " + (vehicleError?.message || "Not found")); return; }
  // Check by the stored driver UUID, not the active-driver dropdown.
  // An inactive driver can still own an unfinished booking.
  if (vehicle.driver_id) {
    const active = await db.from("bookings").select("id", {count:"exact", head:true})
      .eq("assigned_driver", vehicle.driver_id).not("status", "in", '("completed","cancelled")');
    if (active.error) { alert("Safety check failed; vehicle was not removed: " + active.error.message); return; }
    if ((active.count || 0) > 0) { alert("This driver has active bookings. Reassign or complete them before removing this vehicle."); return; }
  }
  if (!confirm("Remove this vehicle record? This cannot be undone.")) return;
  const { error } = await db.from("vehicles").delete().eq("id", vehicleId);
  if (error) { alert("Vehicle removal failed: " + error.message); return; }
  const photoUrl = safeVehicleImageUrl(vehicle.image_url);
  if (photoUrl) {
    try {
      const photoPath = new URL(photoUrl).pathname;
      const bucketPrefix = "/storage/v1/object/public/vehicle-photos/";
      if (photoPath.startsWith(bucketPrefix)) {
        const storagePath = decodeURIComponent(photoPath.slice(bucketPrefix.length));
        const cleanup = await db.storage.from("vehicle-photos").remove([storagePath]);
        if (cleanup.error) console.warn("Vehicle photo cleanup warning:", cleanup.error.message);
      }
    } catch (cleanupError) {
      console.warn("Vehicle photo cleanup warning:", cleanupError?.message || cleanupError);
    }
  }
  await loadVehicles();
  alert("Vehicle record removed.");
}


function yesbossCsvCell(value) {
  let text = String(value ?? "");
  // Prefix formula-leading content so Excel/Sheets treats exported user data as text.
  if (/^[\u0000-\u0020]*[=+\-@]/.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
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
  if (driverIds.length) {
    const result = await db.from("profiles").select("id, full_name, driver_id").in("id", driverIds);
    if (!result.error) yesbossReportDriverLabels = new Map((result.data || []).map(d => [d.id, d.full_name || d.driver_id || "Driver"]));
  }
  const columns = ["Reference","Guest","Trip Type","Pickup","Drop-off","Date","Time","Flight","Driver","Status"];
  const values = records.map(b => [b.booking_reference, b.guest_name || b.customer_name, b.trip_type, b.pickup_location, b.dropoff_location, b.booking_date, b.pickup_time, b.flight_number, b.assigned_driver ? (yesbossReportDriverLabels.get(b.assigned_driver) || "Assigned") : "Unassigned", b.status]);
  const csv = [columns, ...values].map(row => row.map(yesbossCsvCell).join(",")).join("\r\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "YESBOSS-Daily-Schedule-" + date + ".csv";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

let yesbossReportBookings = [];
let yesbossReportLoadedRange = null;
let yesbossReportDriverLabels = new Map();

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
  yesbossReportLoadedRange = null;
  yesbossReportBookings = [];
  yesbossReportDriverLabels = new Map();
  message.textContent = "Generating report...";
  statusRows.innerHTML = '<tr><td colspan="2">Loading...</td></tr>';
  driverRows.innerHTML = '<tr><td colspan="4">Loading...</td></tr>';
  const { data, error } = await db.from("bookings")
    .select("id, booking_reference, guest_name, customer_name, trip_type, booking_date, pickup_time, assigned_driver, status")
    .gte("booking_date", start).lte("booking_date", end)
    .order("booking_date", { ascending: true }).order("pickup_time", { ascending: true });
  if (error) {
    message.textContent = "Report error: " + error.message;
    statusRows.innerHTML = '<tr><td colspan="2">Could not load report.</td></tr>';
    driverRows.innerHTML = '<tr><td colspan="4">Could not load report.</td></tr>';
    return;
  }
  yesbossReportBookings = data || [];
  yesbossReportLoadedRange = { start, end };
  const list = yesbossReportBookings;
  const statusCounts = {};
  list.forEach(b => { const key = String(b.status || "unknown").toLowerCase(); statusCounts[key] = (statusCounts[key] || 0) + 1; });
  const completed = list.filter(b => b.status === "completed").length;
  const cancelled = list.filter(b => b.status === "cancelled").length;
  const assigned = list.filter(b => !!b.assigned_driver).length;
  const unassigned = list.length - assigned;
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
  driverRows.innerHTML = sortedWorkloads.length ? sortedWorkloads.map(([id,w]) => '<tr><td>' + escapeText(yesbossReportDriverLabels.get(id) || "Driver") + '</td><td>' + w.total + '</td><td>' + w.completed + '</td><td>' + w.cancelled + '</td></tr>').join("") : '<tr><td colspan="4">No assigned bookings in this period.</td></tr>';
  message.textContent = list.length + " booking(s) from " + start + " to " + end + ".";
}

function exportBusinessReports() {
  const start = document.getElementById("reportStartDate")?.value;
  const end = document.getElementById("reportEndDate")?.value;
  if (!start || !end || start > end) { alert("Choose a valid date range first."); return; }
  if (!yesbossReportLoadedRange || yesbossReportLoadedRange.start !== start || yesbossReportLoadedRange.end !== end) {
    alert("Generate the report for this exact date range before exporting.");
    return;
  }
  const columns = ["Reference","Guest","Trip Type","Date","Pickup Time","Driver","Status"];
  const rows = yesbossReportBookings.map(b => [b.booking_reference, b.guest_name || b.customer_name, b.trip_type, b.booking_date, b.pickup_time, b.assigned_driver ? (yesbossReportDriverLabels.get(b.assigned_driver) || "Assigned") : "Unassigned", b.status]);
  const csv = [columns, ...rows].map(row => row.map(yesbossCsvCell).join(",")).join("\r\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a"); link.href = url;
  link.download = "YESBOSS-Booking-Report-" + start + "-to-" + end + ".csv";
  document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
}

let yesbossFinanceExpenses = [];
let yesbossFinanceExpenseLoadedRange = null;

function resetExpenseForm() {
  const form = document.getElementById("expenseForm");
  if (form) form.reset();
  const id = document.getElementById("expenseRecordId");
  if (id) id.value = "";
  const date = document.getElementById("expenseDate");
  if (date) {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Dubai", year: "numeric", month: "2-digit", day: "2-digit"
    }).formatToParts(new Date());
    const part = type => parts.find(item => item.type === type)?.value || "";
    date.value = part("year") + "-" + part("month") + "-" + part("day");
  }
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
  yesbossFinanceExpenseLoadedRange = null;
  message.textContent = "Loading expenses...";
  rows.innerHTML = '<tr><td colspan="7">Loading...</td></tr>';
  let expenseResult, vehicleResult, driverResult;
  try {
    [expenseResult, vehicleResult, driverResult] = await Promise.all([
      db.from("expenses").select("id, expense_date, category, amount, description, vendor, payment_method, vehicle_id, driver_id, notes, created_at")
        .gte("expense_date", start).lte("expense_date", end)
        .order("expense_date", { ascending: false }).order("created_at", { ascending: false }),
      db.from("vehicles").select("id, make_model, plate_number").order("created_at", { ascending: false }),
      db.from("profiles").select("id, full_name, driver_id").eq("role", "driver")
    ]);
  } catch (error) {
    message.textContent = "Could not load finance records: " + (error?.message || String(error));
    rows.innerHTML = '<tr><td colspan="7">Finance records could not be loaded. Check the connection and try again.</td></tr>';
    return;
  }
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
  yesbossFinanceExpenseLoadedRange = { start, end };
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
  const amountRaw = document.getElementById("expenseAmount").value.trim();
  const amount = Number(amountRaw);
  const description = document.getElementById("expenseDescription").value.trim();
  const category = document.getElementById("expenseCategory").value.trim();
  const paymentMethod = document.getElementById("expensePaymentMethod").value.trim();
  const expenseDate = document.getElementById("expenseDate").value;
  const dateParts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(expenseDate);
  const dateIsValid = dateParts && (() => {
    const date = new Date(Date.UTC(Number(dateParts[1]), Number(dateParts[2]) - 1, Number(dateParts[3])));
    return date.getUTCFullYear() === Number(dateParts[1]) &&
      date.getUTCMonth() === Number(dateParts[2]) - 1 &&
      date.getUTCDate() === Number(dateParts[3]);
  })();
  if (!Number.isFinite(amount) || amount <= 0 || amount > 9999999999.99 ||
      Math.abs(amount * 100 - Math.round(amount * 100)) > 1e-7) {
    message.textContent = "Enter a positive expense amount with no more than 2 decimal places.";
    return;
  }
  if (!description || !category || !paymentMethod) {
    message.textContent = "Choose a category and payment method, and enter a description.";
    return;
  }
  if (!dateIsValid) {
    message.textContent = "Choose a valid expense date.";
    return;
  }
  const payload = {
    category,
    amount,
    expense_date: expenseDate,
    description,
    vendor: document.getElementById("expenseVendor").value.trim() || null,
    payment_method: paymentMethod,
    vehicle_id: document.getElementById("expenseVehicle").value || null,
    driver_id: document.getElementById("expenseDriver").value || null,
    notes: document.getElementById("expenseNotes").value.trim() || null
  };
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
  } catch (error) {
    message.textContent = "Unexpected expense save error: " + (error?.message || String(error));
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
  try {
    const { error } = await db.from("expenses").delete().eq("id", expenseId);
    if (error) { alert("Could not delete expense: " + error.message); return; }
    await loadFinanceExpenses();
  } catch (error) {
    alert("Could not delete expense: " + (error?.message || String(error)));
  }
}

function exportFinanceExpenses() {
  if (!isYesbossOffice()) return;
  const start = document.getElementById("expenseStartDate")?.value;
  const end = document.getElementById("expenseEndDate")?.value;
  if (!start || !end || start > end) { alert("Choose a valid expense date range first."); return; }
  if (!yesbossFinanceExpenseLoadedRange ||
      yesbossFinanceExpenseLoadedRange.start !== start ||
      yesbossFinanceExpenseLoadedRange.end !== end) {
    alert("Apply the date range and load expenses before exporting.");
    return;
  }
  const columns = ["Date","Category","Amount AED","Description","Vendor","Payment Method","Vehicle","Driver","Notes"];
  const optionLabels = id => new Map(
    [...(document.getElementById(id)?.options || [])]
      .filter(option => option.value)
      .map(option => [option.value, option.textContent.trim()])
  );
  const vehicleLabels = optionLabels("expenseVehicle");
  const driverLabels = optionLabels("expenseDriver");
  const data = yesbossFinanceExpenses.map(item => [
    item.expense_date, item.category, item.amount, item.description, item.vendor,
    item.payment_method, vehicleLabels.get(item.vehicle_id) || item.vehicle_id,
    driverLabels.get(item.driver_id) || item.driver_id, item.notes
  ]);
  const csv = [columns, ...data].map(row => row.map(yesbossCsvCell).join(",")).join("\r\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a"); link.href = url;
  link.download = "YESBOSS-Expenses-" + start + "-to-" + end + ".csv";
  document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
}

/* YESBOSS daily dispatch schedule */
async function loadDailySchedule() {
  if (!isYesbossOffice()) return;

  const dateInput = document.getElementById("scheduleDate");
  const rows = document.getElementById("dailyScheduleRows");
  const message = document.getElementById("scheduleMessage");
  if (!dateInput || !rows || !message) return;
  const selectedDate = dateInput.value;
  if (!selectedDate) {
    message.textContent = "Please select a date.";
    rows.innerHTML = '<tr><td colspan="8">Select a date to continue.</td></tr>';
    return;
  }
  message.textContent = "Loading bookings for " + selectedDate + "...";
  rows.innerHTML = '<tr><td colspan="8">Loading...</td></tr>';
  const { data: bookings, error } = await db.from("bookings")
    .select("id, booking_reference, guest_name, customer_name, trip_type, pickup_location, pickup_time, booking_date, assigned_driver, status")
    .eq("booking_date", selectedDate)
    .order("pickup_time", { ascending: true });
  if (error) {
    rows.innerHTML = '<tr><td colspan="8">' + escapeText(error.message) + '</td></tr>';
    message.textContent = "Could not load the daily schedule.";
    return;
  }
  const list = bookings || [];
  if (!list.length) {
    rows.innerHTML = '<tr><td colspan="8">No bookings for this date.</td></tr>';
    message.textContent = "No bookings scheduled for " + selectedDate + ".";
    return;
  }
  const driverIds = [...new Set(list.map(b => b.assigned_driver).filter(Boolean))];
  let driverMap = new Map();
  if (driverIds.length) {
    const { data: drivers, error: driverError } = await db.from("profiles")
      .select("id, full_name, driver_id").in("id", driverIds);
    if (!driverError) driverMap = new Map((drivers || []).map(d => [d.id, d.full_name || d.driver_id || "Driver"]));
  }
  rows.innerHTML = list.map(b => '<tr><td>' + escapeText(b.pickup_time || "—") +
    '</td><td>' + escapeText(b.booking_reference || "—") +
    '</td><td>' + escapeText(b.guest_name || b.customer_name || "—") +
    '</td><td>' + escapeText(b.trip_type || "—") +
    '</td><td>' + escapeText(b.pickup_location || "—") +
    '</td><td>' + escapeText(b.assigned_driver ? (driverMap.get(b.assigned_driver) || "Assigned") : "Unassigned") +
    '</td><td class="status">' + escapeText(b.status || "—") +
    '</td><td><button type="button" data-schedule-booking="' + escapeText(b.id) + '">VIEW</button></td></tr>'
  ).join("");
  rows.querySelectorAll("[data-schedule-booking]").forEach(button => {
    button.addEventListener("click", () => showBookingDetails(button.getAttribute("data-schedule-booking")));
  });
  message.textContent = list.length + " booking(s) scheduled for " + selectedDate + ".";
}

/* YESBOSS live booking notifications */
let yesbossBookingChannel = null;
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
          showYesbossToast("New booking assigned", ref + " has been assigned to you.");
          loadDriverBookings();
        } else if (payload.eventType === "UPDATE" &&
          (payload.new?.assigned_driver === currentUser.id || payload.old?.assigned_driver === currentUser.id)) {
          if (payload.old?.assigned_driver !== payload.new?.assigned_driver &&
              payload.new?.assigned_driver === currentUser.id) {
            showYesbossToast("Booking assigned", ref + " is now assigned to you.");
          } else if (payload.old?.status !== payload.new?.status) {
            showYesbossToast("Booking update", ref + " status: " + (payload.new?.status || "updated"));
          }
          loadDriverBookings();
        }
      } else if (["admin", "manager"].includes(role) && payload.eventType === "UPDATE" &&
          payload.old?.status !== payload.new?.status) {
        showYesbossToast("Driver booking update", ref + " status: " + (payload.new?.status || "updated"));
        refreshDashboard();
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
  return ["admin", "manager"].includes(String(currentProfile?.role || "").toLowerCase()) &&
    currentProfile?.is_active === true;
}

function isYesbossAdmin() {
  return String(currentProfile?.role || "").toLowerCase() === "admin" &&
    currentProfile?.is_active === true;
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
    rows.innerHTML = '<tr><td colspan="4">' + escapeText(error.message) + '</td></tr>';
    message.textContent = "Could not load drivers.";
    return;
  }
  const list = drivers || [];
  if (!list.length) {
    rows.innerHTML = '<tr><td colspan="4">No driver accounts found.</td></tr>';
  } else {
    rows.innerHTML = list.map(driver => {
      const active = driver.is_active === true;
      return '<tr><td>' + escapeText(driver.full_name || "Driver") +
        '</td><td>' + escapeText(driver.driver_id || "—") +
        '</td><td class="status">' + (active ? "ACTIVE" : "INACTIVE") +
        '</td><td><button type="button" class="' + (active ? "secondary" : "") +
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


/* YESBOSS Driver Shift Management — Admin UI, Dubai-local time, DB overlap trigger is authoritative. */
function driverShiftTimestamp(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(String(value || ""));
  if (!match) return null;
  const [,ys,ms,ds,hs,mins] = match;
  const y=Number(ys), mo=Number(ms), d=Number(ds), h=Number(hs), minute=Number(mins);
  const check=new Date(Date.UTC(y,mo-1,d,h,minute));
  if(check.getUTCFullYear()!==y||check.getUTCMonth()!==mo-1||check.getUTCDate()!==d||h>23||minute>59)return null;
  const target=Date.UTC(y,mo-1,d,h,minute);
  let guess=target;
  for(let i=0;i<3;i++){
    const parts=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Dubai",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date(guess));
    const v=Object.fromEntries(parts.map(p=>[p.type,p.value]));
    const represented=Date.UTC(Number(v.year),Number(v.month)-1,Number(v.day),Number(v.hour),Number(v.minute));
    guess += target-represented;
  }
  return new Date(guess).toISOString();
}
function driverShiftLocalInput(value) {
  if(!value)return "";
  const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Dubai",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date(value));
  const v=Object.fromEntries(parts.map(p=>[p.type,p.value]));
  return v.year+"-"+v.month+"-"+v.day+"T"+v.hour+":"+v.minute;
}
function driverShiftDisplay(value) {
  return value ? new Date(value).toLocaleString("en-GB",{timeZone:"Asia/Dubai",dateStyle:"medium",timeStyle:"short"}) : "—";
}
function resetDriverShiftForm() {
  const form=document.getElementById("driverShiftForm");
  if(!form)return;
  form.reset();
  document.getElementById("shiftRecordId").value="";
  document.getElementById("shiftStatus").value="scheduled";
  document.getElementById("saveShiftButton").textContent="SAVE SHIFT";
  document.getElementById("shiftMessage").textContent="New shift — all times are Dubai local time.";
}
async function loadDriverShifts() {
  if(!isYesbossAdmin())return;
  const rows=document.getElementById("driverShiftRows"), message=document.getElementById("shiftMessage");
  if(!rows||!message)return;
  const from=document.getElementById("shiftFromDate")?.value;
  const to=document.getElementById("shiftToDate")?.value;
  if(from&&to&&from>to){message.textContent="Invalid date range.";return;}
  message.textContent="Loading shifts…"; rows.innerHTML='<tr><td colspan="6">Loading…</td></tr>';
  const [shiftResult,driverResult]=await Promise.all([
    db.from("driver_shifts").select("id,driver_id,shift_start,shift_end,status,notes,created_at").order("shift_start",{ascending:true}).limit(1000),
    db.from("profiles").select("id,full_name,driver_id,is_active").eq("role","driver").order("full_name",{ascending:true})
  ]);
  if(shiftResult.error||driverResult.error){message.textContent="Could not load shift register: "+(shiftResult.error||driverResult.error).message;rows.innerHTML='<tr><td colspan="6">Shift data unavailable.</td></tr>';return;}
  const drivers=driverResult.data||[], driverMap=new Map(drivers.map(d=>[d.id,d]));
  const select=document.getElementById("shiftDriverId"),selected=select.value;
  select.innerHTML='<option value="">Select active driver</option>'+drivers.filter(d=>d.is_active===true).map(d=>'<option value="'+escapeText(d.id)+'">'+escapeText(d.full_name||"Driver")+(d.driver_id?" ("+escapeText(d.driver_id)+")":"")+'</option>').join("");
  if(selected&&drivers.some(d=>d.id===selected&&d.is_active))select.value=selected;
  const list=(shiftResult.data||[]).filter(s=>(!from||driverShiftLocalInput(s.shift_start).slice(0,10)<=to||!to)&&(!to||driverShiftLocalInput(s.shift_end).slice(0,10)>=from||!from));
  rows.innerHTML=list.length?list.map(s=>{
    const driver=driverMap.get(s.driver_id);
    const actions=(s.status==="scheduled"?'<button type="button" data-shift-edit="'+escapeText(s.id)+'">EDIT</button><button type="button" class="secondary" data-shift-status="'+escapeText(s.id)+'" data-next="confirmed">CONFIRM</button><button type="button" class="secondary" data-shift-status="'+escapeText(s.id)+'" data-next="cancelled">CANCEL</button>':s.status==="confirmed"?'<button type="button" data-shift-edit="'+escapeText(s.id)+'">EDIT</button><button type="button" class="secondary" data-shift-status="'+escapeText(s.id)+'" data-next="completed">COMPLETE</button><button type="button" class="secondary" data-shift-status="'+escapeText(s.id)+'" data-next="cancelled">CANCEL</button>':'—');
    return '<tr><td>'+escapeText(driver?.full_name||"Unknown driver")+'</td><td>'+escapeText(driverShiftDisplay(s.shift_start))+'</td><td>'+escapeText(driverShiftDisplay(s.shift_end))+'</td><td class="status">'+escapeText(s.status)+'</td><td>'+escapeText(s.notes||"—")+'</td><td>'+actions+'</td></tr>';
  }).join(""):'<tr><td colspan="6">No shifts in this date range.</td></tr>';
  rows.querySelectorAll("[data-shift-edit]").forEach(b=>b.addEventListener("click",()=>editDriverShift(b.dataset.shiftEdit)));
  rows.querySelectorAll("[data-shift-status]").forEach(b=>b.addEventListener("click",()=>setDriverShiftStatus(b.dataset.shiftStatus,b.dataset.next)));
  message.textContent=list.length+" shift record(s) loaded. The database rejects overlapping active shifts.";
}
async function editDriverShift(id) {
  if(!isYesbossAdmin())return;
  const {data,error}=await db.from("driver_shifts").select("id,driver_id,shift_start,shift_end,status,notes").eq("id",id).maybeSingle();
  if(error||!data){document.getElementById("shiftMessage").textContent="Could not load shift: "+(error?.message||"Record not found.");return;}
  if(!["scheduled","confirmed"].includes(data.status)){document.getElementById("shiftMessage").textContent="Only active shifts can be edited.";return;}
  document.getElementById("shiftRecordId").value=data.id;
  document.getElementById("shiftDriverId").value=data.driver_id;
  document.getElementById("shiftStart").value=driverShiftLocalInput(data.shift_start);
  document.getElementById("shiftEnd").value=driverShiftLocalInput(data.shift_end);
  document.getElementById("shiftStatus").value=data.status;
  document.getElementById("shiftNotes").value=data.notes||"";
  document.getElementById("saveShiftButton").textContent="UPDATE DRIVER SHIFT";
  document.getElementById("shiftMessage").textContent="UPDATE DRIVER SHIFT — "+driverShiftDisplay(data.shift_start);
  document.getElementById("driverShiftForm").scrollIntoView({behavior:"smooth",block:"start"});
}
async function setDriverShiftStatus(id,status) {
  if(!isYesbossAdmin())return;
  const allowed={scheduled:["confirmed","cancelled"],confirmed:["completed","cancelled"]};
  const {data:current,error:readError}=await db.from("driver_shifts").select("id,status").eq("id",id).maybeSingle();
  if(readError||!current){document.getElementById("shiftMessage").textContent="Could not verify current shift status.";return;}
  if(!(allowed[current.status]||[]).includes(status)){document.getElementById("shiftMessage").textContent="Invalid shift transition.";return;}
  if(!confirm("Change shift status from "+current.status+" to "+status+"?"))return;
  const {data,error}=await db.from("driver_shifts").update({status}).eq("id",id).eq("status",current.status).select("id").maybeSingle();
  if(error||!data){document.getElementById("shiftMessage").textContent=error?"Could not update shift: "+error.message:"Shift changed elsewhere or you do not have permission.";return;}
  await loadDriverShifts();
}
async function saveDriverShift(e) {
  e.preventDefault();
  if(!isYesbossAdmin()){alert("Admin access required.");return;}
  const id=document.getElementById("shiftRecordId").value;
  const driverId=document.getElementById("shiftDriverId").value;
  const start=driverShiftTimestamp(document.getElementById("shiftStart").value);
  const end=driverShiftTimestamp(document.getElementById("shiftEnd").value);
  const status=document.getElementById("shiftStatus").value;
  const notes=document.getElementById("shiftNotes").value.trim();
  const message=document.getElementById("shiftMessage"),button=document.getElementById("saveShiftButton");
  if(!driverId||!start||!end||new Date(end)<=new Date(start)){message.textContent="Select a driver and a valid Dubai-time window; end must be after start.";return;}
  if(!["scheduled","confirmed"].includes(status)){message.textContent="New shifts must be scheduled or confirmed.";return;}
  const driver=activeDrivers.find(d=>d.id===driverId);
  if(!driver){const {data}=await db.from("profiles").select("id,is_active").eq("id",driverId).eq("role","driver").maybeSingle();if(!data?.is_active){message.textContent="Select an active driver.";return;}}
  button.disabled=true;message.textContent="Saving shift…";
  const payload={driver_id:driverId,shift_start:start,shift_end:end,status,notes:notes||null};
  const result=id
    ? await db.from("driver_shifts").update(payload).eq("id",id).in("status",["scheduled","confirmed"]).select("id").maybeSingle()
    : await db.from("driver_shifts").insert({...payload,created_by:currentUser.id}).select("id").single();
  button.disabled=false;
  if(result.error||!result.data){message.textContent=result.error?"Shift was not saved: "+result.error.message:"Shift was changed or is no longer editable.";return;}
  resetDriverShiftForm();message.textContent="Shift saved. Database overlap protection was applied.";await loadDriverShifts();
}

async function loadStaffRoleManagement() {
  if (!isYesbossAdmin()) return;
  const rows = document.getElementById("staffRoleRows");
  const message = document.getElementById("staffRoleMessage");
  if (!rows || !message) return;
  message.textContent = "Loading active accounts...";
  const { data, error } = await db.from("profiles")
    .select("id, full_name, mobile, role, is_active")
    .eq("is_active", true)
    .order("full_name", { ascending: true });
  if (error) {
    rows.innerHTML = '<tr><td colspan="5">' + escapeText(error.message) + '</td></tr>';
    message.textContent = "Could not load staff accounts.";
    return;
  }
  const accounts = (data || []).filter(p => p.id !== currentUser?.id && ["driver","manager"].includes(String(p.role || "").toLowerCase()));
  if (!accounts.length) {
    rows.innerHTML = '<tr><td colspan="5">No eligible active accounts. Create the user login and profile first.</td></tr>';
  } else {
    rows.innerHTML = accounts.map(p => {
      const role = String(p.role || "driver").toLowerCase();
      const action = role === "manager"
        ? '<span class="booking-status-chip status-completed">MANAGER ACTIVE</span>'
        : '<button type="button" data-staff-role-save="' + escapeText(p.id) + '">GRANT MANAGER</button>';
      return '<tr><td>' + escapeText(p.full_name || "Account") + '</td>' +
        '<td>' + escapeText(p.mobile || "—") + '</td>' +
        '<td><span class="booking-status-chip">' + escapeText(role) + '</span></td>' +
        '<td>' + (role === "manager" ? "Manager access enabled" : "Driver account") + '</td>' +
        '<td>' + action + '</td></tr>';
    }).join("");
  }
  rows.querySelectorAll("[data-staff-role-save]").forEach(button => {
    button.addEventListener("click", () => updateStaffRole(button.getAttribute("data-staff-role-save"), "manager"));
  });
  message.textContent = accounts.length + " active account(s) available for role assignment.";
}

async function updateStaffRole(profileId, role) {
  if (!isYesbossAdmin()) { alert("Admin access required."); return; }
  if (String(role).toLowerCase() !== "manager") { alert("Only Manager access can be granted here."); return; }
  if (!confirm("Change this account role to " + role.toUpperCase() + "?")) return;
  const { data, error } = await db.rpc("yesboss_set_profile_role", {
    p_target_profile_id: profileId,
    p_new_role: role
  });
  if (error) {
    alert("Could not update role: " + error.message);
    return;
  }
  alert("Role updated to " + String(data?.role || role).toUpperCase() + ".");
  await Promise.all([loadStaffRoleManagement(), loadDriverManagement(), loadActiveDrivers()]);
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


// Open the relevant in-app booking when a user taps a native push notification.
window.addEventListener("yesboss:push-open", async (event) => {
  const bookingId = String(event?.detail?.bookingId || "").trim();
  if (!bookingId) return;
  if (isYesbossOffice()) {
    await showBookingDetails(bookingId);
    document.getElementById("bookingDetails")?.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }
  if (String(currentProfile?.role || "").toLowerCase() === "driver") {
    await loadDriverBookings();
    const card = Array.from(document.querySelectorAll("[data-booking-id]"))
      .find((item) => item.dataset.bookingId === bookingId);
    if (card) {
      card.scrollIntoView({ behavior: "smooth", block: "center" });
      card.classList.add("push-booking-highlight");
      window.setTimeout(() => card.classList.remove("push-booking-highlight"), 2600);
    }
  }
});

window.YESBOSSGetAccount = function () { return { user: currentUser, profile: currentProfile }; };

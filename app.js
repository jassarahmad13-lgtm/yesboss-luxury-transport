// YESBOSS welcome screen and emerald theme release
// Final QA source revision

const YESBOSS_PAGE_STARTED_AT = Date.now();
const YESBOSS_SPLASH_MIN_MS = 2800;

const SUPABASE_URL = "https://dotrvdjesmwsmokyzszp.supabase.co";
const SUPABASE_KEY = "sb_publishable_HX8WxtUnOkYA6RPo8o0YyA_tVcFKLCY";

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

let currentUser = null;
let currentProfile = null;
let activeDrivers = [];
let isPasswordRecovery = false;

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

  await holdWelcomeScreen();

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
  }
});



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

function showLogin(message = "") {
  document.body.innerHTML = `
    ${appHeader()}
    <div class="container">
      <div class="card">
        <h2>Office Login</h2>
        <p class="muted">Sign in to your YESBOSS account</p>

        <form id="loginForm">
          <label>Email Address</label>
          <input id="email" type="email" required placeholder="Enter your email">

          <label>Password</label>
          <input id="password" type="password" required placeholder="Enter your password">

          <button class="full" type="submit">LOGIN</button>
        </form>

        <p class="message" id="message">${escapeText(message)}</p>
        <button class="secondary full" onclick="showForgotForm()">Forgot Password?</button>
      </div>
    </div>
  `;

  document.getElementById("loginForm")
    .addEventListener("submit", loginUser);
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

  await loadUserProfile(data.user);
}

async function loadUserProfile(user) {
  currentUser = user;

  const { data: profile, error } = await db
    .from("profiles")
    .select("full_name, role, is_active")
    .eq("id", user.id)
    .single();

  if (error || !profile || !profile.is_active) {
    showLogin("Profile Error: " +
      (error?.message || "Profile missing or inactive"));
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

    await showDriverDashboard(profile);
    return;
  }

  if (role === "customer") {
    await showCustomerDashboard(profile);
    return;
  }

  if (!["admin", "manager"].includes(role)) {
    showLogin("Access denied.");
    return;
  }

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

      <div class="card">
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

  const officeRole = String(profile.role || "").toLowerCase();
  const isAdmin = officeRole === "admin";
  if (!isAdmin) {
    ["driverManagement", "driverDeviceManagement", "staffRoleManagement"].forEach(id => {
      const section = document.getElementById(id);
      if (section) section.remove();
    });
  }

  // Admin-only panels are hidden entirely for manager accounts.
  if (!isYesbossAdmin()) {
    document.getElementById("driverManagement")?.remove();
    document.getElementById("driverDeviceManagement")?.remove();
  }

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

  await Promise.all([
    refreshDashboard(),
    loadBusinessReports(),
    loadFinanceExpenses(),
    loadDailySchedule(),
    loadActiveDrivers(),
    loadVehicles(),
    ...(isAdmin ? [loadDriverManagement(), loadStaffRoleManagement(), loadDriverDeviceRequests()] : [])
  ]);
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

async function createBooking(event) {
  event.preventDefault();

  const button = document.getElementById("createBookingButton");
  const message = document.getElementById("createBookingMessage");

  if (!currentUser) {
    message.textContent = "Please sign in again.";
    return;
  }

  const role = String(currentProfile?.role || "").toLowerCase();
  if (!["admin", "manager"].includes(role)) {
    message.textContent = "Only authorized office accounts can edit bookings.";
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

  if (!guestName || !pickup || !dropoff || !bookingDate || !pickupTime) {
    message.textContent = "Please complete all required fields.";
    return;
  }

  const validDriver = !driverId ||
    activeDrivers.some(driver => driver.id === driverId);

  if (!validDriver) {
    message.textContent = "Please select a valid active driver.";
    return;
  }

  const datePart = bookingDate.replace(/-/g, "");
  const randomPart = Math.random().toString(36).substring(2, 7).toUpperCase();

  const bookingReference = "YESBOSS-" + datePart + "-" + randomPart;

  const bookingData = {
    booking_reference: bookingReference,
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
    assigned_driver: driverId || null,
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

  const today = new Date().toLocaleDateString("en-CA");

  const [
    totalResult,
    todayResult,
    driverResult,
    pendingResult,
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
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50)
  ]);

  setStat("totalBookings", totalResult);
  setStat("todayBookings", todayResult);
  setStat("activeDrivers", driverResult);
  setStat("pendingBookings", pendingResult);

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
    const searchable = [booking.booking_reference, booking.guest_name, booking.customer_name, booking.pickup_location, booking.dropoff_location, booking.flight_number]
      .filter(Boolean).join(" ").toLowerCase();
    return matchesStatus && (!search || searchable.includes(search));
  });
  if (!bookings.length) {
    tbody.innerHTML = '<tr><td colspan="7">No bookings match this filter.</td></tr>';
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
      '<td><span class="booking-status-chip status-' + escapeText(status.replace(/[^a-z_]/g, "")) + '">' + escapeText(label) + '</span></td>' +
      '<td><button type="button" onclick="showBookingDetails(\'' + escapeText(booking.id) + '\')">VIEW DETAILS</button></td>' +
      '</tr>';
  }).join("");
  if (message) message.textContent = "Showing " + bookings.length + " of " + yesbossRecentBookingCache.length + " recent bookings.";
}

async function showDriverDashboard(profile) {
  document.body.innerHTML = `
    ${appHeader()}

    <div class="container">
      <div class="card">
        <div class="topline">
          <div>
            <h2>Driver Dashboard</h2>
            <p>Welcome, <strong>${escapeText(profile.full_name)}</strong></p>
            <p class="muted">Account Role: Driver</p>
          </div>

          <button onclick="logoutUser()">LOGOUT</button>
        </div>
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

      <p class="muted">
        YESBOSS Luxury Transport LLC | Driver Management
      </p>
    </div>
  `;

  setupBookingNotifications();
  await loadDriverBookings();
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

  if (!data || data.length === 0) {
    container.textContent = "No bookings assigned to you yet.";
    return;
  }

  container.innerHTML = data.map(booking => `
    <div class="card">
      <h3>${escapeText(booking.booking_reference || "")}</h3>

      <p><strong>Guest:</strong>
        ${escapeText(booking.guest_name || booking.customer_name || "")}
      </p>

      <p><strong>Phone:</strong>
        ${escapeText(booking.guest_phone || "N/A")}
      </p>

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

      <p><strong>Status:</strong>
        <span class="status">${escapeText(booking.status || "")}</span>
      </p>

      <div class="card">
        <h3>Booking Activity</h3>
        <div id="driverActivity-${escapeText(booking.id)}" class="muted">Loading activity...</div>
      </div>

      <div class="photo-panel">
        <h3>Trip Photo Evidence</h3>
        <p class="muted">${booking.trip_type === "departure" ? "Upload a clear photo of the hotel pickup / meeting point." : "Upload a clear photo of the airport terminal / meeting point."}</p>
        <input id="photoFile-${escapeText(booking.id)}" type="file" accept="image/jpeg,image/png,image/webp" capture="environment">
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

  const { data: booking, error: bookingError } = await db
    .from("bookings")
    .select("id, trip_type, assigned_driver")
    .eq("id", bookingId)
    .single();

  if (bookingError || !booking) {
    if (message) message.textContent = "Could not verify this booking.";
    return;
  }

  const role = String(currentProfile?.role || "").toLowerCase();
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
    if (message) message.textContent =
      "Photo uploaded, but its booking record could not be saved: " + recordError.message;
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
  const driverId = document.getElementById("editAssignedDriver").value;

  if (!guestName || !pickup || !dropoff || !bookingDate || !pickupTime) {
    message.textContent = "Please complete all required fields.";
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

  if (driverChanged && ["completed", "cancelled"].includes(currentStatus)) {
    message.textContent = "A completed or cancelled booking cannot be reassigned.";
    return;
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
    assigned_driver: driverId || null
  };

  if (driverChanged) {
    updateData.assigned_by = driverId ? currentUser.id : null;
    updateData.status = driverId ? "assigned" : "pending";
  }

  button.disabled = true;
  button.textContent = "SAVING...";
  message.textContent = "Updating booking. Please wait...";

  try {
    const { error } = await db
      .from("bookings")
      .update(updateData)
      .eq("id", bookingId);

    if (error) {
      message.textContent = "Update Error: " + error.message;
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
    db.from("vehicles").select("id, driver_id, make_model, plate_number, vehicle_type, color, status, image_url, created_at").order("created_at", { ascending: false }),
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
    fleetCards.innerHTML = vehicles.length ? vehicles.map(v => {
      const driver = activeDrivers.find(d => d.id === v.driver_id);
      const photo = safeVehicleImageUrl(v.image_url);
      const active = String(v.status || "active").toLowerCase() === "active";
      return '<article class="fleet-vehicle-card">' +
        '<div class="fleet-vehicle-image">' +
          (photo ? '<img src="' + escapeText(photo) + '" alt="' + escapeText(decodeVehicleMakeModel(v.make_model)) + '" loading="lazy" referrerpolicy="no-referrer">' : '<div class="fleet-vehicle-placeholder"><span>YESBOSS</span><strong>' + escapeText(decodeVehicleMakeModel(v.make_model) || "VEHICLE") + '</strong></div>') +
          '<span class="fleet-status ' + (active ? 'is-active' : 'is-inactive') + '">' + (active ? 'ACTIVE' : 'INACTIVE') + '</span>' +
        '</div><div class="fleet-vehicle-content"><h4>' + escapeText(decodeVehicleMakeModel(v.make_model)) + '</h4>' +
        '<p class="fleet-plate">' + escapeText(v.plate_number || "Plate not set") + '</p>' +
        '<div class="fleet-vehicle-meta"><span>' + escapeText(v.vehicle_type || "Sedan") + '</span><span>' + escapeText(v.color || "Black") + '</span></div>' +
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
    .select("id, driver_id, make_model, plate_number, vehicle_type, color, status, image_url").eq("id", vehicleId).single();
  if (error || !data) { alert("Could not open vehicle: " + (error?.message || "Not found")); return; }
  document.getElementById("vehicleRecordId").value = data.id;
  document.getElementById("vehicleMakeModel").value = decodeVehicleMakeModel(data.make_model);
  document.getElementById("vehiclePlate").value = data.plate_number || "";
  document.getElementById("vehicleType").value = data.vehicle_type || "Sedan";
  document.getElementById("vehicleColor").value = data.color || "Black";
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
    const payload = { driver_id: driverId, make_model: makeModel, plate_number: plate, vehicle_type: vehicleType, color, status, ...(selectedPhoto ? {} : { image_url: imageUrl || null }) };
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
      if (upload.error) throw upload.error;
      const publicUrl = db.storage.from("vehicle-photos").getPublicUrl(storagePath).data.publicUrl;
      const photoUpdate = await db.from("vehicles").update({ image_url: publicUrl }).eq("id", vehicleId);
      if (photoUpdate.error) throw photoUpdate.error;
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
  const driver = activeDrivers.find(d => d.id === vehicle.driver_id);
  if (driver) {
    const active = await db.from("bookings").select("id", {count:"exact", head:true})
      .eq("assigned_driver", driver.id).not("status", "in", '("completed","cancelled")');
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
  const csvCell = value => '"' + String(value ?? "").replace(/"/g, '""') + '"';
  const csv = [columns, ...values].map(row => row.map(csvCell).join(",")).join("\r\n");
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
  driverRows.innerHTML = sortedWorkloads.length ? sortedWorkloads.map(([id,w]) => '<tr><td>' + escapeText(driverMap.get(id) || "Driver") + '</td><td>' + w.total + '</td><td>' + w.completed + '</td><td>' + w.cancelled + '</td></tr>').join("") : '<tr><td colspan="4">No assigned bookings in this period.</td></tr>';
  message.textContent = list.length + " booking(s) from " + start + " to " + end + ".";
}

function exportBusinessReports() {
  const start = document.getElementById("reportStartDate")?.value;
  const end = document.getElementById("reportEndDate")?.value;
  if (!start || !end || start > end) { alert("Choose a valid date range first."); return; }
  const columns = ["Reference","Guest","Trip Type","Date","Pickup Time","Driver ID","Status"];
  const rows = yesbossReportBookings.map(b => [b.booking_reference, b.guest_name || b.customer_name, b.trip_type, b.booking_date, b.pickup_time, b.assigned_driver, b.status]);
  const cell = value => '"' + String(value ?? "").replace(/"/g, '""') + '"';
  const csv = [columns, ...rows].map(row => row.map(cell).join(",")).join("\r\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a"); link.href = url;
  link.download = "YESBOSS-Booking-Report-" + start + "-to-" + end + ".csv";
  document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
}

let yesbossFinanceExpenses = [];

function resetExpenseForm() {
  const form = document.getElementById("expenseForm");
  if (form) form.reset();
  const id = document.getElementById("expenseRecordId");
  if (id) id.value = "";
  const date = document.getElementById("expenseDate");
  if (date) date.value = new Date().toLocaleDateString("en-CA");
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
  const cell = value => '"' + String(value ?? "").replace(/"/g, '""') + '"';
  const data = yesbossFinanceExpenses.map(item => [item.expense_date,item.category,item.amount,item.description,item.vendor,item.payment_method,item.vehicle_id,item.driver_id,item.notes]);
  const csv = [columns, ...data].map(row => row.map(cell).join(",")).join("\r\n");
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

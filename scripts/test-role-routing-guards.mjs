import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync("public/app.js", "utf8");
const customer = readFileSync("public/customer.js", "utf8");

function section(source, startMarker, endMarker) {
  const start = source.indexOf(startMarker);
  assert.notEqual(start, -1, "Missing source section: " + startMarker);
  const end = source.indexOf(endMarker, start + startMarker.length);
  assert.ok(end > start, "Missing section boundary: " + endMarker);
  return source.slice(start, end);
}

const loginScreen = section(app, "function showLogin(", "function selectLoginRole(");
for (const role of ["driver", "customer", "office"]) {
  assert.ok(loginScreen.includes('data-login-role="' + role + '"'), "Login screen must expose " + role + " login.");
}

const rolePicker = section(app, "function selectLoginRole(", "/* YESBOSS account registration");
assert.match(rolePicker, /\["driver",\s*"customer",\s*"office"\]/, "Only the three supported login categories may be selected.");

const login = section(app, "async function loginUser(", "async function loadUserProfile(");
assert.match(login, /\["admin",\s*"manager",\s*"staff"\]\.includes\(actualRole\)/, "Office login must accept only active office role categories.");
assert.match(login, /actualRole === selectedLoginRole/, "Driver and customer login categories must match the profile role.");
assert.match(login, /await db\.auth\.signOut\(\)/, "A login-category mismatch must sign out instead of opening another role's workspace.");

const profileLoader = section(app, "async function loadUserProfile(", "function showForgotForm(");
assert.match(profileLoader, /\.select\("full_name, role, is_active"\)/, "Workspace routing must use the database profile role and active status.");
assert.match(profileLoader, /if \(!profile\.is_active\)/, "Inactive accounts must be blocked.");
assert.match(profileLoader, /if \(role === "driver"\)[\s\S]*?yesboss_request_driver_device[\s\S]*?showDriverDashboard\(profile\)/, "Drivers must pass device approval before opening the driver dashboard.");
assert.match(profileLoader, /if \(role === "customer"\)[\s\S]*?showCustomerDashboard\(profile\)/, "Customer accounts must open the customer portal.");
assert.match(profileLoader, /\["admin",\s*"manager",\s*"staff"\]\.includes\(role\)/, "Only office roles may open the office dashboard.");

const driverDashboard = section(app, "async function showDriverDashboard(profile)", "let driverBookingFilter");
assert.match(driverDashboard, /My Assigned Bookings/, "Driver dashboard must show assigned bookings.");
assert.match(driverDashboard, /My Leave Requests/, "Driver dashboard must expose leave requests.");
const driverBookings = section(app, "async function loadDriverBookings()", "/* YESBOSS Advanced Beta");
assert.match(driverBookings, /\.eq\("assigned_driver",\s*currentUser\.id\)/, "Driver booking list must be scoped to the signed-in driver.");
const driverAction = section(app, "async function driverBookingAction(", "async function showBookingDetails(");
assert.match(driverAction, /db\.rpc\("yesboss_driver_update"/, "Driver status changes must use the guarded server-side RPC.");
for (const action of ["accepted", "rejected", "arrived", "guest_received", "completed"]) {
  assert.ok(driverBookings.includes("'" + action + "'") || driverAction.includes(action), "Driver workflow must support " + action + ".");
}

const customerDashboard = section(customer, "async function showCustomerDashboard(", "async function submitCustomerRideRequest(");
assert.match(customerDashboard, /Request a Ride/, "Customer portal must provide ride requests.");
assert.match(customerDashboard, /My Ride Requests/, "Customer portal must show request history.");
const customerSubmit = section(customer, "async function submitCustomerRideRequest(", "async function loadMyCustomerRequests(");
assert.match(customerSubmit, /String\(currentProfile\?\.role\s*\|\|\s*""\)\s*!==\s*"customer"/, "Only a customer profile may submit customer ride requests.");
assert.match(customerSubmit, /customer_user_id:\s*currentUser\.id/, "Customer request must be bound to the signed-in user.");
const customerHistory = section(customer, "async function loadMyCustomerRequests(", "function yesbossCustomerRequestStatusOptions(");
assert.match(customerHistory, /\.eq\("customer_user_id",\s*currentUser\.id\)/, "Customer history must be scoped to the signed-in customer.");
assert.match(customerHistory, /db\.rpc\("yesboss_get_my_customer_bookings"\)/, "Customer booking tracking must use the customer-scoped RPC.");

const officeDashboard = section(app, "async function showDashboard(profile)", "async function loadActiveDrivers()");
assert.match(officeDashboard, /profile\.role[\s\S]*===\s*'admin'[\s\S]*driverManagement/, "All-driver administration must be shown only to Admin.");
assert.match(officeDashboard, /\["admin","manager"\]\.includes\(String\(profile\.role/, "Invoice and VAT controls must be restricted to Admin/Manager.");
assert.match(officeDashboard, /profile\.role[\s\S]*===\s*'admin'[\s\S]*payrollManagement[\s\S]*accessRequestsCard[\s\S]*driverDeviceManagement/, "Payroll, account approvals and device approvals must be Admin-only.");

console.log("YESBOSS role-routing source guard checks passed (static checks; not a live multi-account test).");

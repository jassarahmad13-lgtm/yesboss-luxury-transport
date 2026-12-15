import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const migration = readFileSync(new URL("../supabase/migrations/20261216160000_live_location_lifecycle_and_realtime.sql", import.meta.url), "utf8");
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

function section(startMarker, endMarker) {
  const start = app.indexOf(startMarker);
  const end = app.indexOf(endMarker, start);
  assert.ok(start >= 0 && end > start, `Could not locate ${startMarker}`);
  return app.slice(start, end);
}

const logout = section("async function logoutUser()", "/* YESBOSS Vehicle Management");
const logoutUser = logout;
assert.match(logoutUser,/yesbossLiveLocationPollTimer[\s\S]*?clearInterval/,"Office live-location polling must stop on logout.");
assert.match(logout,/await stopDriverLocationSharing\(\)/,"Driver logout must stop the active location watch before signing out.");
assert.match(logout,/yesbossLiveLocationChannel/,"Office realtime channel must be cleaned up on logout.");

const action = section("async function driverBookingAction(bookingId, action)", "async function showBookingDetails");
assert.ok(action.indexOf("if (!confirm") < action.indexOf('db.rpc("yesboss_driver_update"'),"Driver action confirmation must happen before the status RPC.");
assert.ok(action.indexOf('db.rpc("yesboss_driver_update"') < action.indexOf("navigator.geolocation.clearWatch"),"Local GPS tracking must stop only after the driver status update succeeds.");
assert.match(action,/String\(action\)\.toLowerCase\(\) === "accepted"[\s\S]*?startDriverLocationSharing\(bookingId\)/,"Accepting a trip must request live location sharing after the status update succeeds.");
assert.match(app,/After you accept this trip, YESBOSS can request location access/,"Drivers must be told when and why live location is requested.");


const stop = section("async function stopDriverLocationSharing()", "function setupLiveLocationMonitorRealtime");
assert.match(stop,/navigator\.geolocation\.clearWatch/,"Stopping location must clear the browser GPS watch.");
assert.ok(stop.includes("sharing_active:false"),"Stopping location must mark the server record inactive.");
assert.match(app,/function setupLiveLocationMonitorRealtime\(\)/,"Office live-location monitor must subscribe to realtime updates.");
assert.match(app,/setInterval\(\(\) => \{[\s\S]*?loadLiveLocationMonitor\(\);[\s\S]*?\}, 30000\)/,"Office monitor must periodically refresh to mark silent drivers stale.");


assert.match(app,/table: "driver_live_locations"/,"Live-location updates must use the dedicated realtime table.");
assert.match(app,/GPS accuracy:/,"Office monitor must show GPS accuracy and stale status.");
const monitor = section("async function loadLiveLocationMonitor()", "function bookingEventLabel");
assert.match(monitor,/profiles.*\.in\("id",driverIds\)/s,"Office live-location monitor must batch driver profile lookups.");
assert.match(monitor,/bookings.*\.in\("id",bookingIds\)/s,"Office live-location monitor must batch booking lookups.");
assert.doesNotMatch(monitor,/list\.map\(async loc/,"Office live-location monitor must not issue per-driver N+1 queries.");

assert.match(monitor,/validCoordinates/,"Office map links must only be shown for valid latitude and longitude values.");
assert.match(monitor,/GOOGLE MAPS/,"Office location monitor must include Google Maps.");
assert.match(monitor,/WAZE/,"Office location monitor must include Waze.");
assert.match(monitor,/YANGO \/ MAP APP/,"Office location monitor must include a Yango-compatible map link.");
assert.match(monitor,/Invalid GPS coordinates/,"Invalid location coordinates must not be turned into map URLs.");


assert.match(migration,/new\.status in \('completed','cancelled','rejected'\)/,"Terminal booking statuses must stop live location sharing.");
assert.match(migration,/old\.assigned_driver is distinct from new\.assigned_driver/,"Driver reassignment must stop the previous driver's location share.");
assert.match(migration,/alter publication supabase_realtime add table public\.driver_live_locations/i,"Live locations must be enabled in the realtime publication.");
const locationDataGuard = readFileSync(new URL("../supabase/migrations/20261216170000_harden_live_location_samples.sql", import.meta.url), "utf8");
assert.match(locationDataGuard,/accuracy_m >= 0 and accuracy_m <= 50000/i,"GPS accuracy values must be within a safe range.");
assert.match(locationDataGuard,/new\.recorded_at := now\(\)/,"Live location timestamps must be set by the database, not trusted from the device.");

assert.match(pkg.scripts["web:check"],/test-live-location\.mjs/,"Live-location lifecycle checks must run in CI.");

console.log("YESBOSS live-location lifecycle, realtime and logout tests passed.");

const navigation = section("async function openTripNavigation(bookingId, destinationType, provider)", "async function startDriverLocationSharing");
assert.match(navigation,/waze\.com\/ul\?q=/,"Waze navigation must receive the selected pickup or drop-off address.");
assert.match(navigation,/geo:0,0\?q=/,"Yango Maps uses Android's standard geo intent so an installed compatible map app can handle the address.");
assert.match(app,/Yango Maps · Pickup/,"Driver pickup navigation must include a Yango Maps option.");
assert.match(app,/Yango Maps · Drop-off/,"Driver drop-off navigation must include a Yango Maps option.");

assert.match(navigation,/google\.com\/maps\/dir\/\?api=1&destination=/,"Google Maps directions must route to the selected address from the device's current location.");
assert.doesNotMatch(navigation,/origin=/,"Google Maps must not treat the literal 'My Location' text as a fixed origin.");

const locationStart = section("async function startDriverLocationSharing(bookingId)", "async function stopDriverLocationSharing");
assert.ok(locationStart.includes('saveError.code==="42501"'),"A driver whose trip assignment is revoked must stop local GPS tracking on an RLS denial.");
assert.match(locationStart,/This trip is no longer authorized for your account/,"The driver must be told why GPS sharing stopped after assignment revocation.");

assert.match(locationStart,/Requesting location access/,"The app must not claim live location is active before permission and a GPS fix.");
assert.ok(locationStart.includes("firstLocationUpdate=false"),"Live location success must be confirmed only after the first GPS sample is saved.");
assert.ok(locationStart.includes("accuracy > 50000"),"Client must reject unusable GPS accuracy before saving a sample.");
assert.ok(locationStart.includes("navigator.geolocation.watchPosition"),"Browser fallback must use the device GPS watch.");

const nativeLocation = section("async function startDriverLocationSharing(bookingId)", "async function stopDriverLocationSharing");
assert.match(nativeLocation,/BackgroundGeolocation/,"Native Android must use the background geolocation plugin.");
assert.match(nativeLocation,/backgroundMessage:/,"Native Android background GPS must show a persistent tracking notification.");
assert.match(nativeLocation,/distanceFilter:25/,"Native background GPS must use a movement filter to reduce battery drain.");
assert.match(nativeLocation,/LocalNotifications/,"Native Android must request notification permission before starting the foreground GPS service.");
assert.match(nativeLocation,/removeWatcher/,"Revoked trip authorization must stop the native background watcher.");
assert.ok(nativeLocation.includes("navigator.geolocation.watchPosition"),"Browser fallback must retain standard GPS watch support.");
assert.equal(pkg.dependencies["@capacitor-community/background-geolocation"],"1.2.25","Background geolocation plugin must be pinned to the Capacitor 7-compatible release.");
assert.equal(pkg.dependencies["@capacitor/local-notifications"],"7.0.7","Local notifications plugin must match Capacitor 7.");
const capacitorConfig=JSON.parse(readFileSync(new URL("../capacitor.config.json",import.meta.url),"utf8"));
assert.equal(capacitorConfig.android.useLegacyBridge,true,"Background geolocation requires the Android legacy bridge.");

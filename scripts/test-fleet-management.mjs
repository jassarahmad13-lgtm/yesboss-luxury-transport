import assert from "node:assert/strict";
import fs from "node:fs";

const app = fs.readFileSync("public/app.js", "utf8");
const fleetMigration = fs.readFileSync("supabase/migrations/20261215180000_strengthen_fleet_vehicle_assignment_integrity.sql", "utf8");
const driverMigration = fs.readFileSync("supabase/migrations/20261215181000_validate_active_driver_vehicle_assignments.sql", "utf8");

assert.match(app, /async function loadVehicles\(\)/, "Fleet register must load vehicles.");
assert.match(app, /async function editVehicle\(vehicleId\)/, "Fleet register must support editing.");
assert.match(app, /async function saveVehicle\(event\)/, "Fleet register must save vehicle records.");
assert.match(app, /async function removeVehicle\(vehicleId\)/, "Fleet register must support safe removal.");
assert.match(app, /async function exportFleetRegister\(\)/, "Fleet register must export to Excel.");
assert.match(app, /async function loadFleetCompliance\(\)/, "Fleet register must show compliance alerts.");
assert.match(app, /This driver already has a vehicle assigned/, "Duplicate driver assignments must have a clear error.");
assert.match(app, /This plate number is already registered/, "Duplicate normalized plates must have a clear error.");
assert.match(app, /toUpperCase\(\)\.replace\(\/\\\\s\+\/g, " "\)/, "Plate values must be stored in a consistent display format.");
assert.match(driverMigration, /Only an active driver profile can be assigned to a vehicle/, "Database must reject inactive/non-driver assignments.");
assert.match(fleetMigration, /vehicles_plate_number_normalized_key/, "Plate uniqueness must ignore spaces and case.");
assert.match(fleetMigration, /vehicles_driver_id_unique/, "A driver must have at most one linked vehicle.");
assert.match(fleetMigration, /sync_vehicle_driver_profile_link/, "Profile and fleet vehicle links must stay synchronized.");
assert.match(fleetMigration, /clear_vehicle_driver_profile_link_before_delete/, "Vehicle deletion must clear the profile link before the foreign-key check.");
assert.match(fleetMigration, /before delete on public\.vehicles/, "The profile reference must be cleared before vehicle deletion.");
assert.match(fleetMigration, /security definer[\s\S]*set search_path = pg_catalog, public/, "Profile sync must use a fixed search path.");
assert.match(driverMigration, /v_active is distinct from true/, "Only active driver profiles may be assigned.");
console.log("Fleet Management checks passed.");

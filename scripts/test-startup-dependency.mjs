import fs from "node:fs";
import assert from "node:assert/strict";

const app = fs.readFileSync("public/app.js", "utf8");
const html = fs.readFileSync("public/index.html", "utf8");

assert.match(app, /window\.supabase\?\.createClient/);
assert.match(app, /if \(db\) db\.auth\.onAuthStateChange/);
assert.match(app, /if \(!db\)\s*\{\s*showStartupDependencyError\(\);\s*return;/);
assert.match(app, /function showStartupDependencyError\(\)/);
assert.match(app, /data-yb-startup-retry/);
assert.match(html, /@supabase\/supabase-js@2\.121\.0/);
assert.doesNotMatch(html, /@supabase\/supabase-js@2(["'\/])/);
console.log("PASS: missing Supabase SDK fails gracefully; CDN dependency is version-pinned.");

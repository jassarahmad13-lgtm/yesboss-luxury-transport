import { copyFile, mkdir, access, appendFile } from "node:fs/promises";
import { constants } from "node:fs";
import { dirname, resolve } from "node:path";

const candidates = [
  resolve("node_modules/@supabase/supabase-js/dist/umd/supabase.js"),
  resolve("node_modules/@supabase/supabase-js/dist/umd/supabase.min.js"),
];
let source;
for (const candidate of candidates) {
  try { await access(candidate, constants.R_OK); source = candidate; break; } catch {}
}
if (!source) {
  throw new Error("Supabase UMD bundle was not found after npm install; refusing to build an app that cannot sign in.");
}
const destination = resolve("public/vendor/supabase.js");
await mkdir(dirname(destination), { recursive: true });
await copyFile(source, destination);
// Some embedded WebViews do not expose the UMD top-level var consistently.
// Publish the expected namespace explicitly before app.js runs.
await appendFile(destination, "\n; if (typeof window !== \"undefined\" && typeof supabase !== \"undefined\") { window.supabase = window.supabase || supabase; }\n");
console.log("Bundled Supabase browser SDK locally and exposed window.supabase.");

import { copyFile, mkdir, access, readFile, writeFile } from "node:fs/promises";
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
// Assign the UMD export directly to the WebView global. Do not rely on
// classic-script top-level var/global binding behavior in embedded WebViews.
const bundle = await readFile(destination, "utf8");
if (!bundle.startsWith("var supabase=")) {
  throw new Error("Unexpected Supabase UMD wrapper; refusing to build an unverified SDK bundle.");
}
await writeFile(destination, bundle.replace(/^var supabase=/, "window.supabase="));
console.log("Bundled Supabase browser SDK with a direct window.supabase assignment.");

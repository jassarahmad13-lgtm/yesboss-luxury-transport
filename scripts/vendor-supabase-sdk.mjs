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
const appDestination = resolve("public/app.js");
await mkdir(dirname(destination), { recursive: true });
await copyFile(source, destination);
// Assign the UMD export directly to the WebView global.
const bundle = await readFile(destination, "utf8");
if (!bundle.startsWith("var supabase=")) {
  throw new Error("Unexpected Supabase UMD wrapper; refusing to build an unverified SDK bundle.");
}
const browserBundle = bundle.replace(/^var supabase=/, "window.supabase=");
await writeFile(destination, browserBundle);
// Put the SDK at the beginning of app.js, the entry script confirmed to load in Android WebView.
const app = await readFile(appDestination, "utf8");
const marker = "/* YESBOSS_SUPABASE_SDK_BUNDLE */";
if (!app.startsWith(marker)) {
  await writeFile(appDestination, marker + "\n" + browserBundle + "\n\n" + app);
}
console.log("Embedded Supabase SDK at the start of public/app.js for WebView-safe startup.");

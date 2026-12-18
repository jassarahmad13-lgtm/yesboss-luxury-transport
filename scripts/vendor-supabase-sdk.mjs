import { copyFile, mkdir, access, readFile, writeFile } from "node:fs/promises";
import { constants } from "node:fs";
import { dirname, resolve } from "node:path";
import vm from "node:vm";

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

function downlevelLogicalAssignments(input) {
  let output = "";
  let cursor = 0;
  while (cursor < input.length) {
    const orAt = input.indexOf("||=", cursor);
    const andAt = input.indexOf("&&=", cursor);
    const operatorAt = orAt < 0 ? andAt : andAt < 0 ? orAt : Math.min(orAt, andAt);
    if (operatorAt < 0) {
      output += input.slice(cursor);
      break;
    }

    const operator = input.slice(operatorAt, operatorAt + 3);
    let lhsEnd = operatorAt - 1;
    while (lhsEnd >= 0 && /\s/.test(input[lhsEnd])) lhsEnd--;
    let lhsStart = lhsEnd;
    while (lhsStart >= 0 && /[\w$.]/.test(input[lhsStart])) lhsStart--;
    const lhs = input.slice(lhsStart + 1, lhsEnd + 1);
    if (!/^[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*$/.test(lhs)) {
      output += input.slice(cursor, operatorAt + 3);
      cursor = operatorAt + 3;
      continue;
    }

    let end = operatorAt + 3;
    let parens = 0, brackets = 0, braces = 0, quote = null, escaped = false;
    for (; end < input.length; end++) {
      const ch = input[end];
      if (quote) {
        if (escaped) { escaped = false; continue; }
        if (ch === "\\") { escaped = true; continue; }
        if (ch === quote) quote = null;
        continue;
      }
      if (ch === "'" || ch === '"' || ch === "`") { quote = ch; continue; }
      if (ch === "(") parens++;
      else if (ch === ")") { if (parens === 0) break; parens--; }
      else if (ch === "[") brackets++;
      else if (ch === "]") { if (brackets === 0) break; brackets--; }
      else if (ch === "{") braces++;
      else if (ch === "}") { if (braces === 0) break; braces--; }
      else if ((ch === "," || ch === ";") && parens === 0 && brackets === 0 && braces === 0) break;
    }

    const rhs = input.slice(operatorAt + 3, end).trim();
    if (!rhs) {
      output += input.slice(cursor, operatorAt + 3);
      cursor = operatorAt + 3;
      continue;
    }
    output += input.slice(cursor, lhsStart + 1) +
      `(${lhs}${operator === "||=" ? "||" : "&&"}(${lhs}=${rhs}))`;
    cursor = end;
  }
  return output;
}

const destination = resolve("public/vendor/supabase.js");
const appDestination = resolve("public/app.js");
await mkdir(dirname(destination), { recursive: true });
await copyFile(source, destination);
const bundle = await readFile(destination, "utf8");
if (!bundle.startsWith("var supabase=")) {
  throw new Error("Unexpected Supabase UMD wrapper; refusing to build an unverified SDK bundle.");
}

// Android 11 WebView versions can predate logical-assignment operators.
// Downlevel only ||= and &&= while preserving the upstream UMD bundle.
const browserBundle = downlevelLogicalAssignments(bundle.replace(/^var supabase=/, "window.supabase="));
if (/\|\|=|&&=/.test(browserBundle)) {
  throw new Error("Supabase SDK still contains unsupported logical-assignment syntax.");
}

// Execute the exact generated browser bundle in a browser-like global to verify its export.
const sandbox = {
  console, setTimeout, clearTimeout, URL, URLSearchParams, AbortController,
  Headers, Request, Response, fetch, FormData, Blob,
};
sandbox.window = sandbox;
sandbox.self = sandbox;
sandbox.globalThis = sandbox;
vm.runInNewContext(browserBundle, sandbox, { timeout: 10000 });
if (typeof sandbox.supabase?.createClient !== "function") {
  throw new Error("Generated Supabase browser bundle does not expose window.supabase.createClient.");
}

await writeFile(destination, browserBundle);
const app = await readFile(appDestination, "utf8");
const marker = "/* YESBOSS_SUPABASE_SDK_BUNDLE */";
if (!app.startsWith(marker)) {
  await writeFile(appDestination, marker + "\n" + browserBundle + "\n\n" + app);
}
console.log("Supabase SDK bundled, Android WebView compatibility checked, and createClient export verified.");

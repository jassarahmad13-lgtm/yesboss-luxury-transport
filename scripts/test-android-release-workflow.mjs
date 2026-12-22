import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const workflow = readFileSync(new URL("../.github/workflows/android-release.yml", import.meta.url), "utf8");
assert.match(workflow, /workflow_dispatch:/, "Signed release must remain manually triggered.");
assert.match(workflow, /ref: integration\\/company-pilot-20261222/, "Release must build from the accepted company-pilot branch.");
assert.match(workflow, /secrets\\.ANDROID_KEYSTORE_BASE64/, "Release must read the protected keystore secret.");
assert.match(workflow, /secrets\\.ANDROID_KEYSTORE_PASSWORD/, "Release must read the protected keystore password.");
assert.match(workflow, /keyAlias "yesboss-upload"/, "Release signing must use the permanent YESBOSS upload alias.");
assert.match(workflow, /p\\.write_text\\(text\\.rstrip\\(\\) \\+ "\\\\n\\\\n" \\+ signing \\+ "\\\\n"\\)/,
  "Gradle signing block must be separated with actual newline characters, not literal backslash-n text.");
assert.match(workflow, /assembleRelease bundleRelease/, "Release workflow must build APK and AAB.");
assert.match(workflow, /verify --verbose --print-certs app\\/build\\/outputs\\/apk\\/release\\/app-release\\.apk/, "Release workflow must verify the APK signature.");
assert.match(workflow, /YESBOSS-SIGNED-RELEASE/, "Signed outputs must be uploaded as a release artifact.");
assert.doesNotMatch(workflow, /echo\\s+["']?\\$KEYSTORE_BASE64["']?\\s*(?:\\n|$)/,
  "The private keystore must never be printed to logs; piping it directly to base64 decode is allowed.");

console.log("YESBOSS signed Android release workflow guards passed.");

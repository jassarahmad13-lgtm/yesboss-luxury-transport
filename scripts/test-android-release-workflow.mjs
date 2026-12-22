import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const workflow = readFileSync(new URL("../.github/workflows/android-release.yml", import.meta.url), "utf8");
assert.ok(workflow.includes("workflow_dispatch:"), "Signed release must remain manually triggered.");
assert.ok(workflow.includes("ref: integration/company-pilot-20261222"), "Release must build from the accepted company-pilot branch.");
assert.ok(workflow.includes("secrets.ANDROID_KEYSTORE_BASE64"), "Release must read the protected keystore secret.");
assert.ok(workflow.includes("secrets.ANDROID_KEYSTORE_PASSWORD"), "Release must read the protected keystore password.");
assert.ok(workflow.includes('keyAlias "yesboss-upload"'), "Release signing must use the permanent YESBOSS upload alias.");
assert.ok(workflow.includes('p.write_text(text.rstrip() + "\\\\n\\\\n" + signing + "\\\\n")'),
  "Gradle signing block must be separated with actual newline characters, not literal backslash-n text.");
assert.ok(workflow.includes("assembleRelease bundleRelease"), "Release workflow must build APK and AAB.");
assert.ok(workflow.includes("verify --verbose --print-certs app/build/outputs/apk/release/app-release.apk"), "Release workflow must verify the APK signature.");
assert.ok(workflow.includes("YESBOSS-SIGNED-RELEASE"), "Signed outputs must be uploaded as a release artifact.");
assert.ok(workflow.includes('echo "$KEYSTORE_BASE64" | base64 --decode'), "Keystore must be piped directly into base64 decode.");
assert.ok(!workflow.includes('echo "$KEYSTORE_BASE64"\n'), "The private keystore must never be printed to logs.");

console.log("YESBOSS signed Android release workflow guards passed.");

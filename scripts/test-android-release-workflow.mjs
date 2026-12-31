import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const workflow = readFileSync(new URL("../.github/workflows/android-release.yml", import.meta.url), "utf8");
assert.ok(workflow.includes("workflow_dispatch:"), "Signed release must remain manually triggered.");
assert.ok(workflow.includes("ref: main"), "Signed release must build from the latest validated main branch.");
assert.ok(workflow.includes("Verify Firebase package matches the Android application ID"), "Release must verify Firebase package alignment before Gradle.");
assert.ok(workflow.includes("registeredPackages.includes(capacitor.appId)"), "Release must reject a Firebase/Android package mismatch.");
const capacitor = JSON.parse(readFileSync(new URL("../capacitor.config.json", import.meta.url), "utf8"));
const packageJson = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
assert.equal(packageJson.version, "1.2.6", "The next company release must use the approved v1.2.5 release version.");
assert.equal(capacitor.appId, "com.yesboss.luxurytransport", "Android application ID must match the registered Firebase Android app.");
assert.ok(!workflow.includes("integration/company-pilot-20261222"), "Signed release must not build from the stale company-pilot integration branch.");
assert.ok(workflow.includes("secrets.ANDROID_KEYSTORE_BASE64"), "Release must read the protected keystore secret.");
assert.ok(workflow.includes("secrets.ANDROID_KEYSTORE_PASSWORD"), "Release must read the protected keystore password.");
assert.ok(workflow.includes("keytool -list -v -keystore android/app/yesboss-upload-key.jks"), "Release must detect the alias from the uploaded original keystore.");
assert.ok(workflow.includes('export ANDROID_KEY_ALIAS="$KEY_ALIAS"'), "Gradle must use the alias detected from the original key.");
assert.ok(workflow.includes('alias = os.environ["ANDROID_KEY_ALIAS"]'), "The signing step must read the detected alias.");
assert.ok(workflow.includes('signing = signing.replace("__ALIAS__", json.dumps(alias))'), "The detected alias must be embedded into Gradle for the later build step.");
assert.ok(workflow.includes("keyAlias __ALIAS__"), "Gradle must use the detected alias, not a hard-coded alias.");
assert.ok(workflow.includes('keyPassword System.getenv("ANDROID_KEY_PASSWORD")'), "Release must support a distinct key password.");
assert.ok(workflow.includes("secrets.ANDROID_KEY_PASSWORD || secrets.ANDROID_KEYSTORE_PASSWORD"), "Key password must fall back to the store password when they are identical.");
assert.ok(workflow.includes("ANDROID_KEY_PASSWORD: ${{ secrets.ANDROID_KEY_PASSWORD || secrets.ANDROID_KEYSTORE_PASSWORD }}"), "Gradle build must receive the key password in its own workflow step.");
assert.ok(workflow.includes(String.raw`p.write_text(text.rstrip() + "\n\n" + signing + "\n")`),
  "Gradle signing block must use Python newline escapes, not literal backslash-n text.");
assert.ok(workflow.includes("Set Android app version for update compatibility"), "Release must set Android version metadata explicitly.");
assert.ok(workflow.includes("version_code = 2000 + int(os.environ[\"GITHUB_RUN_NUMBER\"])"), "Version code must be greater than the installed v1.2.2 build (2250).");
assert.ok(workflow.includes("version_code <= 2250"), "Release must reject a versionCode that could downgrade the installed v1.2.2 app.");
assert.ok(workflow.includes("EXPECTED_VERSION_CODE"), "APK metadata must be checked against the generated version code.");
assert.ok(workflow.includes("ACTUAL_VERSION_CODE") && workflow.includes("ACTUAL_APP_VERSION"), "APK manifest versionName and versionCode must be verified.");
assert.ok(workflow.includes("assembleRelease bundleRelease"), "Release workflow must build APK and AAB.");
assert.ok(workflow.includes("verify --verbose --print-certs app/build/outputs/apk/release/app-release.apk"), "Release workflow must verify the APK signature.");
assert.ok(workflow.includes("YESBOSS-SIGNED-RELEASE"), "Signed outputs must be uploaded as a release artifact.");
assert.ok(workflow.includes("drawable-nodpi/yesboss_launcher_foreground.png"), "Android 8+ adaptive icons must use the unique transparent YESBOSS foreground artwork.");
assert.ok(workflow.includes('("YESBOSS", wordmark_font, 92)'), "Adaptive launcher foreground must include the preferred YESBOSS wordmark concept.");
assert.ok(workflow.includes('android:drawable="@drawable/yesboss_launcher_foreground"'), "Adaptive icon XML must point to the unique YESBOSS foreground PNG.");
assert.ok(workflow.includes('Cinzel%5Bwght%5D.ttf'), "YESBOSS icon must use the selected Cinzel luxury serif font.");
assert.ok(workflow.includes("font.set_variation_by_axes([weight])"), "YESBOSS icon must apply the intended variable font weights.");
assert.ok(!workflow.includes("ic_launcher_foreground.xml"), "Do not use the ambiguous custom vector glyph for the launcher foreground.");
assert.ok(workflow.includes('EXPECTED_CERT_SHA256="36F9A5274F879B35193456DBB8BC69C861BD608E833E1A9275BD574C3D8C06BF"'), "Release must match the certificate of the currently installed YESBOSS app.");
assert.ok(workflow.includes("Signer: certificate SHA-256 digest:"), "Release must parse the certificate fingerprint from apksigner output.");
assert.ok(workflow.includes("tr -d ':' | tr '[:lower:]' '[:upper:]'"), "Release must normalize the actual certificate fingerprint before comparison.");
assert.ok(workflow.includes('if [ "$ACTUAL_CERT_SHA256" != "$EXPECTED_CERT_SHA256" ]; then'), "Release must stop when the signing certificate does not match the installed app.");
assert.ok(workflow.includes("Refusing to publish an APK that cannot update the installed YESBOSS app."), "A mismatched signing key must never be published as an update.");
assert.ok(workflow.includes('echo "$KEYSTORE_BASE64" | base64 --decode > android/app/yesboss-upload-key.jks'),
  "Keystore must be decoded directly into a file without printing its contents.");

console.log("YESBOSS signed Android release workflow guards passed.");

# YESBOSS Android Release Signing Setup

This project uses one permanent Android signing key. Keep the keystore and its passwords private and backed up. Never commit them to this public repository.

## One-time GitHub setup

Open the repository:
https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport

Then go to **Settings → Secrets and variables → Actions → New repository secret** and add these three secrets exactly:

1. `ANDROID_KEYSTORE_BASE64` — paste the complete one-line contents of the private `keystore-base64.txt` file.
2. `ANDROID_KEYSTORE_PASSWORD` — use the password from the private credentials file.\n3. `GOOGLE_SERVICES_JSON_BASE64` — Base64-encode the Firebase Android `google-services.json` file for package `com.yesboss.luxurytransport`, then paste the complete one-line Base64 output. This is required for Android push notifications. Keep the Firebase service-account private key out of GitHub source code; it belongs in Supabase Edge Function Secrets.

The key alias is already configured as `yesboss-release`, and the key password is the same as the store password. Do not paste the password into source files, issues, or pull requests.

## Build the APK

Go to **Actions → YESBOSS Android Release → Run workflow** and select branch `feature/bulk-booking-dispatch`.

The workflow validates the web app, creates the Capacitor Android project, builds a signed Release APK, verifies its signature, and uploads the APK as the `YESBOSS-Android-Release` artifact. Download the artifact ZIP and extract `YESBOSS-Android-Release.apk`.

The APK is sideloadable; Google Play publication is a separate later task.

## Critical

Never lose the keystore or passwords. Every future update installed over this app must be signed with this exact same key. Losing it means Android will not accept in-place updates signed with a different key.

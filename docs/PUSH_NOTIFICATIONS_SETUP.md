# YESBOSS Push Notifications

The push sender Edge Function is deployed as `yesboss-send-push`. It sends Firebase Cloud Messaging (FCM) HTTP v1 notifications to the active Android tokens in `push_device_tokens` when a booking is assigned or its status changes.

## Required private configuration

Never commit Firebase service-account JSON, private keys, or webhook secrets.

1. Create a Firebase project and register an Android app with package ID `com.yesboss.luxurytransport`.
2. Download that app's `google-services.json`. Base64-encode the file and add it to GitHub Actions as `GOOGLE_SERVICES_JSON_BASE64`. The Android release workflow places it at `android/app/google-services.json` and applies the Google Services Gradle plugin before building. Do not commit the file.
3. In Firebase Console > Project settings > Service accounts, generate a private key JSON for a service account with Firebase Cloud Messaging permissions.
4. In Supabase Dashboard > Edge Functions > Secrets, add:
   - `FIREBASE_SERVICE_ACCOUNT_JSON`: the complete service-account JSON text.
   - `YESBOSS_PUSH_WEBHOOK_SECRET`: the matching shared webhook secret supplied privately to the project owner.
5. The database Vault secret named `yesboss_push_webhook_secret` is already provisioned. The booking trigger calls the deployed function with this secret.
6. Rebuild and install the signed Android app after Firebase Android configuration is included. Sign in on the phone and allow notifications.

## Current limitation

The sender and database trigger are deployed, but actual delivery remains inactive until the Firebase service account secret and matching Edge Function secret are configured, and the Android build includes `google-services.json`. The Android app must be rebuilt after Firebase configuration so FCM can issue a device token.

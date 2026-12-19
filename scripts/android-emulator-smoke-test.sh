#!/bin/sh
# Run as one shell process: android-emulator-runner executes each script line separately.
set -eu

adb wait-for-device
adb logcat -c

install_ok=false
attempt=1
while [ "$attempt" -le 3 ]; do
  if adb install --no-streaming -r release-output/YESBOSS-Android-Release.apk; then
    install_ok=true
    break
  fi
  echo "APK installation attempt $attempt failed; waiting for Android package service."
  sleep 10
  adb wait-for-device
  attempt=$((attempt + 1))
done

if [ "$install_ok" != "true" ]; then
  echo "::error::Could not install the signed APK after three attempts. Emulator diagnostics follow."
  adb shell getprop sys.boot_completed || true
  adb shell service check package || true
  adb logcat -d -v time | tail -n 500 || true
  exit 1
fi

adb shell am force-stop com.yesboss.luxurytransport
adb shell am start -W -n com.yesboss.luxurytransport/.MainActivity
sleep 20

# Save a visual artifact for review. Android's headless uiautomator exposes the
# native WebView container but does not reliably expose HTML text inside it.
adb exec-out screencap -p > release-output/yesboss-startup.png

if ! adb shell pidof com.yesboss.luxurytransport >/dev/null; then
  echo "::error::YESBOSS process exited after launch. Android logcat follows."
  adb logcat -d -v time | tail -n 800 || true
  exit 1
fi

if ! adb shell dumpsys activity activities | grep -E 'mResumedActivity|topResumedActivity' | grep -F 'com.yesboss.luxurytransport'; then
  echo "::error::YESBOSS did not remain in the foreground. Android logcat follows."
  adb logcat -d -v time | tail -n 800 || true
  exit 1
fi

# Keep diagnostics bounded: uiautomator dump can hang indefinitely on headless
# Android emulators and does not reveal HTML text inside the WebView anyway.
if command -v timeout >/dev/null 2>&1; then
  timeout 15s adb shell uiautomator dump /sdcard/yesboss-window.xml >/dev/null 2>&1 ||     echo "::warning::uiautomator diagnostics timed out; continuing with screenshot and logcat."
else
  echo "::warning::timeout utility unavailable; skipping optional uiautomator diagnostics."
fi
test -s release-output/yesboss-startup.png

# WebView console.log messages are not consistently forwarded to Android logcat.
# Verify the actual rendered login screen from the emulator screenshot instead.
if ! command -v tesseract >/dev/null 2>&1; then
  echo "::error::Tesseract OCR is required to verify the rendered login screen."
  exit 1
fi
tesseract release-output/yesboss-startup.png release-output/yesboss-startup-ocr 2>/dev/null
OCR_TEXT="$(cat release-output/yesboss-startup-ocr.txt)"
printf '%s\\n' "$OCR_TEXT"
if ! printf '%s\\n' "$OCR_TEXT" | grep -Eiq 'Office Login'; then
  echo "::error::YESBOSS Office Login heading was not detected in the Android screenshot."
  exit 1
fi
if ! printf '%s\\n' "$OCR_TEXT" | grep -Eiq 'Email Address'; then
  echo "::error::YESBOSS email field was not detected in the Android screenshot."
  exit 1
fi

# Fail on an Android-native fatal crash even if the process briefly restarts.
if adb logcat -d -v time | grep -E 'FATAL EXCEPTION|Fatal signal [0-9]|Force finishing activity.*com\.yesboss\.luxurytransport'; then
  echo "::error::Android reported a fatal YESBOSS startup crash."
  adb logcat -d -v time | tail -n 800 || true
  exit 1
fi

adb logcat -d -v time | grep -E 'YESBOSS|Capacitor|chromium|AndroidRuntime' | tail -n 250 > release-output/yesboss-startup-log.txt || true
echo "YESBOSS Android process remained active and the Office Login screen plus email field were verified by OCR from the emulator screenshot."

# If a dedicated active Office Staff test account is configured as GitHub
# Actions secrets, exercise the real Supabase sign-in and office dashboard.
# Credentials are never printed or stored in the diagnostics artifact.
if [ -n "${YESBOSS_SMOKE_EMAIL:-}" ] && [ -n "${YESBOSS_SMOKE_PASSWORD:-}" ]; then
  echo "Running optional authenticated Office dashboard smoke test."
  adb shell input tap 450 1450
  sleep 2
  adb shell input text "$(printf '%s' "$YESBOSS_SMOKE_EMAIL" | sed 's/ /%s/g')"
  adb shell input keyevent 61
  # adb shell executes a remote shell command; escape dollar signs so a
  # password containing a literal '
  # The captured PNG is 928x1600 while adb input uses the emulator's logical
  # 1080x1920 space; using PNG pixels directly taps the password field instead.
  sleep 2
  adb shell input keyevent 4
  sleep 2
  adb shell input tap 540 1015
  sleep 5

  authenticated=false
  attempt=1
  while [ "$attempt" -le 12 ]; do
    sleep 5
    adb exec-out screencap -p > release-output/yesboss-authenticated.png
    tesseract release-output/yesboss-authenticated.png release-output/yesboss-authenticated-ocr 2>/dev/null || true
    AUTH_OCR="$(cat release-output/yesboss-authenticated-ocr.txt 2>/dev/null || true)"
    if printf '%s\n' "$AUTH_OCR" | grep -Eiq 'NEW BOOKING|OPERATIONS AT A GLANCE|DISPATCH BOARD'; then
      authenticated=true
      break
    fi
    if printf '%s\n' "$AUTH_OCR" | grep -Eiq 'Invalid login|Invalid email|inactive|Access denied|Email not confirmed'; then
      echo "::error::Office smoke-test credentials were rejected or the account is not approved."
      break
    fi
    attempt=$((attempt + 1))
  done

  if [ "$authenticated" != "true" ]; then
    echo "::error::Authenticated Office dashboard was not detected after sign-in."
    adb logcat -d -v time | tail -n 800 > release-output/yesboss-startup-log.txt || true
    adb logcat -d -v time | tail -n 800 || true
    exit 1
  fi
  echo "Authenticated Office dashboard was detected on the Android emulator."
  adb logcat -d -v time | grep -E 'YESBOSS|Capacitor|chromium|AndroidRuntime' | tail -n 400 >> release-output/yesboss-startup-log.txt || true
else
  echo "::warning::Authenticated dashboard test skipped. Add YESBOSS_SMOKE_EMAIL and YESBOSS_SMOKE_PASSWORD as GitHub Actions secrets to enable it."
fi
 is not expanded as a shell variable.
  PASSWORD_FOR_ADB="$(printf '%s' "$YESBOSS_SMOKE_PASSWORD" | sed -e 's/ /%s/g' -e 's/\\$/\\\\$/g')"
  adb shell input text "$PASSWORD_FOR_ADB"
  # Dismiss the IME, then submit using Android's logical display coordinates.
  # The captured PNG is 928x1600 while adb input uses the emulator's logical
  # 1080x1920 space; using PNG pixels directly taps the password field instead.
  sleep 2
  adb shell input keyevent 4
  sleep 2
  adb shell input tap 540 1015
  sleep 5

  authenticated=false
  attempt=1
  while [ "$attempt" -le 12 ]; do
    sleep 5
    adb exec-out screencap -p > release-output/yesboss-authenticated.png
    tesseract release-output/yesboss-authenticated.png release-output/yesboss-authenticated-ocr 2>/dev/null || true
    AUTH_OCR="$(cat release-output/yesboss-authenticated-ocr.txt 2>/dev/null || true)"
    if printf '%s\n' "$AUTH_OCR" | grep -Eiq 'NEW BOOKING|OPERATIONS AT A GLANCE|DISPATCH BOARD'; then
      authenticated=true
      break
    fi
    if printf '%s\n' "$AUTH_OCR" | grep -Eiq 'Invalid login|Invalid email|inactive|Access denied|Email not confirmed'; then
      echo "::error::Office smoke-test credentials were rejected or the account is not approved."
      break
    fi
    attempt=$((attempt + 1))
  done

  if [ "$authenticated" != "true" ]; then
    echo "::error::Authenticated Office dashboard was not detected after sign-in."
    adb logcat -d -v time | tail -n 800 > release-output/yesboss-startup-log.txt || true
    adb logcat -d -v time | tail -n 800 || true
    exit 1
  fi
  echo "Authenticated Office dashboard was detected on the Android emulator."
  adb logcat -d -v time | grep -E 'YESBOSS|Capacitor|chromium|AndroidRuntime' | tail -n 400 >> release-output/yesboss-startup-log.txt || true
else
  echo "::warning::Authenticated dashboard test skipped. Add YESBOSS_SMOKE_EMAIL and YESBOSS_SMOKE_PASSWORD as GitHub Actions secrets to enable it."
fi

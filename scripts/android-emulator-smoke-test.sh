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

# A live Android process alone is not proof that the Capacitor/WebView UI rendered.
# Dump the accessibility tree and require the real login/demo screen, not the HTML loading placeholder.
adb shell uiautomator dump /sdcard/yesboss-window.xml >/dev/null
adb pull /sdcard/yesboss-window.xml release-output/yesboss-window.xml >/dev/null
if grep -q 'Loading application' release-output/yesboss-window.xml; then
  echo "::error::YESBOSS remained on its initial Loading application screen."
  adb logcat -d -v time | tail -n 800 || true
  exit 1
fi
if ! grep -Eqi 'Office Login|Sign in to your YESBOSS account|YESBOSS Interactive Demo' release-output/yesboss-window.xml; then
  echo "::error::YESBOSS process is alive but its expected app screen was not detected."
  cat release-output/yesboss-window.xml || true
  adb logcat -d -v time | tail -n 800 || true
  exit 1
fi

# Fail on an Android-native fatal crash even if the process briefly restarts.
if adb logcat -d -v time | grep -E 'FATAL EXCEPTION|Fatal signal [0-9]|Force finishing activity.*com\.yesboss\.luxurytransport'; then
  echo "::error::Android reported a fatal YESBOSS startup crash."
  adb logcat -d -v time | tail -n 800 || true
  exit 1
fi

adb logcat -d -v time | grep -E 'YESBOSS|Capacitor|chromium|AndroidRuntime' | tail -n 250 > release-output/yesboss-startup-log.txt || true
echo "YESBOSS login screen rendered and remained active in the Android emulator for 20 seconds."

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
  adb logcat -d -v time | tail -n 300 || true
  exit 1
fi

adb shell am force-stop com.yesboss.luxurytransport
adb shell am start -W -n com.yesboss.luxurytransport/.MainActivity
sleep 20

if ! adb shell pidof com.yesboss.luxurytransport >/dev/null; then
  echo "::error::YESBOSS process exited after launch. Android logcat follows."
  adb logcat -d -v time | tail -n 500 || true
  exit 1
fi

if ! adb shell dumpsys activity activities | grep -E 'mResumedActivity|topResumedActivity' | grep -F 'com.yesboss.luxurytransport'; then
  echo "::error::YESBOSS did not remain in the foreground. Android logcat follows."
  adb logcat -d -v time | tail -n 500 || true
  exit 1
fi

echo "YESBOSS remained running in the Android emulator for 20 seconds."

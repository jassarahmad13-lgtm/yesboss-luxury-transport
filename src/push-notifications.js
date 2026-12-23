import { Capacitor } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";

let activeDb = null;
let activeUserId = null;
let activeDeviceId = null;
let listenersReady = false;
let registrationInProgress = false;

function getDeviceId() {
  const key = "yesboss_push_device_id";
  let value = localStorage.getItem(key);
  if (!value) {
    value = globalThis.crypto?.randomUUID?.() ||
      "yb-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
    localStorage.setItem(key, value);
  }
  return value;
}

async function saveToken(tokenValue) {
  if (!activeDb || !activeUserId || !activeDeviceId || !tokenValue) return;
  const now = new Date().toISOString();
  const { error } = await activeDb.from("push_device_tokens").upsert({
    user_id: activeUserId,
    device_id: activeDeviceId,
    fcm_token: tokenValue,
    platform: Capacitor.getPlatform() || "android",
    is_active: true,
    updated_at: now,
    last_seen_at: now,
  }, { onConflict: "user_id,device_id" });
  if (error) {
    console.error("YESBOSS push token registration failed:", error.message);
  }
}

async function installListeners() {
  if (listenersReady) return;
  await PushNotifications.addListener("registration", ({ value }) => {
    void saveToken(value);
  });
  await PushNotifications.addListener("registrationError", (error) => {
    console.warn("YESBOSS native push registration failed:", error?.error || "Unknown error");
  });
  await PushNotifications.addListener("pushNotificationReceived", (notification) => {
    const title = notification?.title || "YESBOSS notification";
    const body = notification?.body || "You have a booking update.";
    if (typeof window.showYesbossToast === "function") window.showYesbossToast(title, body);
  });
  await PushNotifications.addListener("pushNotificationActionPerformed", ({ notification }) => {
    const data = notification?.data || {};
    window.dispatchEvent(new CustomEvent("yesboss:push-open", {
      detail: {
        bookingId: data.booking_id || "",
        bookingReference: data.booking_reference || "",
        status: data.status || "",
      },
    }));
    if (typeof window.showYesbossToast === "function") {
      window.showYesbossToast(notification?.title || "YESBOSS", notification?.body || "Opening booking update.");
    }
  });
  listenersReady = true;
}

export async function initializePushNotifications(db, userId) {
  if (!Capacitor.isNativePlatform() || !db || !userId || registrationInProgress) return false;
  registrationInProgress = true;
  activeDb = db;
  activeUserId = userId;
  activeDeviceId = getDeviceId();

  try {
    await installListeners();
    if (Capacitor.getPlatform() === "android") {
      await PushNotifications.createChannel({
        id: "yesboss-bookings",
        name: "YESBOSS Bookings",
        description: "Booking assignments and status updates",
        importance: 5,
        vibration: true,
      }).catch((error) => console.warn("YESBOSS notification channel setup:", error?.message || error));
    }

    let permission = await PushNotifications.checkPermissions();
    if (permission.receive === "prompt" || permission.receive === "prompt-with-rationale") {
      permission = await PushNotifications.requestPermissions();
    }
    if (permission.receive !== "granted") return false;

    await PushNotifications.register();
    return true;
  } catch (error) {
    console.warn("YESBOSS push setup unavailable:", error?.message || error);
    return false;
  } finally {
    registrationInProgress = false;
  }
}

export async function deactivatePushNotifications(db, userId) {
  if (!db || !userId) return;
  // Session restoration can reload this module. Reuse the persistent install
  // ID so logout still removes the current device token after a page reload.
  const deviceId = activeDeviceId || getDeviceId();
  if (activeUserId === userId) activeUserId = null;
  const { error } = await db.from("push_device_tokens")
    .delete()
    .eq("user_id", userId)
    .eq("device_id", deviceId);
  if (error) console.warn("YESBOSS push token cleanup failed:", error.message);
  if (activeUserId === null) {
    activeDb = null;
    activeDeviceId = null;
  }
}

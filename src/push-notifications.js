import { Capacitor } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";

let activeDb = null;
let activeUserId = null;
let activeDeviceId = null;
let listenersReady = false;
let registrationPromise = null;
let registrationRetryCount = 0;
let registrationRetryTimer = null;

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
  // The FCM token belongs to the account currently authenticated on this
  // installation. A single-installation login switch must never retain the
  // previous account as the active recipient.
  const db = activeDb;
  const userId = activeUserId;
  const deviceId = activeDeviceId;
  if (!db || !userId || !deviceId || !tokenValue) return;

  const now = new Date().toISOString();
  const { error } = await db.from("push_device_tokens").upsert({
    user_id: userId,
    device_id: deviceId,
    fcm_token: tokenValue,
    platform: Capacitor.getPlatform() || "android",
    is_active: true,
    updated_at: now,
    last_seen_at: now,
  }, { onConflict: "user_id,device_id" });

  if (error) {
    console.error("YESBOSS push token registration failed:", error.message);
    return;
  }

  // Logout can happen while the network upsert is in flight. Remove a late
  // write so an old account cannot silently become a push recipient again.
  if (activeUserId !== userId || activeDeviceId !== deviceId) {
    const { error: cleanupError } = await db.from("push_device_tokens")
      .delete()
      .eq("user_id", userId)
      .eq("device_id", deviceId);
    if (cleanupError) console.warn("YESBOSS stale push token cleanup failed:", cleanupError.message);
  }
}

function scheduleRegistrationRetry() {
  if (!activeUserId || registrationRetryTimer || registrationRetryCount >= 3) return;
  const delays = [2000, 10000, 30000];
  const delay = delays[registrationRetryCount++];
  registrationRetryTimer = window.setTimeout(() => {
    registrationRetryTimer = null;
    const db = activeDb;
    const userId = activeUserId;
    if (db && userId) void initializePushNotifications(db, userId);
  }, delay);
}

async function installListeners() {
  if (listenersReady) return;
  await PushNotifications.addListener("registration", ({ value }) => {
    registrationRetryCount = 0;
    if (registrationRetryTimer) window.clearTimeout(registrationRetryTimer);
    registrationRetryTimer = null;
    void saveToken(value);
  });
  await PushNotifications.addListener("registrationError", (error) => {
    console.warn("YESBOSS native push registration failed:", error?.error || "Unknown error");
    scheduleRegistrationRetry();
  });
  window.addEventListener("online", () => {
    if (activeDb && activeUserId && !registrationPromise) {
      void initializePushNotifications(activeDb, activeUserId);
    }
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
        requestId: data.request_id || "",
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

async function registerCurrentInstallation() {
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
}

export async function initializePushNotifications(db, userId) {
  if (!Capacitor.isNativePlatform() || !db || !userId) return false;

  // Set the current account before checking for an in-flight registration.
  // If login switches A -> B while A is registering, B waits and then
  // registers again under B instead of being silently skipped.
  if (activeUserId !== userId) {
    registrationRetryCount = 0;
    if (registrationRetryTimer) window.clearTimeout(registrationRetryTimer);
    registrationRetryTimer = null;
  }
  activeDb = db;
  activeUserId = userId;
  activeDeviceId = getDeviceId();

  if (registrationPromise) {
    try { await registrationPromise; }
    catch (_) { /* The current account gets its own retry below. */ }
    if (activeUserId !== userId) return false;
  }

  const task = registerCurrentInstallation();
  registrationPromise = task;
  try {
    return await task;
  } catch (error) {
    console.warn("YESBOSS push setup unavailable:", error?.message || error);
    return false;
  } finally {
    if (registrationPromise === task) registrationPromise = null;
  }
}

export async function deactivatePushNotifications(db, userId) {
  if (!db || !userId) return;
  // Invalidate this account synchronously before awaiting the database delete.
  // A registration callback or late token upsert must not reactivate it.
  if (activeUserId === userId) {
    activeUserId = null;
    activeDb = null;
    activeDeviceId = null;
    registrationRetryCount = 0;
    if (registrationRetryTimer) window.clearTimeout(registrationRetryTimer);
    registrationRetryTimer = null;
  }

  const deviceId = getDeviceId();
  const { error } = await db.from("push_device_tokens")
    .delete()
    .eq("user_id", userId)
    .eq("device_id", deviceId);
  if (error) {
    console.warn("YESBOSS push token cleanup failed:", error.message);
    return false;
  }
  return true;
}

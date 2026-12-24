import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-yesboss-push-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function base64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function encodeJson(value: unknown): string {
  return base64Url(new TextEncoder().encode(JSON.stringify(value)));
}

function uniqueRecipientIds(values) {
  return [...new Set(values
    .filter((value) => typeof value === "string")
    .map((value) => value.trim())
    .filter(Boolean))];
}

const MAX_FCM_ATTEMPTS = 3;
const FCM_REQUEST_TIMEOUT_MS = 10000;

function isRetryableFcmStatus(status: number): boolean {
  return status === 408 || status === 429 || status >= 500;
}

function fcmRetryDelayMs(attempt: number): number {
  return 250 * (2 ** Math.max(0, attempt - 1));
}

async function sendFcmToken(
  token: string,
  accessToken: string,
  projectId: string,
  message: Record<string, unknown>,
): Promise<{ token: string; ok: boolean; status: number; errorCode: string; attempts: number }> {
  let lastStatus = 0;
  let lastErrorCode = "NETWORK_ERROR";
  for (let attempt = 1; attempt <= MAX_FCM_ATTEMPTS; attempt++) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), FCM_REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch(
        "https://fcm.googleapis.com/v1/projects/" + projectId + "/messages:send",
        {
          method: "POST",
          headers: { Authorization: "Bearer " + accessToken, "Content-Type": "application/json" },
          body: JSON.stringify({ message }),
          signal: controller.signal,
        },
      );
      const result = await response.json().catch(() => ({}));
      const errorCode = String(
        result?.error?.details?.find((detail: { errorCode?: string }) => detail?.errorCode)?.errorCode ||
        result?.error?.status || "",
      );
      if (response.ok) return { token, ok: true, status: response.status, errorCode: "", attempts: attempt };
      lastStatus = response.status;
      lastErrorCode = errorCode;
      if (!isRetryableFcmStatus(response.status)) {
        return { token, ok: false, status: response.status, errorCode, attempts: attempt };
      }
    } catch (error) {
      lastStatus = 0;
      lastErrorCode = error instanceof Error ? error.name || "NETWORK_ERROR" : "NETWORK_ERROR";
    } finally {
      clearTimeout(timeoutId);
    }
    if (attempt < MAX_FCM_ATTEMPTS) {
      await new Promise((resolve) => setTimeout(resolve, fcmRetryDelayMs(attempt)));
    }
  }
  return { token, ok: false, status: lastStatus, errorCode: lastErrorCode, attempts: MAX_FCM_ATTEMPTS };
}

async function getGoogleAccessToken(account: Record<string, string>): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const unsigned = encodeJson({ alg: "RS256", typ: "JWT" }) + "." + encodeJson({
    iss: account.client_email,
    scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  });
  const pem = account.private_key.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g, "");
  const key = await crypto.subtle.importKey(
    "pkcs8",
    Uint8Array.from(atob(pem), (c) => c.charCodeAt(0)),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = new Uint8Array(await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(unsigned),
  ));
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FCM_REQUEST_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion: unsigned + "." + base64Url(signature),
      }),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeoutId);
  }
  const data = await response.json();
  if (!response.ok || !data.access_token) throw new Error("Google OAuth failed: " + JSON.stringify(data));
  return data.access_token;
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405, headers: corsHeaders });

  const secret = Deno.env.get("YESBOSS_PUSH_WEBHOOK_SECRET");
  if (!secret || request.headers.get("x-yesboss-push-secret") !== secret) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const accountJson = Deno.env.get("FIREBASE_SERVICE_ACCOUNT_JSON");
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!accountJson || !supabaseUrl || !serviceKey) {
      return new Response(JSON.stringify({ error: "Firebase/Supabase server secrets are not configured" }), {
        status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const payload = await request.json();
    const row = payload.record || payload;
    const old = payload.old_record || {};
    const event = String(payload.type || "UPDATE").toUpperCase();
    const isCustomerRequest = payload.table === "customer_booking_requests" || event === "CUSTOMER_REQUEST";
    const assigned = row.assigned_driver;
    const assignedNow = !!assigned && assigned !== old.assigned_driver;
    const statusChanged = !!row.status && row.status !== old.status;
    const linkedBookingChanged = row.linked_booking_id !== old.linked_booking_id;

    if (isCustomerRequest) {
      if (!row.customer_user_id || (!statusChanged && !linkedBookingChanged)) {
        return new Response(JSON.stringify({ ok: true, skipped: true }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    } else if (!assigned && event !== "INSERT") {
      return new Response(JSON.stringify({ ok: true, skipped: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    } else if (assigned && !assignedNow && !statusChanged && event !== "INSERT") {
      return new Response(JSON.stringify({ ok: true, skipped: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Drivers receive assignment and status updates. Office receives new/assigned bookings
    // and only terminal status updates, avoiding noise for routine driver progress.
    const officeNotify = !isCustomerRequest && (event === "INSERT" || assignedNow ||
      ["completed", "cancelled"].includes(String(row.status || "").toLowerCase()));

    const recipientIds = isCustomerRequest ? [row.customer_user_id] : (assigned ? [assigned] : []);
    if (officeNotify) {
      const profileQuery = new URL("/rest/v1/profiles", supabaseUrl);
      profileQuery.searchParams.set("is_active", "eq.true");
      profileQuery.searchParams.set("role", "in.(admin,manager,staff)");
      profileQuery.searchParams.set("select", "id");
      const profileRes = await fetch(profileQuery, {
        headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey },
      });
      const staffRows = await profileRes.json();
      if (!profileRes.ok) throw new Error("Staff lookup failed: " + JSON.stringify(staffRows));
      recipientIds.push(...(staffRows || []).map((item: { id?: string }) => item.id).filter(Boolean));
    }

    // Booking events resolve portal recipients through linked requests. Customer
    // request events already carry the authenticated portal account ID.
    if (!isCustomerRequest && row.id) {
      const customerQuery = new URL("/rest/v1/customer_booking_requests", supabaseUrl);
      customerQuery.searchParams.set("linked_booking_id", "eq." + String(row.id));
      customerQuery.searchParams.set("select", "customer_user_id");
      const customerRes = await fetch(customerQuery, {
        headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey },
      });
      const customerRows = await customerRes.json();
      if (!customerRes.ok) throw new Error("Customer recipient lookup failed: " + JSON.stringify(customerRows));
      recipientIds.push(...(customerRows || []).map((item: { customer_user_id?: string }) => item.customer_user_id).filter(Boolean));
    }

    // Do not send an invalid PostgREST in.() filter when an event has no
    // eligible user recipients (for example, an unassigned booking with no office users).
    const eligibleRecipientIds = uniqueRecipientIds(recipientIds);
    if (!eligibleRecipientIds.length) {
      return new Response(JSON.stringify({
        ok: true,
        skipped: true,
        sent: 0,
        reason: "No eligible recipients",
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const query = new URL("/rest/v1/push_device_tokens", supabaseUrl);
    query.searchParams.set("user_id", "in.(" + eligibleRecipientIds.join(",") + ")");
    query.searchParams.set("is_active", "eq.true");
    query.searchParams.set("select", "fcm_token");
    const tokenRes = await fetch(query, {
      headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey },
    });
    const tokenRows = await tokenRes.json();
    if (!tokenRes.ok) throw new Error("Token lookup failed: " + JSON.stringify(tokenRows));
    const tokens = [...new Set((tokenRows || []).map((item: { fcm_token?: string }) => item.fcm_token).filter(Boolean))];
    if (!tokens.length) return new Response(JSON.stringify({ ok: true, sent: 0, reason: "No active tokens" }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

    const account = JSON.parse(accountJson);
    const accessToken = await getGoogleAccessToken(account);
    const title = isCustomerRequest
      ? "YESBOSS Ride Request Update"
      : assignedNow || event === "INSERT" ? "New YESBOSS Booking" : "Booking Update";
    const body = isCustomerRequest
      ? "Your ride request status: " + String(row.status || "updated").replaceAll("_", " ") +
        (row.linked_booking_id ? ". Your request is now linked to a booking." : "")
      : [
          row.booking_reference ? "Booking " + row.booking_reference : "Your booking",
          row.status ? "Status: " + row.status.replaceAll("_", " ") : "has been updated",
          row.pickup_location ? "Pickup: " + row.pickup_location : "",
        ].filter(Boolean).join(" • ");

    const results = await Promise.all(tokens.map((token: string) => {
      const message = {
        token,
        notification: { title, body },
        data: {
          booking_id: String(isCustomerRequest ? row.linked_booking_id || "" : row.id || ""),
          request_id: String(isCustomerRequest ? row.id || "" : ""),
          booking_reference: String(row.booking_reference || ""),
          status: String(row.status || ""),
        },
        android: { priority: "HIGH", notification: { channel_id: "yesboss-bookings", sound: "default" } },
      };
      return sendFcmToken(token, accessToken, account.project_id, message);
    }));

    const invalidTokens = results
      .filter((item) => !item.ok && item.errorCode === "UNREGISTERED")
      .map((item) => item.token);
    let deactivatedInvalidTokens = 0;
    if (invalidTokens.length) {
      const cleanup = new URL("/rest/v1/push_device_tokens", supabaseUrl);
      cleanup.searchParams.set("fcm_token", "in.(" + invalidTokens.join(",") + ")");
      cleanup.searchParams.set("is_active", "eq.true");
      const cleanupRes = await fetch(cleanup, {
        method: "PATCH",
        headers: {
          apikey: serviceKey,
          Authorization: "Bearer " + serviceKey,
          "Content-Type": "application/json",
          Prefer: "return=representation",
        },
        body: JSON.stringify({ is_active: false, updated_at: new Date().toISOString() }),
      });
      if (cleanupRes.ok) {
        const deactivated = await cleanupRes.json().catch(() => []);
        deactivatedInvalidTokens = Array.isArray(deactivated) ? deactivated.length : invalidTokens.length;
      } else {
        console.error("YESBOSS invalid push token cleanup failed:", cleanupRes.status);
      }
    }

    return new Response(JSON.stringify({
      ok: true,
      sent: results.filter((item) => item.ok).length,
      failed: results.filter((item) => !item.ok).length,
      retry_attempts: results.reduce((sum, item) => sum + Math.max(0, item.attempts - 1), 0),
      office_notified: officeNotify,
      deactivated_invalid_tokens: deactivatedInvalidTokens,
      results: results.map(({ ok, status, errorCode, attempts }) => ({ ok, status, errorCode, attempts })),
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("YESBOSS push sender failed:", error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Push failed" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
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

async function getGoogleAccessToken(serviceAccount: Record<string, string>): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = encodeJson({ alg: "RS256", typ: "JWT" });
  const claim = encodeJson({
    iss: serviceAccount.client_email,
    scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  });
  const unsigned = header + "." + claim;
  const pem = serviceAccount.private_key.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g, "");
  const keyBytes = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey(
    "pkcs8",
    keyBytes,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = new Uint8Array(await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    key,
    new TextEncoder().encode(unsigned),
  ));
  const assertion = unsigned + "." + base64Url(signature);
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });
  const result = await response.json();
  if (!response.ok || !result.access_token) {
    throw new Error("Google OAuth token request failed: " + JSON.stringify(result));
  }
  return result.access_token as string;
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const expectedSecret = Deno.env.get("YESBOSS_PUSH_WEBHOOK_SECRET");
  if (!expectedSecret || request.headers.get("x-yesboss-push-secret") !== expectedSecret) {
    return new Response(JSON.stringify({ error: "Unauthorized push webhook" }), {
      status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const serviceAccountRaw = Deno.env.get("FIREBASE_SERVICE_ACCOUNT_JSON");
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!serviceAccountRaw || !supabaseUrl || !serviceRoleKey) {
      return new Response(JSON.stringify({ error: "Push service credentials are not configured" }), {
        status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const payload = await request.json();
    const record = payload.record || payload;
    const oldRecord = payload.old_record || {};
    const eventType = String(payload.type || "UPDATE").toUpperCase();
    const assignedDriver = record.assigned_driver;
    const statusChanged = record.status && record.status !== oldRecord.status;
    const newlyAssigned = assignedDriver && assignedDriver !== oldRecord.assigned_driver;
    if (!assignedDriver || (!newlyAssigned && !statusChanged && eventType !== "INSERT")) {
      return new Response(JSON.stringify({ ok: true, skipped: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const tokenUrl = new URL("/rest/v1/push_device_tokens", supabaseUrl);
    tokenUrl.searchParams.set("user_id", "eq." + assignedDriver);
    tokenUrl.searchParams.set("is_active", "eq.true");
    tokenUrl.searchParams.set("select", "fcm_token");
    const tokenResponse = await fetch(tokenUrl, {
      headers: { apikey: serviceRoleKey, Authorization: "Bearer " + serviceRoleKey },
    });
    const tokenRows = await tokenResponse.json();
    if (!tokenResponse.ok) throw new Error("Could not load driver push tokens: " + JSON.stringify(tokenRows));
    const tokens = [...new Set((tokenRows || []).map((row: { fcm_token?: string }) => row.fcm_token).filter(Boolean))];
    if (!tokens.length) {
      return new Response(JSON.stringify({ ok: true, sent: 0, reason: "No active driver device tokens" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const serviceAccount = JSON.parse(serviceAccountRaw);
    const accessToken = await getGoogleAccessToken(serviceAccount);
    const title = newlyAssigned || eventType === "INSERT" ? "New YESBOSS Booking" : "Booking Update";
    const bodyText = [
      record.booking_reference ? "Booking " + record.booking_reference : "Your booking",
      record.status ? "Status: " + record.status.replaceAll("_", " ") : "has been updated",
      record.pickup_location ? "Pickup: " + record.pickup_location : "",
    ].filter(Boolean).join(" • ");
    const results = await Promise.all(tokens.map(async (token: string) => {
      const response = await fetch(
        "https://fcm.googleapis.com/v1/projects/" + serviceAccount.project_id + "/messages:send",
        {
          method: "POST",
          headers: { Authorization: "Bearer " + accessToken, "Content-Type": "application/json" },
          body: JSON.stringify({
            message: {
              token,
              notification: { title, body: bodyText },
              data: {
                booking_id: String(record.id || ""),
                booking_reference: String(record.booking_reference || ""),
                status: String(record.status || ""),
              },
              android: {
                priority: "HIGH",
                notification: { channel_id: "yesboss-bookings", sound: "default" },
              },
            },
          }),
        },
      );
      const result = await response.json();
      if (!response.ok && (response.status === 404 || response.status === 410 || result?.error?.details)) {
        // Invalid tokens are ignored here; cleanup can be done in a scheduled maintenance pass.
      }
      return { ok: response.ok, status: response.status, result };
    }));

    return new Response(JSON.stringify({ ok: true, sent: results.filter((item) => item.ok).length, results }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("YESBOSS push sender error:", error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Push send failed" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

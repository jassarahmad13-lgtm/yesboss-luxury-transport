import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const DRIVER_ID = "07b22c3c-f8c3-4013-a07e-2827744c805b";
const PROJECT_URL = "https://dotrvdjesmwsmokyzszp.supabase.co";
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-yesboss-push-secret",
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
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: unsigned + "." + base64Url(signature),
    }),
  });
  const data = await response.json();
  if (!response.ok || !data.access_token) throw new Error("Google OAuth failed");
  return data.access_token;
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const secret = Deno.env.get("YESBOSS_PUSH_WEBHOOK_SECRET");
  if (!secret || request.headers.get("x-yesboss-push-secret") !== secret) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const payload = await request.json();
    if (payload.user_id !== DRIVER_ID) {
      return new Response(JSON.stringify({ error: "Test restricted to approved Driver account" }), {
        status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const accountJson = Deno.env.get("FIREBASE_SERVICE_ACCOUNT_JSON");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!accountJson || !serviceKey) {
      return new Response(JSON.stringify({ error: "Push service is not configured" }), {
        status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Read only the approved driver's active tokens with the server-side key.
    // Do not call an RPC that intentionally denies anon/authenticated execution.
    const tokenUrl = new URL("/rest/v1/push_device_tokens", PROJECT_URL);
    tokenUrl.searchParams.set("user_id", "eq." + DRIVER_ID);
    tokenUrl.searchParams.set("is_active", "eq.true");
    tokenUrl.searchParams.set("select", "fcm_token");
    const tokenResponse = await fetch(tokenUrl, {
      headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey },
    });
    const tokenRows = await tokenResponse.json();
    if (!tokenResponse.ok) throw new Error("Driver token lookup failed");
    const tokens = [...new Set((tokenRows || [])
      .map((row: { fcm_token?: string }) => row.fcm_token)
      .filter(Boolean))];

    if (!tokens.length) {
      return new Response(JSON.stringify({ ok: true, sent: 0, reason: "No active Driver token" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const account = JSON.parse(accountJson);
    const accessToken = await getGoogleAccessToken(account);
    const results = await Promise.all(tokens.map(async (token: string) => {
      const response = await fetch(
        "https://fcm.googleapis.com/v1/projects/" + account.project_id + "/messages:send",
        {
          method: "POST",
          headers: { Authorization: "Bearer " + accessToken, "Content-Type": "application/json" },
          body: JSON.stringify({ message: {
            token,
            notification: {
              title: "YESBOSS Test Notification",
              body: "Push notification connection is working.",
            },
            data: { type: "yesboss_push_test" },
            android: { priority: "HIGH", notification: { channel_id: "yesboss-bookings", sound: "default" } },
          } }),
        },
      );
      const data = await response.json().catch(() => ({}));
      const errorCode = String(
        data?.error?.details?.find((detail: { errorCode?: string }) => detail?.errorCode)?.errorCode ||
        data?.error?.status || "",
      );
      return { token, ok: response.ok, errorCode };
    }));

    const invalidTokens = results
      .filter((item) => !item.ok && item.errorCode === "UNREGISTERED")
      .map((item) => item.token);
    if (invalidTokens.length) {
      const cleanupUrl = new URL("/rest/v1/push_device_tokens", PROJECT_URL);
      cleanupUrl.searchParams.set("fcm_token", "in.(" + invalidTokens.join(",") + ")");
      const cleanup = await fetch(cleanupUrl, {
        method: "PATCH",
        headers: {
          apikey: serviceKey,
          Authorization: "Bearer " + serviceKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ is_active: false, updated_at: new Date().toISOString() }),
      });
      if (!cleanup.ok) console.error("Invalid test-token cleanup failed:", cleanup.status);
    }

    return new Response(JSON.stringify({
      ok: true,
      sent: results.filter((item) => item.ok).length,
      failed: results.filter((item) => !item.ok).length,
      deactivated_invalid_tokens: invalidTokens.length,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("YESBOSS test push failed:", error);
    return new Response(JSON.stringify({ error: "Push test failed" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const jsonHeaders = { "Content-Type": "application/json" };

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: jsonHeaders });
}

const MAX_WEBHOOK_BODY_BYTES = 1024 * 1024;

function validateWhatsAppWebhookPayload(payload: any): string | null {
  if (!payload || typeof payload !== "object" || Array.isArray(payload) ||
      payload.object !== "whatsapp_business_account" || !Array.isArray(payload.entry)) {
    return "Invalid WhatsApp webhook payload";
  }
  for (const entry of payload.entry) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry) || !Array.isArray(entry.changes)) {
      return "Invalid WhatsApp webhook entry";
    }
    for (const change of entry.changes) {
      if (!change || typeof change !== "object" || Array.isArray(change)) {
        return "Invalid WhatsApp webhook change";
      }
      const value = change.value;
      if (!value || typeof value !== "object" || Array.isArray(value) ||
          (value.messages !== undefined && !Array.isArray(value.messages)) ||
          (value.contacts !== undefined && !Array.isArray(value.contacts)) ||
          (value.statuses !== undefined && !Array.isArray(value.statuses)) ||
          (value.metadata !== undefined && (!value.metadata || typeof value.metadata !== "object" || Array.isArray(value.metadata)))) {
        return "Invalid WhatsApp webhook change";
      }
      for (const contact of value.contacts || []) {
        if (!contact || typeof contact !== "object" || Array.isArray(contact) ||
            (contact.profile !== undefined && (!contact.profile || typeof contact.profile !== "object" || Array.isArray(contact.profile)))) {
          return "Invalid WhatsApp webhook contact";
        }
      }
      for (const message of value.messages || []) {
        if (!message || typeof message !== "object" || Array.isArray(message) ||
            typeof message.id !== "string" || !message.id.trim() ||
            typeof message.from !== "string" || !message.from.trim() ||
            (message.type !== undefined && typeof message.type !== "string")) {
          return "Invalid WhatsApp webhook message";
        }
      }
    }
  }
  return null;
}

async function readRequestBody(request: Request, maxBytes = MAX_WEBHOOK_BODY_BYTES): Promise<string> {
  const reader = request.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const item = await reader.read();
      if (item.done) break;
      total += item.value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new Error("Webhook payload exceeds the allowed size.");
      }
      chunks.push(item.value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return new TextDecoder().decode(bytes);
}
function hex(bytes: ArrayBuffer): string {
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function verifySignature(raw: string, signature: string | null, secret: string): Promise<boolean> {
  if (!signature?.startsWith("sha256=")) return false;
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const digest = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(raw));
  return constantTimeEqual("sha256=" + hex(digest), signature.toLowerCase());
}

function constantTimeEqual(left: string, right: string): boolean {
  const a = String(left || "");
  const b = String(right || "");
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return mismatch === 0;
}

function extractWhatsAppMessageText(message: Record<string, any>): string | null {
  if (message.type === "text") return String(message.text?.body || "").trim() || null;
  if (message.type === "button") return String(message.button?.text || "").trim() || null;
  if (message.type === "interactive") {
    return String(message.interactive?.button_reply?.title || message.interactive?.list_reply?.title || "").trim() || null;
  }
  // Keep captions from media messages so the office can import their booking details.
  // Media without a caption stays visible in the inbox but is never treated as booking text.
  if (["image", "video", "document"].includes(String(message.type))) {
    return String(message[message.type]?.caption || "").trim() || null;
  }
  return null;
}

Deno.serve(async (request: Request) => {
  const verifyToken = Deno.env.get("WHATSAPP_VERIFY_TOKEN");
  const appSecret = Deno.env.get("WHATSAPP_APP_SECRET");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (request.method === "GET") {
    const url = new URL(request.url);
    const mode = url.searchParams.get("hub.mode");
    const token = url.searchParams.get("hub.verify_token");
    const challenge = url.searchParams.get("hub.challenge");
    if (mode === "subscribe" && verifyToken && token === verifyToken && challenge) {
      return new Response(challenge, { status: 200, headers: { "Content-Type": "text/plain" } });
    }
    return new Response("Webhook verification failed", { status: 403 });
  }

  if (request.method !== "POST") return response({ error: "Method not allowed" }, 405);
  if (!verifyToken || !appSecret || !supabaseUrl || !serviceKey) {
    return response({ error: "WhatsApp webhook secrets are not configured" }, 503);
  }

  try {
    const declaredLength = Number(request.headers.get("content-length") || 0);
    if (Number.isFinite(declaredLength) && declaredLength > MAX_WEBHOOK_BODY_BYTES) {
      return response({ error: "Webhook payload is too large" }, 413);
    }
    const raw = await readRequestBody(request);
    if (!await verifySignature(raw, request.headers.get("x-hub-signature-256"), appSecret)) {
      return response({ error: "Invalid webhook signature" }, 401);
    }

    const payload = JSON.parse(raw);
    const validationError = validateWhatsAppWebhookPayload(payload);
    if (validationError) return response({ error: validationError }, 400);
    const rows: Record<string, unknown>[] = [];
    for (const entry of payload.entry) {
      for (const change of entry.changes) {
        const value = change.value;
        const phoneNumberId = value.metadata?.phone_number_id || null;
        const contacts = new Map<string, string>();
        for (const contact of value.contacts || []) {
          if (contact.wa_id) contacts.set(String(contact.wa_id), String(contact.profile?.name || ""));
        }
        for (const message of value.messages || []) {
          if (!message.id || !message.from) continue;
          const messageText = extractWhatsAppMessageText(message);
          rows.push({
            waba_phone_number_id: phoneNumberId,
            wa_message_id: String(message.id),
            from_phone: String(message.from),
            contact_name: contacts.get(String(message.from)) || null,
            message_type: String(message.type || "unknown"),
            message_text: messageText,
            raw_payload: message,
            processing_status: "pending",
          });
        }
      }
    }

    if (!rows.length) return response({ ok: true, received: 0 });
    const insert = await fetch(new URL("/rest/v1/whatsapp_inbox", supabaseUrl), {
      method: "POST",
      headers: {
        apikey: serviceKey,
        Authorization: "Bearer " + serviceKey,
        "Content-Type": "application/json",
        Prefer: "resolution=ignore-duplicates,return=minimal",
      },
      body: JSON.stringify(rows),
    });
    if (!insert.ok) throw new Error("Inbox save failed: " + await insert.text());
    return response({ ok: true, received: rows.length });
  } catch (error) {
    if (error instanceof Error && error.message === "Webhook payload exceeds the allowed size.") {
      return response({ error: "Webhook payload is too large" }, 413);
    }
    console.error("YESBOSS WhatsApp webhook processing failed:", error);
    return response({ error: "Webhook processing failed" }, 500);
  }
});
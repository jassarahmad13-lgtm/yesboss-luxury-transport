import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../supabase/functions/yesboss-whatsapp-webhook/index.ts", import.meta.url), "utf8");
const start = source.indexOf("function extractWhatsAppMessageText(");
const end = source.indexOf("\n}\n", start) + 2;
assert.ok(start >= 0 && end > start, "WhatsApp text extraction helper must exist.");
const helperSource = source.slice(start, end).replace("function extractWhatsAppMessageText(message: Record<string, any>): string | null", "function extractWhatsAppMessageText(message)");
const extract = new Function("return (" + helperSource + ");")();

assert.equal(extract({type:"text",text:{body:"Booking: Guest A"}}), "Booking: Guest A");
assert.equal(extract({type:"button",button:{text:"Confirm"}}), "Confirm");
assert.equal(extract({type:"interactive",interactive:{list_reply:{title:"Airport pickup"}}}), "Airport pickup");
assert.equal(extract({type:"image",image:{caption:"Guest: A\\nFrom: DXB"}}), "Guest: A\\nFrom: DXB");
assert.equal(extract({type:"video",video:{caption:"Departure booking"}}), "Departure booking");
assert.equal(extract({type:"document",document:{caption:"Booking sheet"}}), "Booking sheet");
assert.equal(extract({type:"image",image:{id:"media-123"}}), null);
assert.equal(extract({type:"audio",audio:{id:"audio-123"}}), null);

const equalStart = source.indexOf("function constantTimeEqual(");
const equalEnd = source.indexOf("\n}\n", equalStart) + 2;
assert.ok(equalStart >= 0 && equalEnd > equalStart, "Constant-time signature comparison helper must exist.");
const equalSource = source.slice(equalStart, equalEnd).replace(/: string/g, "").replace(/: boolean/g, "");
const constantTimeEqual = new Function("return (" + equalSource + ");")();
assert.equal(constantTimeEqual("sha256=abcdef", "sha256=abcdef"), true);
assert.equal(constantTimeEqual("sha256=abcdef", "sha256=abcdeg"), false);
assert.equal(constantTimeEqual("sha256=abcdef", "sha256=abcdef00"), false);
assert.match(source, /constantTimeEqual\("sha256=" \+ hex\(digest\), signature\.toLowerCase\(\)\)/, "Webhook HMAC verification must use constant-time comparison.");

console.log("YESBOSS WhatsApp webhook extraction tests passed.");

// Webhook delivery is at-least-once: retain the provider message ID and
// make duplicate Meta retries harmless through the database unique key.
assert.match(source, /wa_message_id:\s*String\(message\.id\)/,
  "Every inbound WhatsApp message must retain its provider message ID for idempotency.");
assert.match(source, /Prefer:\s*"resolution=ignore-duplicates,return=minimal"/,
  "Webhook retries must ignore duplicate message IDs rather than create duplicate inbox rows.");
assert.match(source, /if \(!message\.id \|\| !message\.from\) continue/,
  "Malformed provider events without a stable message ID or sender must be ignored.");

console.log("YESBOSS WhatsApp duplicate-delivery idempotency checks passed.");

const boundedStart = source.indexOf("async function readRequestBody(");
const boundedEnd = source.indexOf("\n}\n", boundedStart) + 2;
assert.ok(boundedStart >= 0 && boundedEnd > boundedStart, "Bounded webhook body reader must exist.");
const boundedSource = source.slice(boundedStart, boundedEnd)
  .replace("request: Request", "request")
  .replace("chunks: Uint8Array[]", "chunks")
  .replace("maxBytes = MAX_WEBHOOK_BODY_BYTES", "maxBytes = 1024 * 1024")
  .replace(": Promise<string>", "");
const readBoundedBody = new Function("return (" + boundedSource + ");")();
const encoder = new TextEncoder();
const requestWithChunks = (chunks) => new Request("https://example.test/webhook", {
  method: "POST",
  body: new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  }),
  duplex: "half",
});
assert.equal(await readBoundedBody(requestWithChunks(["hello"]), 5), "hello");
await assert.rejects(() => readBoundedBody(requestWithChunks(["hello", "world"]), 8), /exceeds the allowed size/);
assert.ok(source.includes("MAX_WEBHOOK_BODY_BYTES = 1024 * 1024"), "Webhook body must have a one-megabyte hard limit.");
assert.ok(source.includes('return response({ error: "Webhook payload is too large" }, 413)'), "Oversize streaming payloads must receive HTTP 413.");
assert.ok(source.includes('payload.object !== "whatsapp_business_account"'), "Only WhatsApp Business webhook payloads should be processed.");
assert.ok(source.includes('return response({ error: "Webhook processing failed" }, 500)'), "Internal error details must not be returned to webhook callers.");
assert.ok(!source.includes("request.text()"), "Webhook must not read an unbounded request body.");

console.log("YESBOSS WhatsApp bounded payload and schema validation tests passed.");


const validationStart = source.indexOf("function validateWhatsAppWebhookPayload(");
const validationEnd = source.indexOf("\n}\n", validationStart) + 2;
assert.ok(validationStart >= 0 && validationEnd > validationStart, "Nested WhatsApp payload validator must exist.");
const validationSource = source.slice(validationStart, validationEnd)
  .replace("function validateWhatsAppWebhookPayload(payload: any): string | null", "function validateWhatsAppWebhookPayload(payload)");
const validatePayload = new Function("return (" + validationSource + ");")();
const validPayload = {object:"whatsapp_business_account",entry:[{changes:[{value:{metadata:{phone_number_id:"123"},contacts:[{wa_id:"15550001",profile:{name:"Guest"}}],messages:[{id:"wamid.1",from:"15550001",type:"text",text:{body:"Hello"}}]}}]}]};
assert.equal(validatePayload(validPayload), null);
assert.equal(validatePayload(null), "Invalid WhatsApp webhook payload");
assert.equal(validatePayload({object:"other",entry:[]}), "Invalid WhatsApp webhook payload");
assert.equal(validatePayload({object:"whatsapp_business_account",entry:[null]}), "Invalid WhatsApp webhook entry");
assert.equal(validatePayload({object:"whatsapp_business_account",entry:[{changes:[null]}]}), "Invalid WhatsApp webhook change");
assert.equal(validatePayload({object:"whatsapp_business_account",entry:[{changes:[{value:[]}]}]}), "Invalid WhatsApp webhook change");
assert.equal(validatePayload({object:"whatsapp_business_account",entry:[{changes:[{value:{messages:{}}}]}]}), "Invalid WhatsApp webhook change");
assert.equal(validatePayload({object:"whatsapp_business_account",entry:[{changes:[{value:{contacts:[null]}}]}]}), "Invalid WhatsApp webhook contact");
assert.equal(validatePayload({object:"whatsapp_business_account",entry:[{changes:[{value:{messages:[null]}}]}]}), "Invalid WhatsApp webhook message");
assert.equal(validatePayload({object:"whatsapp_business_account",entry:[{changes:[{value:{messages:[{id:"",from:"15550001"}]}}]}]}), "Invalid WhatsApp webhook message");
assert.equal(validatePayload({object:"whatsapp_business_account",entry:[{changes:[{value:{messages:[{id:"wamid.1",from:"15550001",type:3}]}}]}]}), "Invalid WhatsApp webhook message");
assert.equal(validatePayload({object:"whatsapp_business_account",entry:[{changes:[{value:{metadata:[]}}]}]}), "Invalid WhatsApp webhook change");
assert.equal(validatePayload({object:"whatsapp_business_account",entry:[{changes:[{value:{statuses:{}}}]}]}), "Invalid WhatsApp webhook change");

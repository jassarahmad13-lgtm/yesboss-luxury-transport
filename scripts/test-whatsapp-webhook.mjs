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

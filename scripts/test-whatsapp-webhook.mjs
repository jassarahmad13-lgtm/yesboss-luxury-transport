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

console.log("YESBOSS WhatsApp webhook extraction tests passed.");

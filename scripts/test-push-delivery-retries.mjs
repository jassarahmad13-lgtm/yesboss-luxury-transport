import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../supabase/functions/yesboss-send-push/index.ts", import.meta.url), "utf8");
assert.match(source, /const MAX_FCM_ATTEMPTS = 3/);
const oauthStart = source.indexOf("async function getGoogleAccessToken(");
const oauthEnd = source.indexOf("\n}\n\nDeno.serve", oauthStart);
assert.ok(oauthStart >= 0 && oauthEnd > oauthStart, "Firebase OAuth token helper must exist.");
const oauthSource = source.slice(oauthStart, oauthEnd);
assert.match(oauthSource, /new AbortController\(\)/,
  "Firebase OAuth token exchange must use an abort controller.");
assert.match(oauthSource, /setTimeout\(\(\) => controller\.abort\(\), FCM_REQUEST_TIMEOUT_MS\)/,
  "Firebase OAuth token exchange must have the same bounded request timeout.");
assert.match(oauthSource, /signal: controller\.signal/,
  "Firebase OAuth timeout must be attached to the token request.");
assert.match(oauthSource, /finally \{[\s\S]*?clearTimeout\(timeoutId\)/,
  "Firebase OAuth timeout must be cleared after the request.");

assert.match(source, /const FCM_REQUEST_TIMEOUT_MS = 10000/,
  "Each FCM request must have a bounded timeout so a stalled network call cannot hold the sender indefinitely.");
assert.match(source, /new AbortController\(\)/,
  "FCM sends must use an abort controller for the per-request timeout.");
assert.match(source, /setTimeout\(\(\) => controller\.abort\(\), FCM_REQUEST_TIMEOUT_MS\)/,
  "FCM requests must be aborted when the timeout elapses.");
assert.match(source, /signal: controller\.signal/,
  "The timeout signal must be attached to the actual FCM request.");
assert.match(source, /finally \{[\s\S]*?clearTimeout\(timeoutId\)/,
  "The timeout must be cleared after each attempt.");
assert.match(source, /if \(!isRetryableFcmStatus\(response\.status\)\)/, "Permanent FCM errors must not be retried.");
assert.match(source, /attempt < MAX_FCM_ATTEMPTS[\s\S]*?fcmRetryDelayMs\(attempt\)/, "Transient errors must use bounded backoff.");
assert.match(source, /retry_attempts: results\.reduce/, "The sender must report retry attempts.");
assert.match(source, /UNREGISTERED[\s\S]*?is_active: false/, "Unregistered FCM tokens must still be deactivated.");
assert.match(source, /attempt <= MAX_FCM_ATTEMPTS/, "Retries must have a finite attempt cap.");

const start = source.indexOf("function isRetryableFcmStatus(");
const end = source.indexOf("\n\nasync function sendFcmToken", start);
assert.ok(start >= 0 && end > start);
const helperSource = source.slice(start, end)
  .replace("status: number): boolean", "status)")
  .replace("attempt: number): number", "attempt)");
const helpers = new Function(helperSource + "; return { isRetryableFcmStatus, fcmRetryDelayMs };")();
assert.equal(helpers.isRetryableFcmStatus(408), true);
assert.equal(helpers.isRetryableFcmStatus(429), true);
assert.equal(helpers.isRetryableFcmStatus(500), true);
assert.equal(helpers.isRetryableFcmStatus(503), true);
assert.equal(helpers.isRetryableFcmStatus(400), false);
assert.equal(helpers.isRetryableFcmStatus(401), false);
assert.equal(helpers.isRetryableFcmStatus(404), false);
assert.equal(helpers.fcmRetryDelayMs(1), 250);
assert.equal(helpers.fcmRetryDelayMs(2), 500);
assert.equal(helpers.fcmRetryDelayMs(3), 1000);

console.log("YESBOSS push retry, backoff and permanent-error contract checks passed.");

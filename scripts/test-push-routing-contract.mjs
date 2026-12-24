import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sender = readFileSync(new URL("../supabase/functions/yesboss-send-push/index.ts", import.meta.url), "utf8");
const trigger = readFileSync(new URL("../supabase/migrations/20261221190000_yesboss_booking_push_routing_hardening.sql", import.meta.url), "utf8");
const officeUnassignedTrigger = readFileSync(new URL("../supabase/migrations/20261224080000_yesboss_notify_office_for_unassigned_bookings.sql", import.meta.url), "utf8");
const customerTrigger = readFileSync(new URL("../supabase/migrations/20261223072458_yesboss_customer_request_push_notifications.sql", import.meta.url), "utf8");
const app = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const customerApp = readFileSync(new URL("../customer.js", import.meta.url), "utf8");
const pushClient = readFileSync(new URL("../src/push-notifications.js", import.meta.url), "utf8");

assert.match(sender, /request\.method !== "POST"[\s\S]*?status: 405/, "Push sender must reject non-POST requests.");
assert.match(sender, /x-yesboss-push-secret/);
assert.match(sender, /if \(!secret \|\| request\.headers\.get\("x-yesboss-push-secret"\) !== secret\)/, "Push sender must authenticate the server-to-server secret.");
assert.match(sender, /SUPABASE_SERVICE_ROLE_KEY/, "Service role key must be read only in the Edge Function.");
assert.match(sender, /user_id[\s\S]*?in\.\([\s\S]*?recipientIds/, "Push tokens must be limited to intended recipient user IDs.");
assert.match(sender, /role[\s\S]*?in\.\(admin,manager,staff\)/, "Office notifications must target active office roles only.");
assert.match(sender, /customer_booking_requests[\s\S]*?linked_booking_id[\s\S]*?customer_user_id/, "Linked customer portal users must receive their booking updates.");
assert.match(sender, /isCustomerRequest[\s\S]*?row\.customer_user_id[\s\S]*?YESBOSS Ride Request Update/,
  "Customer request status changes must route a notification directly to the authenticated portal account.");
assert.match(sender, /else if \(!assigned && event !== "INSERT"\)[\s\S]*?const officeNotify = !isCustomerRequest && \(event === "INSERT"/,
  "An unassigned new booking must still notify the office before a driver is assigned.");
assert.match(sender, /recipientIds = isCustomerRequest \? \[row\.customer_user_id\] : \(assigned \? \[assigned\] : \[\]\)/,
  "Unassigned booking notifications must not create an empty or invalid driver recipient.");
assert.match(sender, /request_id: String\(isCustomerRequest \? row\.id/,
  "Customer request notifications must include the request ID for deep-link refresh.");
assert.match(customerTrigger, /after update of status, linked_booking_id on public\.customer_booking_requests/i);
assert.match(customerTrigger, /'type', 'CUSTOMER_REQUEST'[\s\S]*?'customer_user_id', new\.customer_user_id/);
assert.match(customerTrigger, /vault\.decrypted_secrets[\s\S]*?net\.http_post[\s\S]*?yesboss-send-push/);

assert.match(sender, /UNREGISTERED[\s\S]*?is_active: false/, "Invalid FCM tokens must be deactivated.");
assert.match(sender, /channel_id: "yesboss-bookings", sound: "default"/, "Android push must use the YESBOSS booking channel and default sound.");
assert.match(sender, /priority: "HIGH"/, "Android push must request high priority.");

assert.match(trigger, /old\.assigned_driver is not distinct from new\.assigned_driver[\s\S]*?old\.status is not distinct from new\.status[\s\S]*?return new/, "Unrelated booking updates must not trigger a push.");
assert.ok(officeUnassignedTrigger.includes("if tg_op = 'UPDATE' and new.assigned_driver is null then"),
  "Only UPDATEs that clear an assignment should be skipped; INSERTs without a driver must still reach office routing.");
assert.ok(!officeUnassignedTrigger.includes("if new.assigned_driver is null then"),
  "The trigger must not suppress INSERT notifications for unassigned bookings.");
assert.ok(officeUnassignedTrigger.includes("create or replace function public.yesboss_notify_driver_booking_push()") &&
  officeUnassignedTrigger.includes("net.http_post") && officeUnassignedTrigger.includes("yesboss-send-push"),
  "The corrected trigger must continue sending authenticated webhook events to the push sender.");
assert.match(trigger, /vault\.decrypted_secrets[\s\S]*?yesboss_push_webhook_secret/, "Trigger must retrieve the push secret from Vault.");
assert.match(trigger, /net\.http_post[\s\S]*?yesboss-send-push/, "Booking trigger must call the push Edge Function.");

const realtimeStart = app.indexOf("function setupBookingNotifications()");
const realtimeEnd = app.indexOf("\n/* YESBOSS Driver Management */", realtimeStart);
assert.ok(realtimeStart >= 0 && realtimeEnd > realtimeStart, "Realtime notification handler must exist.");
const realtime = app.slice(realtimeStart, realtimeEnd);
assert.match(realtime, /role === "driver"/, "Realtime updates must handle drivers.");
assert.match(realtime, /\["admin", "manager"\]\.includes\(role\)/, "Realtime updates must handle office roles.");
assert.match(realtime, /payload\.new\?\.assigned_driver === currentUser\.id/, "Driver updates must be scoped to the current driver.");
assert.match(realtime, /showYesbossToast/, "Realtime events must provide visible in-app feedback.");
assert.match(customerApp, /yesboss:push-open[\s\S]*?loadMyCustomerRequests\(\)/, "Customer push taps must refresh the customer ride request list.");
assert.match(pushClient, /requestId: data\.request_id/,
  "Push tap events must carry the customer request ID.");
assert.match(customerApp, /data-customer-request-id[\s\S]*?event\.detail\?\.requestId[\s\S]*?customer-journey-card-highlight/,
  "Customer push taps must scroll to and briefly highlight the exact updated request.");



const testSender = readFileSync(new URL("../supabase/functions/yesboss-test-push/index.ts", import.meta.url), "utf8");
assert.match(testSender, /request\.method !== "POST"[\s\S]*?status: 405/,
  "Push test endpoint must reject non-POST requests.");
assert.match(testSender, /x-yesboss-push-secret/,
  "Push test endpoint must authenticate the server-to-server secret.");
assert.match(testSender, /payload\.user_id !== DRIVER_ID/,
  "Push test endpoint must remain restricted to the approved driver account.");
assert.match(testSender, /SUPABASE_SERVICE_ROLE_KEY/,
  "Push test token lookup must use the server-side service key.");
assert.match(testSender, /rest\/v1\/push_device_tokens/,
  "Push test endpoint must query the protected token table directly with its server key.");
assert.doesNotMatch(testSender, /rpc\/yesboss_test_driver_push_tokens/,
  "Push test endpoint must not call an RPC whose authenticated execute permission is revoked.");
assert.match(testSender, /errorCode === "UNREGISTERED"[\s\S]*?is_active: false/,
  "Push test endpoint must deactivate unregistered FCM tokens.");


const recipientHelperStart = sender.indexOf("function uniqueRecipientIds(");
const recipientHelperEnd = sender.indexOf("const MAX_FCM_ATTEMPTS", recipientHelperStart);
assert.ok(recipientHelperStart >= 0 && recipientHelperEnd > recipientHelperStart,
  "Push sender must define its recipient normalization helper.");
const recipientHelperSource = sender.slice(recipientHelperStart, recipientHelperEnd);
const uniqueRecipientIds = new Function(recipientHelperSource + "; return uniqueRecipientIds;")();
assert.deepEqual(uniqueRecipientIds([]), [],
  "No eligible recipients must produce an empty list without a PostgREST filter.");
assert.deepEqual(uniqueRecipientIds([null, "", "  ", "driver-1", "driver-1", " office-1 "]),
  ["driver-1", "office-1"],
  "Recipient IDs must be trimmed, empty values removed, and duplicate IDs collapsed.");
assert.ok(
  sender.indexOf("if (!eligibleRecipientIds.length)") < sender.indexOf('new URL("/rest/v1/push_device_tokens"'),
  "Push sender must exit cleanly before token lookup when no recipient IDs exist."
);
assert.ok(
  sender.includes('query.searchParams.set("user_id", "in.(" + eligibleRecipientIds.join(",") + ")")'),
  "Token lookup must use only normalized, non-empty recipient IDs."
);

console.log("YESBOSS push trigger, recipient routing, empty-recipient guard, token cleanup, realtime and protected test endpoint checks passed.");

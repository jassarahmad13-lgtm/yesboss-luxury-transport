import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

function storagePath(value: unknown, bucket: string): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const raw = value.trim();
  if (/^https?:\/\//i.test(raw)) {
    try {
      const path = new URL(raw).pathname;
      const match = path.match(/\/object\/(?:public|sign|authenticated)\/([^/]+)\/(.+)$/);
      if (match && match[1] === bucket) return decodeURIComponent(match[2]);
    } catch { return null; }
  }
  return raw.startsWith(bucket + "/") ? raw.slice(bucket.length + 1) : raw.replace(/^\/+/, "");
}

async function removeStoredFiles(admin: any, bucket: string, rawPaths: unknown[]) {
  const paths = [...new Set(rawPaths.map(value => storagePath(value, bucket)).filter((value): value is string => !!value))];
  for (let i = 0; i < paths.length; i += 100) {
    const { error } = await admin.storage.from(bucket).remove(paths.slice(i, i + 100));
    if (error) throw new Error("Could not remove customer-owned " + bucket + " files: " + error.message);
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return json({ error: "Authorization required" }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceKey) return json({ error: "Server deletion configuration is incomplete." }, 500);

  const callerClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } });
  const { data: callerData, error: callerError } = await callerClient.auth.getUser();
  if (callerError || !callerData.user) return json({ error: "A valid Office login is required." }, 401);

  const admin = createClient(supabaseUrl, serviceKey);
  const { data: callerProfile, error: callerProfileError } = await admin
    .from("profiles").select("role,is_active").eq("id", callerData.user.id).maybeSingle();
  if (callerProfileError || !callerProfile?.is_active ||
      !["admin", "manager"].includes(String(callerProfile.role).toLowerCase())) {
    return json({ error: "Only an active Admin or Manager may execute an approved deletion." }, 403);
  }

  let requestId = "";
  try {
    const body = await req.json();
    requestId = String(body?.request_id || "");
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId)) {
      return json({ error: "A valid deletion request ID is required." }, 400);
    }

    const { data: requestRow, error: requestError } = await admin
      .from("customer_account_deletion_requests")
      .select("id,user_id,status,customer_id_snapshot")
      .eq("id", requestId).maybeSingle();
    if (requestError || !requestRow) return json({ error: "Deletion request was not found." }, 404);
    if (!["approved", "under_review"].includes(requestRow.status)) {
      return json({ error: "The request must be approved before deletion can run." }, 409);
    }
    if (requestRow.status === "under_review" && requestRow.user_id) {
      return json({ error: "This request is already processing. If a prior attempt stopped, return it to Approved and retry." }, 409);
    }

    if (requestRow.status === "approved") {
      const { data: claimed, error: claimError } = await admin
        .from("customer_account_deletion_requests")
        .update({ status: "under_review", execution_error: null, office_notes: "Approved deletion execution started by Office." })
        .eq("id", requestId).eq("status", "approved").select("id").maybeSingle();
      if (claimError || !claimed) return json({ error: "Another process has already claimed this request. Refresh the queue." }, 409);
    }

    let targetUserId: string | null = requestRow.user_id;
    let customerId: string | null = requestRow.customer_id_snapshot;
    let relatedBookingIds: string[] = [];

    if (targetUserId) {
      const { data: targetProfile, error: targetProfileError } = await admin
        .from("profiles").select("id,role").eq("id", targetUserId).maybeSingle();
      if (targetProfileError || !targetProfile || String(targetProfile.role).toLowerCase() !== "customer") {
        throw new Error("Deletion target is not a Customer profile. No account was deleted.");
      }

      const { data: customer, error: customerError } = await admin
        .from("customers").select("id").eq("linked_user_id", targetUserId).maybeSingle();
      if (customerError) throw new Error("Could not resolve the linked CRM customer: " + customerError.message);
      customerId = customer?.id || customerId || null;
      const { error: snapshotError } = await admin.from("customer_account_deletion_requests")
        .update({ customer_id_snapshot: customerId }).eq("id", requestId);
      if (snapshotError) throw new Error("Could not preserve the CRM reference for safe de-identification.");

      const { data: customerRequests, error: customerRequestsError } = await admin
        .from("customer_booking_requests").select("linked_booking_id").eq("customer_user_id", targetUserId);
      if (customerRequestsError) throw new Error("Could not check customer booking requests.");
      const linkedBookingIds = [...new Set((customerRequests || []).map((row: any) => row.linked_booking_id).filter(Boolean))];
      const relatedBookings: any[] = [];
      if (customerId) {
        const { data, error } = await admin.from("bookings").select("id,status").eq("customer_id", customerId);
        if (error) throw new Error("Could not check CRM-linked bookings.");
        relatedBookings.push(...(data || []));
      }
      if (linkedBookingIds.length) {
        const { data, error } = await admin.from("bookings").select("id,status").in("id", linkedBookingIds);
        if (error) throw new Error("Could not check customer-request-linked bookings.");
        relatedBookings.push(...(data || []));
      }
      const uniqueRelatedBookings = [...new Map(relatedBookings.map((booking: any) => [booking.id, booking])).values()];
      relatedBookingIds = uniqueRelatedBookings.map((booking: any) => booking.id);
      const blockingBookings = uniqueRelatedBookings
        .filter((booking: any) => !["completed", "cancelled", "canceled"].includes(String(booking.status).toLowerCase()));
      if (blockingBookings.length) {
        throw new Error("Deletion paused: this customer has " + blockingBookings.length + " active or unfinished booking(s). Complete or cancel them first.");
      }

      const { data: lostFound, error: lostFoundError } = await admin
        .from("customer_lost_found_reports").select("photo_path").eq("customer_user_id", targetUserId);
      if (lostFoundError) throw new Error("Could not inspect customer Lost & Found files.");
      await removeStoredFiles(admin, "customer-lost-found", (lostFound || []).map((row: any) => row.photo_path));

      const { data: bookingPhotos, error: photosError } = await admin
        .from("booking_photos").select("id,photo_path").eq("uploaded_by", targetUserId);
      if (photosError) throw new Error("Could not inspect customer-uploaded booking photos.");
      await removeStoredFiles(admin, "booking-photos", (bookingPhotos || []).map((row: any) => row.photo_path));
      if ((bookingPhotos || []).length) {
        const { error: detachPhotosError } = await admin.from("booking_photos")
          .update({ uploaded_by: null, photo_path: null, no_photo_reason: "Uploader account deleted." })
          .eq("uploaded_by", targetUserId);
        if (detachPhotosError) throw new Error("Could not detach customer-uploaded photo records.");
      }

      // Null actor-only references so retained business/audit rows do not block Auth deletion.
      const actorReferences: Array<[string, string]> = [
        ["bookings", "created_by"], ["bookings", "assigned_by"],
        ["booking_events", "actor_user_id"],
        ["customer_booking_requests", "reviewed_by"],
        ["customer_corporate_account_requests", "reviewed_by"],
        ["customer_booking_change_requests", "reviewed_by"],
        ["customer_lost_found_reports", "reviewed_by"],
        ["customer_loyalty_redemption_requests", "reviewed_by"],
        ["customer_promo_applications", "reviewed_by"],
        ["customer_promo_codes", "created_by"], ["customer_promo_codes", "updated_by"],
        ["customer_loyalty_settings", "updated_by"],
      ];
      for (const [table, column] of actorReferences) {
        const { error } = await admin.from(table).update({ [column]: null }).eq(column, targetUserId);
        if (error) throw new Error("Could not detach a retained audit actor reference in " + table + ".");
      }

      const { error: chatError } = await admin.from("customer_driver_chat_messages")
        .delete().eq("sender_user_id", targetUserId);
      if (chatError) throw new Error("Could not remove customer-authored chat messages.");

    }

    if (relatedBookingIds.length) {
      const { error: bookingPrivacyError } = await admin.from("bookings").update({
        customer_name: "Deleted Customer",
        guest_name: null,
        guest_phone: null,
        flight_number: null,
        pickup_location: "Redacted",
        dropoff_location: "Redacted",
        special_instructions: null,
      }).in("id", relatedBookingIds);
      if (bookingPrivacyError) throw new Error("Auth account was removed, but historical booking de-identification needs a retry: " + bookingPrivacyError.message);
    }

    if (customerId) {
      const { error: anonymizeError } = await admin.from("customers").update({
        full_name: "Deleted Customer",
        phone: "REMOVED-" + customerId.replaceAll("-", "").slice(0, 28),
        email: null,
        company_name: null,
        notes: null,
        tags: [],
        status: "archived",
        linked_user_id: null,
      }).eq("id", customerId);
      if (anonymizeError) throw new Error("Auth account was removed, but CRM de-identification needs a retry: " + anonymizeError.message);
    }

    // Remove Auth only after all CRM and historical booking PII has been de-identified.
    // This makes retries safe if the Auth deletion or final receipt update fails.
    if (targetUserId) {
      const { error: deleteError } = await admin.auth.admin.deleteUser(targetUserId, false);
      if (deleteError) throw new Error("Supabase Auth account deletion failed: " + deleteError.message);
    }

    const { error: completeError } = await admin.from("customer_account_deletion_requests").update({
      status: "completed",
      user_id: null,
      email_snapshot: null,
      office_notes: "Auth account removed; customer CRM profile de-identified. Invoice and required financial records retained.",
      execution_error: null,
      completed_at: new Date().toISOString(),
    }).eq("id", requestId);
    if (completeError) throw new Error("Account was deleted but the deletion receipt could not be finalized. Retry this approved request.");

    return json({ success: true, status: "completed", message: "Customer account removed, customer-owned uploads and chat messages removed, CRM and historical booking contact details de-identified, and required invoice/financial records retained." });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected deletion error.";
    if (requestId) {
      const { data: row } = await admin.from("customer_account_deletion_requests")
        .select("user_id").eq("id", requestId).maybeSingle();
      await admin.from("customer_account_deletion_requests").update({
        status: row?.user_id ? "approved" : "under_review",
        execution_error: message.slice(0, 1000),
      }).eq("id", requestId);
    }
    return json({ error: message }, 500);
  }
});

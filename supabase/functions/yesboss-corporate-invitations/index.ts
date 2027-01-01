import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

function hex(bytes: ArrayBuffer): string {
  return [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
async function sha256(value: string): Promise<string> {
  return hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
}
function newToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
function safePortalUrl(value: string | undefined): URL | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) return null;
    return url;
  } catch { return null; }
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const authHeader = request.headers.get("Authorization");
  if (!authHeader) return json({ error: "Authorization required" }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceKey) return json({ error: "Invitation service is not configured." }, 503);

  const callerClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: authData, error: authError } = await callerClient.auth.getUser();
  if (authError || !authData.user) return json({ error: "A valid YESBOSS login is required." }, 401);

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  try {
    const body = await request.json();
    const action = String(body?.action || "");
    if (action === "accept") {
      const token = String(body?.token || "").trim().toLowerCase();
      if (!/^[0-9a-f]{64}$/.test(token)) return json({ error: "Invitation link is invalid." }, 400);
      const { data, error } = await callerClient.rpc("yesboss_accept_corporate_invitation", {
        p_token_hash: await sha256(token),
      });
      if (error) return json({ error: error.message || "Could not accept the invitation." }, 400);
      return json({ ok: true, accepted: data?.[0] || null });
    }

    if (action !== "create") return json({ error: "Unsupported invitation action." }, 400);
    const accountId = String(body?.account_id || "").trim();
    const email = String(body?.email || "").trim().toLowerCase();
    const memberRole = String(body?.member_role || "booker").trim().toLowerCase();
    const fullName = String(body?.full_name || "").trim();
    const mobile = String(body?.mobile || "").trim();
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(accountId)) {
      return json({ error: "A valid company account is required." }, 400);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      return json({ error: "Enter a valid email address." }, 400);
    }
    if (!["company_admin", "booker", "viewer"].includes(memberRole)) {
      return json({ error: "Choose a valid company role." }, 400);
    }
    if (fullName.length < 2 || fullName.length > 100) {
      return json({ error: "Enter the colleague's full name (2–100 characters)." }, 400);
    }
    if (!/^\+[1-9][0-9]{7,14}$/.test(mobile)) {
      return json({ error: "Enter the colleague's mobile number in international format, for example +9715XXXXXXXX." }, 400);
    }
    if (email === String(authData.user.email || "").trim().toLowerCase()) {
      return json({ error: "You are already a Company Admin of this account." }, 409);
    }

    const { data: profile, error: profileError } = await admin.from("profiles")
      .select("id,role,is_active").eq("id", authData.user.id).maybeSingle();
    if (profileError || !profile || profile.role !== "customer" || profile.is_active !== true) {
      return json({ error: "An active YESBOSS Customer account is required." }, 403);
    }

    const { data: membership, error: membershipError } = await admin.from("corporate_account_members")
      .select("id,member_role,status,corporate_accounts!inner(id,status)")
      .eq("account_id", accountId).eq("user_id", authData.user.id)
      .eq("member_role", "company_admin").eq("status", "active")
      .eq("corporate_accounts.status", "active").maybeSingle();
    if (membershipError || !membership) {
      return json({ error: "Only an active Company Admin can invite members to this company." }, 403);
    }

    const portalUrl = safePortalUrl(Deno.env.get("YESBOSS_CUSTOMER_PORTAL_URL"));
    if (!portalUrl) return json({ error: "Set YESBOSS_CUSTOMER_PORTAL_URL to the HTTPS customer portal URL and allow-list it in Supabase Auth redirects." }, 503);

    // Bound invitation email volume per company, inviter and recipient.
    const windowStart = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const [accountRate, inviterRate, recipientRate] = await Promise.all([
      admin.from("corporate_account_invitations").select("id", { count: "exact", head: true })
        .eq("account_id", accountId).gte("created_at", windowStart),
      admin.from("corporate_account_invitations").select("id", { count: "exact", head: true })
        .eq("invited_by", authData.user.id).gte("created_at", windowStart),
      admin.from("corporate_account_invitations").select("id", { count: "exact", head: true })
        .eq("email", email).gte("created_at", windowStart),
    ]);
    const rateErrors = [accountRate.error, inviterRate.error, recipientRate.error].filter(Boolean);
    if (rateErrors.length) return json({ error: "Could not verify invitation sending limits. Please retry shortly." }, 503);
    if ((accountRate.count || 0) >= 20) {
      return json({ error: "This company has reached its invitation limit of 20 emails per hour. Please try again later." }, 429);
    }
    if ((inviterRate.count || 0) >= 10) {
      return json({ error: "You have reached your invitation limit of 10 emails per hour. Please try again later." }, 429);
    }
    if ((recipientRate.count || 0) >= 3) {
      return json({ error: "This email address has received the maximum of 3 YESBOSS invitations in the last hour. Please try again later." }, 429);
    }

    const token = newToken();
    const tokenHash = await sha256(token);
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();

    const { data: priorInvites, error: priorError } = await admin.from("corporate_account_invitations")
      .select("id").eq("account_id", accountId).eq("email", email).eq("status", "pending");
    if (priorError) return json({ error: "Could not check existing invitations." }, 500);
    if (priorInvites?.length) {
      const { error: revokeError } = await admin.from("corporate_account_invitations")
        .update({ status: "revoked", updated_at: new Date().toISOString() })
        .in("id", priorInvites.map((row: { id: string }) => row.id));
      if (revokeError) return json({ error: "Could not replace the previous pending invitation." }, 500);
    }

    const { data: inviteRow, error: insertError } = await admin.from("corporate_account_invitations")
      .insert({
        account_id: accountId,
        email,
        member_role: memberRole,
        token_hash: tokenHash,
        invited_by: authData.user.id,
        expires_at: expiresAt,
        status: "pending",
      })
      .select("id").single();
    if (insertError || !inviteRow) return json({ error: "Could not create the invitation record." }, 500);

    const redirect = new URL(portalUrl.toString());
    redirect.searchParams.set("corporate_invite", token);
    const { error: mailError } = await admin.auth.admin.inviteUserByEmail(email, {
      redirectTo: redirect.toString(),
      data: { yesboss_signup_type: "customer", full_name: fullName, mobile, yesboss_invitation_id: inviteRow.id },
    });
    if (mailError) {
      await admin.from("corporate_account_invitations")
        .update({ status: "failed", updated_at: new Date().toISOString() }).eq("id", inviteRow.id);
      return json({ error: "Supabase could not send the invitation email. Check the project's Auth email/SMTP configuration, then create a new invitation." }, 502);
    }

    return json({
      ok: true,
      invitation_id: inviteRow.id,
      email,
      member_role: memberRole,
      expires_at: expiresAt,
      message: "Invitation email sent. The person must accept it using the same email address.",
    }, 201);
  } catch (error) {
    console.error("YESBOSS corporate invitation failed:", error);
    return json({ error: "Invitation request could not be completed." }, 500);
  }
});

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

    // Rate-limit checks, pending-invite replacement and row creation are serialized in one DB transaction.
    const token = newToken();
    const tokenHash = await sha256(token);
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const { data: invitationId, error: reserveError } = await admin.rpc("yesboss_reserve_corporate_invitation", {
      p_account_id: accountId,
      p_email: email,
      p_member_role: memberRole,
      p_token_hash: tokenHash,
      p_invited_by: authData.user.id,
      p_expires_at: expiresAt,
    });
    if (reserveError || !invitationId) {
      const reason = reserveError?.message || "Could not reserve the invitation.";
      if (/invitation limit/i.test(reason)) return json({ error: reason }, 429);
      return json({ error: "Could not safely reserve the invitation. Please retry shortly." }, 503);
    }

    const redirect = new URL(portalUrl.toString());
    redirect.searchParams.set("corporate_invite", token);
    const { error: mailError } = await admin.auth.admin.inviteUserByEmail(email, {
      redirectTo: redirect.toString(),
      data: { yesboss_signup_type: "customer", full_name: fullName, mobile, yesboss_invitation_id: invitationId },
    });
    if (mailError) {
      await admin.from("corporate_account_invitations")
        .update({ status: "failed", updated_at: new Date().toISOString() }).eq("id", invitationId);
      return json({ error: "Supabase could not send the invitation email. Check the project's Auth email/SMTP configuration, then create a new invitation." }, 502);
    }

    return json({
      ok: true,
      invitation_id: invitationId,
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

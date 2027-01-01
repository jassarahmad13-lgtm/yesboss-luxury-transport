import fs from "node:fs";
import assert from "node:assert/strict";

const migration=fs.readFileSync("supabase/migrations/20270101110000_corporate_email_invitations.sql","utf8");
const edge=fs.readFileSync("supabase/functions/yesboss-corporate-invitations/index.ts","utf8");
const customer=fs.readFileSync("customer.js","utf8");
const publicCustomer=fs.readFileSync("public/customer.js","utf8");

assert.match(migration,/create table if not exists public\.corporate_account_invitations/i);
assert.match(migration,/token_hash text not null unique/i);
assert.match(migration,/alter table public\.corporate_account_invitations enable row level security/i);
assert.match(migration,/revoke all on public\.corporate_account_invitations from public,anon,authenticated/i);
assert.match(migration,/security definer\s+set search_path = ''/i);
assert.match(migration,/auth\.uid\(\) is null/i);
assert.match(migration,/u\.email_confirmed_at is not null/i);
assert.match(migration,/lower\(trim\(v_invite\.email\)\)<>v_email/i);
assert.match(migration,/v_invite\.expires_at<=now\(\) then[\s\S]*?raise exception 'This invitation has expired/i);
assert.match(migration,/where i\.token_hash=p_token_hash\s+for update/i);
assert.match(migration,/set status='accepted',accepted_by=auth\.uid\(\),accepted_at=now\(\)/i);
assert.match(migration,/grant execute on function public\.yesboss_accept_corporate_invitation\(text\) to authenticated/i);

assert.match(edge,/auth\.admin\.inviteUserByEmail/i);
assert.match(edge,/crypto\.subtle\.digest\("SHA-256"/i);
assert.match(edge,/corporate_account_members/i);
assert.match(edge,/member_role.*company_admin/i);
assert.match(edge,/YESBOSS_CUSTOMER_PORTAL_URL/i);
assert.match(edge,/Date\.now\(\) \+ 60 \* 60 \* 1000/);
assert.match(edge,/yesboss_signup_type: "customer"/i);
assert.ok(edge.includes('if (!/^\\+[1-9][0-9]{7,14}$/.test(mobile))'),"E.164 mobile validation must accept a literal leading plus sign");
assert.match(edge,/full_name: fullName, mobile/i);
assert.match(migration,/email_confirmed_at is not null/i);
assert.match(edge,/redirect\.searchParams\.set\("corporate_invite", token\)/i);
assert.match(edge,/action === "accept"/i);
assert.doesNotMatch(edge,/console\.(log|error)\([^\n]*(token|serviceKey|authHeader)/i);
assert.doesNotMatch(customer,/SUPABASE_SERVICE_ROLE_KEY|service_role/i);
assert.match(customer,/data-team-invite/);
assert.match(customer,/invite_full_name/);
assert.match(customer,/invite_mobile/);
assert.match(customer,/expires in one hour/i);
assert.match(customer,/yesboss-corporate-invitations/);
assert.match(customer,/acceptCustomerCorporateInvitationFromUrl/);
assert.equal(customer,publicCustomer,"customer.js and public/customer.js must remain byte-for-byte mirrored");

console.log("Corporate email invitation security and portal contract checks passed.");

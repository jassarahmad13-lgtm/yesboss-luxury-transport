-- Trigger-only invoice promo helpers must not be callable through PostgREST RPC.
-- PostgreSQL checks EXECUTE when a trigger is created; trigger execution itself
-- does not require application roles to retain direct EXECUTE privileges.
revoke all on function public.yesboss_apply_invoice_promo_discount() from public, anon, authenticated;
revoke all on function public.yesboss_link_invoice_promo_application() from public, anon, authenticated;

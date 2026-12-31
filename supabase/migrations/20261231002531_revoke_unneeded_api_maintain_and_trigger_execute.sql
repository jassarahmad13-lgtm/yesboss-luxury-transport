-- PostgreSQL 17 adds MAINTAIN to table privileges. API roles do not need
-- maintenance privileges on application data tables.
revoke maintain on all tables in schema public from public, anon, authenticated;

-- These are trigger-only functions (not RPC endpoints). Existing triggers
-- continue to invoke them; API roles should not have direct EXECUTE grants.
revoke execute on function public.enforce_driver_shift_no_overlap() from public, anon, authenticated;
revoke execute on function public.validate_vehicle_driver_assignment() from public, anon, authenticated;
revoke execute on function public.yesboss_guard_invoice_lifecycle() from public, anon, authenticated;
revoke execute on function public.yesboss_record_invoice_payment() from public, anon, authenticated;

-- Remove Supabase default REFERENCES/TRIGGER/TRUNCATE grants from private CRM and billing tables.
revoke all on public.customers from anon, authenticated;
grant select, insert, update on public.customers to authenticated;
revoke all on public.invoices from anon, authenticated;
grant select, insert, update on public.invoices to authenticated;
revoke all on public.invoice_events from anon, authenticated;
grant select on public.invoice_events to authenticated;
revoke all on sequence public.yesboss_invoice_number_seq from anon, authenticated;
grant usage, select on sequence public.yesboss_invoice_number_seq to authenticated;

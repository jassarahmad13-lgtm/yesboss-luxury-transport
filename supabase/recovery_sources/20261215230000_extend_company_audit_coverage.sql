create index if not exists company_audit_log_created_at_idx
  on public.company_audit_log (created_at desc);
create index if not exists company_audit_log_table_created_at_idx
  on public.company_audit_log (table_name, created_at desc);
create index if not exists company_audit_log_actor_created_at_idx
  on public.company_audit_log (actor_user_id, created_at desc);

drop trigger if exists yesboss_company_audit on public.profiles;
create trigger yesboss_company_audit
after insert or update or delete on public.profiles
for each row execute function public.yesboss_capture_company_audit();

drop trigger if exists yesboss_company_audit on public.driver_device_access;
create trigger yesboss_company_audit
after insert or update or delete on public.driver_device_access
for each row execute function public.yesboss_capture_company_audit();

drop trigger if exists yesboss_company_audit on public.office_access_requests;
create trigger yesboss_company_audit
after insert or update or delete on public.office_access_requests
for each row execute function public.yesboss_capture_company_audit();

drop trigger if exists yesboss_company_audit on public.finance_transactions;
create trigger yesboss_company_audit
after insert or update or delete on public.finance_transactions
for each row execute function public.yesboss_capture_company_audit();

drop trigger if exists yesboss_company_audit on public.fuel_transactions;
create trigger yesboss_company_audit
after insert or update or delete on public.fuel_transactions
for each row execute function public.yesboss_capture_company_audit();

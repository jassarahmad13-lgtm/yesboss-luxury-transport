grant select, insert, update, delete on table public.finance_transactions to authenticated;
grant select, insert, update, delete on table public.fuel_logs to authenticated;
revoke all privileges on table public.finance_transactions, public.fuel_logs from anon;

drop policy if exists fuel_logs_staff_all on public.fuel_logs;
drop policy if exists fuel_logs_staff_select on public.fuel_logs;
drop policy if exists fuel_logs_staff_insert on public.fuel_logs;
drop policy if exists fuel_logs_staff_update on public.fuel_logs;
drop policy if exists fuel_logs_staff_delete on public.fuel_logs;

create policy fuel_logs_staff_select
on public.fuel_logs for select to authenticated
using (is_staff());

create policy fuel_logs_staff_insert
on public.fuel_logs for insert to authenticated
with check (is_staff() and created_by = (select auth.uid()));

create policy fuel_logs_staff_update
on public.fuel_logs for update to authenticated
using (is_staff())
with check (is_staff());

create policy fuel_logs_staff_delete
on public.fuel_logs for delete to authenticated
using (is_staff());

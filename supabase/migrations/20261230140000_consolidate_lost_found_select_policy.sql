drop policy if exists customer_lost_found_customer_select on public.customer_lost_found_reports;
drop policy if exists customer_lost_found_staff_select on public.customer_lost_found_reports;
create policy customer_lost_found_customer_or_staff_select
on public.customer_lost_found_reports
for select
to authenticated
using (
  customer_user_id = (select auth.uid())
  or public.is_staff()
);
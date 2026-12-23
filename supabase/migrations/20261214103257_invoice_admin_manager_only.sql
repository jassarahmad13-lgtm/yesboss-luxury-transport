-- Keep invoice values restricted to active administrators and managers.
drop policy if exists invoices_office_read on public.invoices;
create policy invoices_office_read on public.invoices for select to authenticated
using (exists (select 1 from public.profiles p where p.id=(select auth.uid()) and p.is_active=true and p.role in ('admin','manager')));
drop policy if exists invoices_office_insert on public.invoices;
create policy invoices_office_insert on public.invoices for insert to authenticated
with check (exists (select 1 from public.profiles p where p.id=(select auth.uid()) and p.is_active=true and p.role in ('admin','manager')));
drop policy if exists invoices_office_update on public.invoices;
create policy invoices_office_update on public.invoices for update to authenticated
using (exists (select 1 from public.profiles p where p.id=(select auth.uid()) and p.is_active=true and p.role in ('admin','manager')))
with check (exists (select 1 from public.profiles p where p.id=(select auth.uid()) and p.is_active=true and p.role in ('admin','manager')));

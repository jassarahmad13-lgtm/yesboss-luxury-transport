-- Optimize WhatsApp inbox staff policies by evaluating auth.uid() once per statement.
-- Authorization remains restricted to active admin, manager, and staff profiles.

drop policy if exists whatsapp_inbox_staff_read on public.whatsapp_inbox;
create policy whatsapp_inbox_staff_read
on public.whatsapp_inbox
for select
to authenticated
using (
  exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.is_active = true
      and p.role in ('admin','manager','staff')
  )
);

drop policy if exists whatsapp_inbox_staff_update on public.whatsapp_inbox;
create policy whatsapp_inbox_staff_update
on public.whatsapp_inbox
for update
to authenticated
using (
  exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.is_active = true
      and p.role in ('admin','manager','staff')
  )
)
with check (
  exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.is_active = true
      and p.role in ('admin','manager','staff')
  )
);

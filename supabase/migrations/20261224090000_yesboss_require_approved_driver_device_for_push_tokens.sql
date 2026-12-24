-- Drivers may read only their own device approval row. The push-token RLS
-- predicate below relies on this policy to verify the matching approved device.
drop policy if exists "Drivers view their own device approval" on public.driver_device_access;
create policy "Drivers view their own device approval"
on public.driver_device_access
for select
to authenticated
using (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and lower(p.role) = 'driver'
      and p.is_active = true
  )
);

-- Driver push tokens must obey the same single-device approval gate as the driver workspace.
-- A modified client must not register a second, unapproved phone as a notification recipient.
drop policy if exists "Users manage their own push tokens" on public.push_device_tokens;

create policy "Users read their own push tokens"
on public.push_device_tokens
for select
to authenticated
using (user_id = (select auth.uid()));

create policy "Active approved installations register push tokens"
on public.push_device_tokens
for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.is_active = true
      and (
        lower(p.role) in ('admin', 'manager', 'staff', 'customer')
        or (
          lower(p.role) = 'driver'
          and exists (
            select 1
            from public.driver_device_access d
            where d.user_id = p.id
              and d.device_id = public.push_device_tokens.device_id
              and d.status = 'approved'
          )
        )
      )
  )
);

create policy "Active approved installations update push tokens"
on public.push_device_tokens
for update
to authenticated
using (user_id = (select auth.uid()))
with check (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.is_active = true
      and (
        lower(p.role) in ('admin', 'manager', 'staff', 'customer')
        or (
          lower(p.role) = 'driver'
          and exists (
            select 1
            from public.driver_device_access d
            where d.user_id = p.id
              and d.device_id = public.push_device_tokens.device_id
              and d.status = 'approved'
          )
        )
      )
  )
);

-- Keep logout/revocation cleanup available even after a driver device is revoked.
create policy "Users delete their own push tokens"
on public.push_device_tokens
for delete
to authenticated
using (user_id = (select auth.uid()));

create table if not exists public.whatsapp_inbox (
  id uuid primary key default gen_random_uuid(),
  waba_phone_number_id text,
  wa_message_id text not null unique,
  from_phone text not null,
  contact_name text,
  message_type text not null default 'text',
  message_text text,
  raw_payload jsonb not null default '{}'::jsonb,
  processing_status text not null default 'pending'
    check (processing_status in ('pending','reviewed','converted','ignored','failed')),
  booking_id uuid references public.bookings(id) on delete set null,
  received_at timestamptz not null default now(),
  processed_at timestamptz
);
create index if not exists whatsapp_inbox_status_received_idx
  on public.whatsapp_inbox (processing_status, received_at desc);
create index if not exists whatsapp_inbox_from_phone_idx
  on public.whatsapp_inbox (from_phone, received_at desc);
alter table public.whatsapp_inbox enable row level security;
revoke all on public.whatsapp_inbox from anon, authenticated;
grant select, update on public.whatsapp_inbox to authenticated;
drop policy if exists whatsapp_inbox_staff_read on public.whatsapp_inbox;
create policy whatsapp_inbox_staff_read on public.whatsapp_inbox
  for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid()
    and p.is_active = true and p.role in ('admin','manager','staff')));
drop policy if exists whatsapp_inbox_staff_update on public.whatsapp_inbox;
create policy whatsapp_inbox_staff_update on public.whatsapp_inbox
  for update to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid()
    and p.is_active = true and p.role in ('admin','manager','staff')))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid()
    and p.is_active = true and p.role in ('admin','manager','staff')));

-- Immutable audit trail for invoice creation, issue, payment and void events.
create table if not exists public.invoice_events (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete restrict,
  actor_user_id uuid references public.profiles(id) on delete set null,
  event_type text not null check (event_type in ('invoice_created','invoice_sent','invoice_paid','invoice_voided','invoice_updated')),
  previous_status text,
  new_status text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists invoice_events_invoice_created_idx
  on public.invoice_events(invoice_id,created_at desc);
alter table public.invoice_events enable row level security;
drop policy if exists invoice_events_manager_read on public.invoice_events;
create policy invoice_events_manager_read on public.invoice_events for select to authenticated
using (exists (select 1 from public.profiles p where p.id=(select auth.uid()) and p.is_active=true and p.role in ('admin','manager')));
revoke all on public.invoice_events from anon, authenticated;
grant select on public.invoice_events to authenticated;

create or replace function public.yesboss_invoice_audit_trigger()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_type text;
  v_old_status text;
  v_new_status text;
begin
  if tg_op = 'INSERT' then
    v_type := 'invoice_created';
    v_old_status := null;
    v_new_status := new.status;
  else
    v_old_status := old.status;
    v_new_status := new.status;
    if old.status is distinct from new.status then
      v_type := case new.status
        when 'sent' then 'invoice_sent'
        when 'paid' then 'invoice_paid'
        when 'void' then 'invoice_voided'
        else 'invoice_updated'
      end;
    else
      v_type := 'invoice_updated';
    end if;
  end if;

  insert into public.invoice_events(invoice_id,actor_user_id,event_type,previous_status,new_status,details)
  values (
    new.id,
    (select auth.uid()),
    v_type,
    v_old_status,
    v_new_status,
    jsonb_build_object('invoice_number',new.invoice_number,'total_amount',new.total_amount,'currency',new.currency)
  );
  return new;
end;
$function$;

revoke all on function public.yesboss_invoice_audit_trigger() from public, anon, authenticated;
drop trigger if exists yesboss_invoice_audit on public.invoices;
create trigger yesboss_invoice_audit
after insert or update on public.invoices
for each row execute function public.yesboss_invoice_audit_trigger();

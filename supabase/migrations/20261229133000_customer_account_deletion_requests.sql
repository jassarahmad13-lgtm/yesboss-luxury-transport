-- Customer account deletion requests: authenticated self-service request, manually reviewed by Office.
create table if not exists public.customer_account_deletion_requests (
 id uuid primary key default gen_random_uuid(),
 user_id uuid references public.profiles(id) on delete set null,
 email_snapshot text,
 status text not null default 'pending' check (status in ('pending','under_review','approved','completed','rejected')),
 requested_at timestamptz not null default now(),
 reviewed_by uuid references public.profiles(id) on delete set null,
 reviewed_at timestamptz,
 completed_at timestamptz,
 office_notes text
);
create index if not exists customer_account_deletion_requests_status_idx
 on public.customer_account_deletion_requests(status, requested_at desc);
create index if not exists customer_account_deletion_requests_user_idx
 on public.customer_account_deletion_requests(user_id, requested_at desc);
alter table public.customer_account_deletion_requests enable row level security;
drop policy if exists customer_deletion_requests_office_read on public.customer_account_deletion_requests;
create policy customer_deletion_requests_office_read on public.customer_account_deletion_requests
 for select to authenticated using (
 exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.is_active=true and p.role in ('admin','manager'))
);
drop policy if exists customer_deletion_requests_office_update on public.customer_account_deletion_requests;
create policy customer_deletion_requests_office_update on public.customer_account_deletion_requests
 for update to authenticated using (
 exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.is_active=true and p.role in ('admin','manager'))
) with check (
 exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.is_active=true and p.role in ('admin','manager'))
);
revoke all on public.customer_account_deletion_requests from anon, public, authenticated;
grant select, update on public.customer_account_deletion_requests to authenticated;

create or replace function public.yesboss_request_account_deletion()
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare v_id uuid; v_email text;
begin
 if auth.uid() is null then raise exception 'Please sign in to request account deletion.'; end if;
 if not exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='customer' and p.is_active=true) then
   raise exception 'An active Customer account is required.';
 end if;
 select u.email into v_email from auth.users u where u.id=auth.uid();
 if exists(select 1 from public.customer_account_deletion_requests r where r.user_id=auth.uid() and r.status in ('pending','under_review','approved')) then
   raise exception 'A deletion request is already open for this account.';
 end if;
 insert into public.customer_account_deletion_requests(user_id,email_snapshot)
 values(auth.uid(),v_email) returning id into v_id;
 return v_id;
end;
$$;
revoke all on function public.yesboss_request_account_deletion() from public, anon;
grant execute on function public.yesboss_request_account_deletion() to authenticated;

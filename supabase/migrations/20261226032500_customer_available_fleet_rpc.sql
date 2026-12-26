-- Expose only customer-safe active fleet fields through a role-guarded RPC.
create schema if not exists private;
grant usage on schema private to authenticated;

create or replace function private.yesboss_customer_available_vehicles_impl()
returns table (
  id uuid,
  make_model text,
  vehicle_type text,
  color text,
  image_url text
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.role = 'customer'
      and p.is_active is true
  ) then
    raise exception 'An active customer account is required to view the YESBOSS fleet.';
  end if;

  return query
    select v.id, v.make_model, v.vehicle_type, v.color, v.image_url
    from public.vehicles v
    where v.status = 'active'
    order by v.vehicle_type, v.make_model;
end;
$$;

revoke all on function private.yesboss_customer_available_vehicles_impl() from public, anon;
grant execute on function private.yesboss_customer_available_vehicles_impl() to authenticated;

create or replace function public.yesboss_customer_available_vehicles()
returns table (
  id uuid,
  make_model text,
  vehicle_type text,
  color text,
  image_url text
)
language sql
security invoker
set search_path = ''
as $$
  select * from private.yesboss_customer_available_vehicles_impl();
$$;

revoke all on function public.yesboss_customer_available_vehicles() from public, anon;
grant execute on function public.yesboss_customer_available_vehicles() to authenticated;

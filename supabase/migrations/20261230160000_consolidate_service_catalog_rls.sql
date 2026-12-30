drop policy if exists yesboss_service_catalog_company_manage on public.yesboss_service_catalog;
drop policy if exists yesboss_service_catalog_customer_read on public.yesboss_service_catalog;

create policy yesboss_service_catalog_select
on public.yesboss_service_catalog
for select to authenticated
using (
  active = true
  or exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.is_active = true
      and p.role in ('admin','manager','office')
  )
);

create policy yesboss_service_catalog_company_insert
on public.yesboss_service_catalog
for insert to authenticated
with check (
  exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.is_active = true
      and p.role in ('admin','manager','office')
  )
);

create policy yesboss_service_catalog_company_update
on public.yesboss_service_catalog
for update to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.is_active = true
      and p.role in ('admin','manager','office')
  )
)
with check (
  exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.is_active = true
      and p.role in ('admin','manager','office')
  )
);

create policy yesboss_service_catalog_company_delete
on public.yesboss_service_catalog
for delete to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.is_active = true
      and p.role in ('admin','manager','office')
  )
);
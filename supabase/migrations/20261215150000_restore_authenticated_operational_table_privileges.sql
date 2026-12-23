-- Restore the table-level privileges required by the authenticated app.
-- Row Level Security remains enabled and continues to decide which rows each user may access.
grant select, insert, update
  on table public.customer_booking_requests
  to authenticated;

grant select, insert, update
  on table public.driver_payroll
  to authenticated;

grant select, insert, update
  on table public.office_access_requests
  to authenticated;

grant select, insert, update, delete
  on table public.maintenance_records
  to authenticated;

grant select, insert, update, delete
  on table public.push_device_tokens
  to authenticated;

-- Explicitly keep anonymous users out of these private operational tables.
revoke all privileges
  on table public.customer_booking_requests,
            public.driver_payroll,
            public.office_access_requests,
            public.maintenance_records,
            public.push_device_tokens
  from anon;

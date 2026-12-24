-- Enforce payroll arithmetic at the database boundary as well as in the UI.
-- This prevents direct Data API writes from storing a forged net payable.
alter table public.driver_payroll
  add constraint driver_payroll_net_payable_matches_components
  check (
    net_payable = round(
      basic_salary + trip_commission + bonus - deductions - advances,
      2
    )
  );

alter table public.staff_payroll
  add constraint staff_payroll_net_payable_matches_components
  check (
    net_payable = round(
      basic_salary + bonus - deductions - advances,
      2
    )
  );

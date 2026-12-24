alter table public.staff_payroll
  add constraint staff_payroll_amount_paid_not_above_net_check
  check (amount_paid <= net_payable) not valid;

alter table public.staff_payroll
  validate constraint staff_payroll_amount_paid_not_above_net_check;

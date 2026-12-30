-- Prepare a safe, retryable Customer account deletion workflow.
ALTER TABLE public.customer_account_deletion_requests
  ADD COLUMN IF NOT EXISTS customer_id_snapshot uuid,
  ADD COLUMN IF NOT EXISTS execution_error text;

-- Keep business/financial records while removing a deleted account's actor identity.
ALTER TABLE public.expenses ALTER COLUMN created_by DROP NOT NULL;
ALTER TABLE public.expenses DROP CONSTRAINT IF EXISTS expenses_created_by_fkey;
ALTER TABLE public.expenses ADD CONSTRAINT expenses_created_by_fkey
  FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.finance_transactions ALTER COLUMN created_by DROP NOT NULL;
ALTER TABLE public.finance_transactions DROP CONSTRAINT IF EXISTS finance_transactions_created_by_fkey;
ALTER TABLE public.finance_transactions ADD CONSTRAINT finance_transactions_created_by_fkey
  FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.fuel_logs ALTER COLUMN created_by DROP NOT NULL;
ALTER TABLE public.fuel_logs DROP CONSTRAINT IF EXISTS fuel_logs_created_by_fkey;
ALTER TABLE public.fuel_logs ADD CONSTRAINT fuel_logs_created_by_fkey
  FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.maintenance_records ALTER COLUMN created_by DROP NOT NULL;
ALTER TABLE public.maintenance_records DROP CONSTRAINT IF EXISTS maintenance_records_created_by_fkey;
ALTER TABLE public.maintenance_records ADD CONSTRAINT maintenance_records_created_by_fkey
  FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.driver_payroll ALTER COLUMN created_by DROP NOT NULL;
ALTER TABLE public.driver_payroll DROP CONSTRAINT IF EXISTS driver_payroll_created_by_fkey;
ALTER TABLE public.driver_payroll ADD CONSTRAINT driver_payroll_created_by_fkey
  FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.staff_payroll ALTER COLUMN created_by DROP NOT NULL;
ALTER TABLE public.staff_payroll DROP CONSTRAINT IF EXISTS staff_payroll_created_by_fkey;
ALTER TABLE public.staff_payroll ADD CONSTRAINT staff_payroll_created_by_fkey
  FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.staff_attendance DROP CONSTRAINT IF EXISTS staff_attendance_marked_by_fkey;
ALTER TABLE public.staff_attendance ADD CONSTRAINT staff_attendance_marked_by_fkey
  FOREIGN KEY (marked_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.platform_trip_transactions DROP CONSTRAINT IF EXISTS platform_trip_transactions_imported_by_fkey;
ALTER TABLE public.platform_trip_transactions ADD CONSTRAINT platform_trip_transactions_imported_by_fkey
  FOREIGN KEY (imported_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.salik_transactions DROP CONSTRAINT IF EXISTS salik_transactions_imported_by_fkey;
ALTER TABLE public.salik_transactions ADD CONSTRAINT salik_transactions_imported_by_fkey
  FOREIGN KEY (imported_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.fuel_transactions DROP CONSTRAINT IF EXISTS fuel_transactions_imported_by_fkey;
ALTER TABLE public.fuel_transactions ADD CONSTRAINT fuel_transactions_imported_by_fkey
  FOREIGN KEY (imported_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.driver_device_access DROP CONSTRAINT IF EXISTS driver_device_access_approved_by_fkey;
ALTER TABLE public.driver_device_access ADD CONSTRAINT driver_device_access_approved_by_fkey
  FOREIGN KEY (approved_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.office_access_requests DROP CONSTRAINT IF EXISTS office_access_requests_reviewed_by_fkey;
ALTER TABLE public.office_access_requests ADD CONSTRAINT office_access_requests_reviewed_by_fkey
  FOREIGN KEY (reviewed_by) REFERENCES auth.users(id) ON DELETE SET NULL;

COMMENT ON COLUMN public.customer_account_deletion_requests.customer_id_snapshot IS
  'CRM customer row retained for invoice/legal record continuity while personal profile fields are anonymized after Auth deletion.';
COMMENT ON COLUMN public.customer_account_deletion_requests.execution_error IS
  'Last safe account-deletion execution error; contains no credentials or customer secrets.';

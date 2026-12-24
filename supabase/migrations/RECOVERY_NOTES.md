# Supabase migration source recovery

This note tracks historical SQL source files recorded in the linked YESBOSS Supabase project's `supabase_migrations.schema_migrations` history and their availability in the repository.

## Safety rules

- Source-history recovery is documentation and source restoration only. Restored historical SQL must **not** be executed again against the existing production project.
- The linked production project already contains the applied effects of these historical migrations. Do not replay restored files against production.
- The Supabase migration history was created through the connected migration workflow, so several recorded migration names/versions do not exactly match the original filename prefixes. Do not run `supabase db push` or bulk migration repair until the version/name mapping has been reconciled.
- Any future schema repair must be additive, checked against the live schema, and must not drop or reset existing production data.

## Audit snapshot — 24 December 2026

- Live Supabase migration history: **87 entries**.
- SQL migration files currently on `main`: **72 files**.
- **23 distinct live migration names** still have no matching SQL source in the accessible repository branches. They are listed below and have deliberately **not** been recreated from guesses.
- Three registry names are stored with timestamp-prefixed filenames and do have matching source files: `20261213100000_customer_request_booking_conversion`, `20261213101500_booking_passenger_and_special_instructions`, and `20261224060000_yesboss_lock_booking_event_audit_writes`. These are not missing sources.
- The registry contains `link_customer_request_bookings_to_crm` twice under two different versions; the repository has one matching source file. This duplicate registry entry does not create a second missing source.

## Unrecovered migration sources

- `yesboss_self_signup_and_admin_approval`
- `yesboss_bulk_booking_import_dispatch`
- `yesboss_dispatch_vehicle_match_fix`
- `yesboss_allow_pending_dispatch_status`
- `yesboss_bulk_dispatch_invoker_security`
- `yesboss_push_device_tokens`
- `driver_shifts_attendance_leave`
- `whatsapp_inbox_realtime_publication`
- `yesboss_foreign_key_performance_indexes`
- `bulk_booking_server_fingerprint_deduplication`
- `bulk_dispatch_shift_attendance_eligibility`
- `bulk_booking_import_v2_extra_fields`
- `company_wide_audit_trail`
- `optimize_company_audit_admin_rls`
- `clear_driver_vehicle_link_before_vehicle_delete`
- `align_bulk_dispatch_gap_with_manual_dispatch`
- `grant_push_service_role_minimum_access`
- `yesboss_test_driver_push_tokens_rpc`
- `minimize_booking_push_payload_and_lock_test_rpc`
- `yesboss_align_bulk_passenger_limit_20`
- `yesboss_driver_stop_live_location_after_trip`
- `restrict_staff_to_whatsapp_inbox`
- `customer_live_location_in_own_booking_progress`

The remaining source must be recovered from the original migration execution records or reconstructed only after a full, non-destructive live-schema comparison. The current production database is not to be changed merely to make this historical file list complete.

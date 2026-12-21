# YESBOSS — Company Pilot Remaining Work

Updated: 2026-12-22

This checklist is the active release tracker. Completed and already-passed checks are not repeated unless a later code change affects them.

## Confirmed complete — preserve these results
- [x] Signed Android release-candidate APK built and signature verified.
- [x] Emulator Office login and dashboard smoke test passed.
- [x] Physical Vivo Office and Driver login/dashboard checks passed on the earlier compatible build.
- [x] Physical Vivo push notification test arrived with sound and vibration.
- [x] Push-routing hardening PR #7 merged into `main`; main validation passed.
- [x] Supabase production schema includes RLS-enabled operational tables and the applied migrations for booking dispatch, bulk import, customer requests, finance/fleet, and push notifications.
- [x] Supabase push Edge Function and booking notification trigger infrastructure are deployed.
- [x] Pro-only leaked-password protection is explicitly excluded; use available free password-policy controls instead.

## Remaining work — complete in order

### Stage 1 — Safe release integration
- [ ] Reconcile `main`, `feature/booking-photo-evidence`, and `feature/bulk-booking-dispatch` without force-pushing or blind merging.
- [ ] Preserve the current push-routing changes from PR #7.
- [ ] Resolve duplicate/overlapping migrations and confirm the chosen release tree matches the already-applied production schema.
- [ ] Run the existing release/validation workflow on the integrated branch.
- [ ] Open a reviewable PR to `main`; merge only after clean validation.

### Stage 2 — Booking and notification end-to-end
- [ ] Verify the deployed database trigger, Vault secret lookup, Edge Function, and FCM routing using a legitimate company booking event.
- [ ] Confirm driver notification and office notification rules, with no test/fake booking inserted into production.
- [ ] Confirm booking lifecycle: assigned, accepted, arrived, guest received, completed/cancelled.

### Stage 3 — WhatsApp / Excel bulk intake and dispatch
- [ ] Verify WhatsApp parser and spreadsheet import with safe sample data.
- [ ] Verify duplicate detection, batching, guest-detail preservation, and fair vehicle/driver-aware allocation.
- [ ] Confirm imported bookings are visible to Office and assigned Driver.

### Stage 4 — Role access and device controls
- [ ] Verify Admin, Office/Manager, Driver, and Customer access boundaries.
- [ ] Verify driver device approval/revocation and account switching.
- [ ] Review remaining SECURITY DEFINER advisor warnings; retain only functions with intentional, enforced authorization.

### Stage 5 — Driver operations
- [ ] Verify driver booking updates, shift/attendance, leave, optional live location, and booking photo evidence where enabled.

### Stage 6 — Fleet and compliance
- [ ] Verify vehicle register, driver/vehicle assignment, registration/insurance expiry, service/odometer, fuel and Salik records.

### Stage 7 — Finance and reporting
- [ ] Verify expenses, income, payroll, platform trip imports, invoices/VAT, audit trail, and export/report totals.

### Stage 8 — Company pilot
- [ ] Run a limited pilot with authorized company office staff and real drivers.
- [ ] Record issues, fix blockers, and obtain company acceptance.

### Stage 9 — Final Android handover
- [ ] Build a fresh signed APK from the validated `main` release commit.
- [ ] Verify signature, install/update behavior, versioning, and final device smoke test.
- [ ] Deliver APK and concise installation/operations notes to the company.

### Stage 10 — Play Store (last, separate approval)
- [ ] Prepare store listing, privacy/data-safety disclosures, screenshots, and production release.
- [ ] Do not publish to Play Store without explicit user approval.

## Guardrails
- Never force-merge the divergent PRs.
- Never create synthetic bookings or trigger real production notifications without an authorized legitimate workflow.
- Do not claim a stage is complete without tool-backed evidence.
- Do not repeat already-passed tests unless code changes invalidate their results.
- Do not require Supabase Pro for this handover; skip Pro-only leaked-password protection and use free alternatives.

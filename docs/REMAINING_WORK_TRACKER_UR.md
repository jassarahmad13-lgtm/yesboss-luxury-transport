# YESBOSS Remaining Work Tracker

This tracker records only work that is not yet fully accepted. Completed items are listed separately as verified baseline and must not be repeated unless a regression is found.

## Verified completed baseline — do not repeat
- [x] Push notification sender deployed and configured; physical test notification with sound/vibration was received on the Vivo phone.
- [x] Push-routing hardening PR #7 merged into main; main validation passed.
- [x] Signed Android release-candidate APK built and signature-verified.
- [x] Office login/dashboard emulator smoke test passed on the release-candidate workflow.
- [x] Earlier physical Vivo tests passed for Office and Driver login/dashboard.
- [x] Driver device approval flow and one-device restriction were exercised.
- [x] Supabase RLS enabled on the existing public tables.
- [x] PR #6 bulk-dispatch work merged into its feature branch (not main).

## Remaining work — execute in this order

### Stage 1 — Safe release integration (IN PROGRESS)
- [x] Review PR #2 and PR #4 change inventories and inspect representative application, workflow, and migration files.
- [x] Create clean integration branch `integration/company-pilot-20261222` from current `main`; no production code or data changed.
- [x] Confirmed the booking photo upload/gallery UI and `booking_photos` storage calls already exist in current main; PR #2 is not needed wholesale for the photo UI. PR #4 contains a later upload-cleanup improvement that can be considered as a selective patch.
- [ ] Review any remaining PR #2 changes not already present in main.
- [x] Inventory confirms `main` already has its own built-in Finance and Vehicle Management sections in `public/app.js`; the feature branch's `finance.js`/`fleet.js` are not standalone drop-ins and need compatibility review before any inclusion.
- [x] Confirmed `main` currently has no `public/customer.js`, `public/finance.js`, `public/finance-reports.js`, `public/fleet.js`, `public/operations.js`, or `public/audit.js`; these exist only on PR #4's feature branch.
- [x] Read-only production Supabase migration inventory confirms customer self-service requests, CRM, WhatsApp inbox, bulk import/deduplication, finance, fleet, customer conversion/review/tracking and audit migrations are already recorded in production under normalized, unique migration versions.
- [x] Read-only production schema check confirms the customer request/CRM/WhatsApp tables and bulk-import/customer RPCs exist. Do not reapply PR #4 SQL migrations to production.
- [x] Confirmed production Edge Function `yesboss-whatsapp-webhook` is ACTIVE at version 4 with `verify_jwt=false`; inspected deployed handler: GET verification token, POST HMAC-SHA256 signature validation, message extraction and idempotent inbox insert.
- [x] Ported the active WhatsApp webhook source and its signature/payload regression test into `integration/company-pilot-20261222` (GitHub commits `294e2e6` and `c11f16c`). This is source preservation only; no function redeploy or production mutation.
- [x] Main-branch customer-role gap fixed on integration branch: `loadUserProfile` now routes customer profiles to `showCustomerDashboard`; root/public app and HTML entrypoints are mirrored, and `customer.js` is loaded after `app.js`.
- [x] Added customer portal integration regression test and wired it into validation; GitHub Actions run `50900151829` passed syntax, mirrored-file, app guards, PWA checks and customer integration guard.
- [x] Integrated PR #4 Operations Command Center and admin-only Audit Trail as isolated modules on `integration/company-pilot-20261222`; both root/public entrypoints load them after shared app/customer scripts.
- [x] Read-only production check confirmed all tables used by Operations/Audit (`bookings`, `profiles`, `vehicles`, `maintenance_records`, `company_audit_log`) exist; audit log RLS SELECT policy is restricted to active admins. Finance-related tables also have RLS enabled.
- [x] Added syntax and integration guards for Customer, Operations and Audit modules; full validation for the latest combined commit is running.
- [x] Integrated the PR #4 bulk booking import UI and parser into the current dashboard without replacing the main app. It supports pasted WhatsApp blocks, TXT/CSV/XLS/XLSX upload, editable preview, duplicate checks, office-role guard, batches up to 100, and validated RPC result counts.
- [x] Mirrored `app.js` and `public/app.js`; added bulk-import batching regression test to `web:check` and GitHub validation workflow.
- [ ] Validate latest bulk-import CI and review finance, fleet and WhatsApp inbox modules for safe selective integration.
- [ ] Resolve branch divergence by selectively porting compatible changes onto the clean integration branch. Never force-merge either divergent PR.
- [ ] Preserve existing login, dashboards, push routing, RLS and live production data.
- [ ] Run repository checks and Android build checks on the integration branch.
- [ ] Open a reviewable PR to main only after checks pass; do not merge if conflicts or failing checks remain.

### Stage 2 — Booking and dispatch acceptance
- [ ] Verify WhatsApp/Excel bulk booking intake, validation, duplicate handling and fair driver allocation.
- [ ] Verify booking lifecycle and audit history without inserting synthetic production bookings.
- [ ] Verify driver assignment and office visibility with authorized test accounts.

### Stage 3 — Notifications end-to-end
- [ ] Verify the actual database booking-trigger → pg_net → Edge Function → FCM path using a legitimate, approved booking event.
- [ ] Check delivery logs and recipient routing for Driver and Office/Admin.
- [ ] Do not create fake bookings or trigger messages to real users without explicit approval.

### Stage 4 — Roles and access
- [ ] Verify Admin, Office/Manager, Driver and Customer login/dashboard access.
- [ ] Verify row-level data boundaries and role restrictions for each role.
- [ ] Review remaining Supabase Security Advisor warnings; skip Pro-only leaked-password protection and use available free safeguards.

### Stage 5 — Operations and finance
- [ ] Verify vehicle/fleet records and document fields.
- [ ] Verify expenses, finance reports, booking summaries and CSV exports.
- [ ] Verify booking photos/evidence upload and ownership restrictions.
- [ ] Verify maps/location and operational flows that are supported by the current plan.

### Stage 6 — Company pilot
- [ ] Run a controlled pilot with approved company users and real operational bookings.
- [ ] Collect and fix blocking issues; rerun regression checks.
- [ ] Confirm app stability and notification behavior on the available Vivo device.

### Stage 7 — Final Android company release
- [ ] Build a fresh signed APK from the accepted main commit.
- [ ] Verify APK signature, version, installation and login on device.
- [ ] Deliver the final company APK and release notes.

### Stage 8 — Store publication (LAST; approval required)
- [ ] Prepare Play Store assets, privacy disclosures and release configuration.
- [ ] Publish only after the user explicitly approves. No public release before approval.

## Stage 1 review findings (2026-12-22)
- [x] Current main contains the push-routing hardening baseline; PR #4's feature branch includes substantially newer app modules and test scripts not present in main.
- [x] PR #2 is a divergent older feature branch; PR #4 includes extensive customer, finance, fleet, operations, WhatsApp and dispatch code. Neither branch is safe to merge wholesale.
- [x] **Migration filename collisions:** PR #4 contains three duplicate timestamp groups (`20261214120000`, `20261215200000`, `20261215210000`). The production migration ledger already records the corresponding schema features under unique normalized versions; the branch files are not to be replayed on production. Reconcile repository migration history separately before merging.
- [ ] **Source consistency blocker:** in PR #4's feature branch, root `app.js` and served `public/app.js` are different files (171,699 vs 345,728 characters, different blob SHAs). Determine intended source-of-truth and reconcile; do not overwrite one with the other without review.
- [x] Confirmed PR #4's `public/index.html` loads the new customer/finance/fleet/operations/audit modules and a local `/vendor/supabase.js`; current `main` uses a CDN Supabase SDK and does not contain that vendor file. This is a build/runtime compatibility point, not safe to copy as-is.
- [ ] Check PR #4's release workflow and dependency-audit steps against the current Actions setup; verify all assets/scripts referenced by `public/index.html` are generated or present in the build.
- [ ] Resolve PR #2 / PR #4 branch divergence through selective, tested changes; no wholesale or force merge.
- [x] Confirmed current main's photo UI is already present; the remaining possible photo delta is PR #4's cleanup-on-record-failure behavior.
- [ ] Reconcile PR #4's added bulk import/customer/finance/fleet/operations modules with main's newer splash/login/dashboard code. The feature branch's app startup differs from main, so replacing the served app wholesale would risk regression.

## Guardrails
- Work one stage at a time; mark a stage complete only after evidence/checks pass.
- Do not redo verified completed items unless a regression is detected.
- Do not force-push, force-merge, overwrite secrets, alter production bookings, or publish publicly without explicit authorization.
- Supabase Pro-only features are out of scope unless the user later chooses to upgrade.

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
- [ ] Review PR #2 (booking photo/evidence and supporting migrations) file-by-file against current main.
- [ ] Review PR #4 (bulk booking/dispatch and supporting modules) file-by-file against current main.
- [ ] Resolve branch divergence by selectively porting compatible changes onto a clean integration branch based on main. Never force-merge either divergent PR.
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

## Guardrails
- Work one stage at a time; mark a stage complete only after evidence/checks pass.
- Do not redo verified completed items unless a regression is detected.
- Do not force-push, force-merge, overwrite secrets, alter production bookings, or publish publicly without explicit authorization.
- Supabase Pro-only features are out of scope unless the user later chooses to upgrade.

## Stage 1 review findings (2026-12-22)
- [x] Confirmed current main already contains the push-routing hardening baseline; the advanced bulk branch has substantially newer application modules and test scripts that are not present in main.
- [x] Confirmed PR #2 is a divergent older feature branch and PR #4 carries a large set of additional application modules, workflows and Supabase migrations; neither is safe to merge wholesale.
- [ ] **Migration blocker:** PR #4 contains two migration files with the identical version prefix `20261214120000`: `20261214120000_prevent_duplicate_whatsapp_imports.sql` and `20261214120000_yesboss_whatsapp_inbox.sql`. Assign a unique, correctly ordered version to one only after checking deployed migration history; do not apply either blindly.
- [ ] Review PR #4's long Android release workflow and dependency-audit steps against the current repository Actions configuration.
- [ ] Verify `app.js` and `public/app.js` are byte-for-byte mirrored in the selected integration snapshot, and confirm all module scripts and local SDK assets referenced by `public/index.html` exist.
- [ ] Reconcile PR #2's photo-evidence changes with PR #4's expanded customer/finance/fleet/operations modules without replacing main's current login, dashboard resilience or push code.
- [ ] Check whether the older PR #2 Android and Cloudflare workflows are superseded by the PR #4 workflows before bringing any workflow into main.

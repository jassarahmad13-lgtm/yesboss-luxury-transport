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

### Stage 1 — Safe release integration (COMPLETE — validated integration PR, not deployed)
- [x] Review PR #2 and PR #4 change inventories and inspect representative application, workflow, and migration files.
- [x] Create clean integration branch `integration/company-pilot-20261222` from current `main`; no production code or data changed.
- [x] Confirmed the booking photo upload/gallery UI and `booking_photos` storage calls already exist in current main; PR #2 is not needed wholesale for the photo UI. PR #4 contains a later upload-cleanup improvement that can be considered as a selective patch.
- [x] Reviewed all remaining PR #2 changed paths against main and the live setup. Existing Android/release/deploy/validation workflows, app shell, PWA manifest, icons, service worker, diagnostic SQL and feature migrations are already represented on main or in the production migration ledger. The PR's legacy `worker.js` and `public/push-bridge.js` are not referenced by the current main app/deploy path and were not copied; `google-services.json` was not copied into source because Android Firebase config is already handled in the signed build workflow via the feature-branch config checkout. The PR release checklist's migration instructions are stale for this already-migrated production project and were not used.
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
- [x] Reviewed finance, fleet and WhatsApp integration against the current main dashboard. Kept main's working Finance/Expense and Vehicle Management UI; did not load incompatible PR #4 finance/fleet replacements because their required DOM IDs, tables and SDK assets are absent from main. Bulk import reads/updates the existing WhatsApp inbox queue; the deployed webhook source is preserved. A separate inbox UI was not added because no compatible UI was available without replacing the current dashboard.
- [x] Resolved branch divergence by selectively porting compatible customer portal, operations/audit, bulk import and photo cleanup changes onto the clean integration branch. PR #2 and PR #4 remain unmerged; no force merge/push.
- [x] Preserved current login, dashboards, push routing, RLS and production data. Customer role now routes to its own portal; office-only operations and admin-only audit UI retain role guards.
- [x] Ran the integration validation workflow on the final head; JavaScript syntax, mirrored source, customer/operations/audit and bulk import regression checks passed.
- [x] Android debug APK built and uploaded successfully on the integration head: workflow [50901983554](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/50901983554), commit `e1a72ae61f720fe8b0a3e3da2c7c66e03507f307`; artifact `YESBOSS-Android-Debug-APK` (3,759,917 bytes, expires 2027-01-04). This is a debug packaging artifact, not the signed company release APK.
- [x] Opened PR #9 against main and made it ready for review after validation. It is mergeable and unmerged. Stage 1 is complete as a tested integration branch/PR; production merge/deployment remains gated by explicit approval.

### Stage 2 — Booking and dispatch acceptance (IN PROGRESS — live data prerequisite missing)
- [x] Read-only verified production `yesboss_bulk_create_bookings(jsonb, boolean)`: authenticated office-role guard, array limit 1–100, transaction advisory lock, source-reference and guest/date/time/route duplicate checks, required-field and vehicle-class validation.
- [x] Read-only verified auto-assignment eligibility: active driver, active vehicle with registration/insurance valid on pickup date, matching vehicle class, scheduled/confirmed shift covering pickup time, no approved leave or absent/off/leave attendance, and no driver/vehicle booking conflict within one hour. Candidate ordering balances same-day booking counts first, then a ±7-day workload count, then driver name.
- [x] Found and fixed a real intake mismatch: UI/parser allowed 1–50 passengers while production `bookings.passenger_count` constraint is 1–20. Bulk import now rejects values above 20 in both WhatsApp parsing and editable preview; regression checks added.
- [x] Prepared an opt-in SQL patch at `supabase/patches/align-bulk-passenger-limit.sql` that reads the exact deployed function definition and changes only the server-side upper bound from 50 to 20; it aborts if the expected live guard differs. It is guarded by a regression test and is NOT applied to production pending explicit approval.
- [x] Read-only verified production shift overlap protection: `driver_shifts_prevent_overlap` trigger calls `enforce_driver_shift_no_overlap()`, which serializes writes per driver with an advisory lock and rejects intersecting scheduled/confirmed shifts.
- [x] Added Admin-only Driver Shift Management to both mirrored app entrypoints: create, edit, Dubai-local datetime conversion/display, date filtering, scheduled/confirmed/completed/cancelled lifecycle, optimistic status updates, and database-trigger-backed overlap protection.
- [x] Added dedicated shift UI/timezone regression test and passenger RPC patch guard to CI. Latest validation run [50964605028](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/50964605028) passed all checks, including root/public mirror verification.
- [x] Fresh Stage 2 debug APK build completed successfully: [50964604976](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/50964604976); artifact `YESBOSS-Android-Debug-APK` uploaded (3,762,328 bytes; SHA-256 `cf04c9c9fb3ebc05380dce0134be06c9f1b726b13500f8cc668a96664499e9e4`; expires 2027-01-05). This is a debug test build, not the signed company release.
- [ ] The older `scripts/test-driver-shift-management.mjs` still contains checks for separate attendance/leave/profile features not implemented in this app branch; it is not used as CI acceptance evidence. The new dedicated shift contract test is the valid test for the added shift panel.
- [x] Read-only verified driver lifecycle RPC `yesboss_driver_update(uuid,text)`: it locks the assigned booking row, checks the authenticated active driver owns that booking, enforces assigned→accepted/rejected→arrived→guest_received→completed transitions, and writes `booking_events`. Booking activity is shown chronologically; office cancellation is limited to Admin/Manager and excludes completed/cancelled rows.
- [x] Added booking lifecycle/dispatch UI contract tests and wired them into CI. Validation run [50903848198](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/50903848198) passed on commit `f23021747b80995b2b9f64aefada500753e5105c`.
- [x] Built a fresh Android debug APK from the Stage 2 integration code; workflow [50903854423](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/50903854423) succeeded and uploaded `YESBOSS-Android-Debug-APK` (3,759,896 bytes). This is a debug test artifact, not the final signed company APK.
- [ ] Complete live fair-allocation and driver/office visibility acceptance with authorized company test accounts. Latest read-only production counts (22 Dec 2026): 1 active driver, 0 active vehicles, 0 upcoming scheduled/confirmed shifts, and 0 eligible driver/vehicle pairs. The auto-assign RPC therefore has no eligible pool. The user elected to add their own driver profile, vehicle and shift later through the Admin app; no personal/vehicle records will be fabricated now. No bookings or production data were created or changed.
- [ ] Verify booking lifecycle end-to-end using a company-authorized real booking after company data is entered; no synthetic production booking and no push-triggering write without explicit approval.

### Stage 3 — Notifications end-to-end
- [ ] Verify the actual database booking-trigger → pg_net → Edge Function → FCM path using a legitimate, approved booking event.
- [ ] Check delivery logs and recipient routing for Driver and Office/Admin.
- [ ] Do not create fake bookings or trigger messages to real users without explicit approval.

### Stage 4 — Roles and access
- [ ] Verify Admin, Office/Manager, Driver and Customer login/dashboard access.
- [ ] Verify row-level data boundaries and role restrictions for each role.
- [ ] Review remaining Supabase Security Advisor warnings; skip Pro-only leaked-password protection and use available free safeguards.

### Stage 5 — Operations and finance
- [x] Added vehicle form fields and load/edit/save support for ownership type, owner/lessor, registration expiry, insurance expiry/provider, fuel-card reference and Salik-tag reference; these columns were confirmed in the live schema.
- [x] Fleet cards now display ownership and expiry details and flag expired registration/insurance using the Dubai business date.
- [x] Fleet cards also display owner/lessor, insurer, fuel-card and Salik references; the full vehicle-compliance UI regression passed in [validation run 50969685856](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/50969685856).
- [x] Vehicle deletion safety checks unfinished bookings by stored driver UUID, including inactive drivers; query errors block deletion.
- [x] Expense entry now validates AED numeric(12,2) limits, two-decimal precision, required fields and real ISO dates; new records default to the Dubai business date.
- [x] Finance list and delete network failures now show user-facing errors; CSV export refuses stale date-range results and exports readable vehicle/driver labels.
- [x] Booking photo evidence path checked: private `booking-photos` bucket, 5 MB JPG/PNG/WEBP limits, signed URLs, and booking ownership/office RLS policies.
- [ ] Confirm whether the `vehicle-photos` bucket being public is intentional before company rollout; upload/delete policies are office-only, but public bucket reads are not private.
- [ ] Verify live finance reports, booking summaries, actual vehicle/driver records and photo upload with approved company accounts.
- [x] Added Google Maps and Waze destination links for pickup and drop-off in driver booking cards and office Booking Details; navigation regression passed in [run 50969926013](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/50969926013).
- [ ] Live GPS sharing/ETA tracking and Yango navigation are not yet implemented or accepted; verify remaining operational flows.
- [ ] Full Stage 5 acceptance remains open; no production data, bucket settings or schema were changed.

### Stage 6 — Company pilot (AFTER a usable app build is delivered; NOT a development gate)
- [ ] Deliver the usable company app candidate first; do not wait for a real company booking, vehicle, shift or pilot account to finish independent app development and packaging.
- [ ] Run a controlled pilot with approved company users and real operational bookings after delivery.
- [ ] Collect and fix blocking issues reported by company users; rerun the relevant developer regression checks with each fix.
- [ ] Confirm app stability and notification behavior on the available Vivo device during the pilot.
- [x] Clarified the workflow per user direction: developer validation (automated code/build checks) happens while the app is being built; company operational testing happens after a usable app build is delivered. A missing live company booking must not block independent app development.

### Stage 7 — Final Android company release
- [x] Corrected the manual signed-release workflow to check out `integration/company-pilot-20261222` instead of the older `feature/bulk-booking-dispatch` branch.
- [ ] Verify signing secrets are present and build a fresh signed APK from the accepted source.
- [ ] Verify APK signature, version, installation and login on device.
- [ ] Deliver the final company APK and release notes.

### Stage 8 — Store publication (LAST; approval required)
- [ ] Prepare Play Store assets, privacy disclosures and release configuration.
- [ ] Publish only after the user explicitly approves. No public release before approval.

## Stage 1 review findings (2026-12-22)
- [x] Current main contains the push-routing hardening baseline; PR #4's feature branch includes substantially newer app modules and test scripts not present in main.
- [x] PR #2 is a divergent older feature branch; PR #4 includes extensive customer, finance, fleet, operations, WhatsApp and dispatch code. Neither branch is safe to merge wholesale.
- [x] **Migration filename collisions:** PR #4 contains three duplicate timestamp groups (`20261214120000`, `20261215200000`, `20261215210000`). The production migration ledger already records the corresponding schema features under unique normalized versions; the branch files are not to be replayed on production. Reconcile repository migration history separately before merging.
- [x] **Source consistency:** PR #4's root and served app files were divergent. The integration branch now keeps the app entrypoints mirrored and CI verifies the matching source.
- [x] Confirmed PR #4's `public/index.html` loads the new customer/finance/fleet/operations/audit modules and a local `/vendor/supabase.js`; current `main` uses a CDN Supabase SDK and does not contain that vendor file. This is a build/runtime compatibility point, not safe to copy as-is.
- [x] Checked the integration entrypoint references: customer, operations and audit modules are present and loaded after `app.js`; the incompatible local Supabase SDK and finance/fleet replacement scripts were not copied.
- [x] Resolved PR #2 / PR #4 branch divergence through selective, tested changes; neither divergent PR was wholesale-merged.
- [x] Confirmed current main's photo UI is already present; the remaining possible photo delta is PR #4's cleanup-on-record-failure behavior.
- [x] Reconciled compatible PR #4 modules with main's newer splash/login/dashboard code: customer portal, operations/audit, bulk import and photo-upload cleanup are selectively integrated. Advanced finance/fleet replacements remain deferred to Stage 5 because their DOM/data dependencies are not compatible with the current main dashboard; current main finance/fleet screens remain intact.

## Guardrails
- Work one stage at a time; mark a stage complete only after evidence/checks pass.
- Do not redo verified completed items unless a regression is detected.
- Do not force-push, force-merge, overwrite secrets, alter production bookings, or publish publicly without explicit authorization.
- Supabase Pro-only features are out of scope unless the user later chooses to upgrade.


## Stage 2 company-data decision (2026-12-22)
- [x] User confirmed the app should be completed without creating their personal driver/vehicle/shift records now; these will be entered by the user/company Admin after the app is ready.
- [x] Confirmed the updated integration branch debug APK build and artifact upload succeeded (run 50964604976). This proves packaging only; it is not the signed release APK or device/company acceptance.
- [ ] Continue implementation and verification that does not require production driver/vehicle/shift records. Keep live dispatch acceptance as a clearly identified pilot prerequisite, not a blocker to completing remaining app code and packaging.


## Operations timezone hardening (2026-12-22)
- [x] Operations Command Center booking pickup timestamps now parse explicitly as Dubai UTC+04:00, independent of the phone's configured timezone.
- [x] Fleet registration/insurance expiry boundaries and operational time displays now explicitly use `Asia/Dubai`.
- [x] Added strict validation for malformed dates/times, including impossible calendar dates and out-of-range clock values; mirrored root `operations.js` and `public/operations.js` are byte-identical.
- [x] The first CI run [50965628273](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/50965628273) correctly caught a regex-escaping defect in the new test path; the regex was corrected. The corrected head passed full CI [50965723060](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/50965723060), including `npm run test:ops-timezone`; the Node helper assertions also passed locally.

- [ ] Android debug APK rebuild for the corrected operations timezone code is running: [50965716756](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/50965716756). Do not claim a new APK artifact until upload is confirmed.


## Notification pipeline regression coverage (2026-12-22)
- [x] Added `scripts/test-push-routing-contract.mjs` to verify push sender POST/secret authentication, server-only service-role use, recipient scoping, office-role routing, invalid FCM token deactivation, Android high-priority/default-sound channel, and booking-trigger Vault/HTTP routing guards.
- [x] Added the existing WhatsApp webhook HMAC and message-extraction test to the standard `web:check` and GitHub validation workflow.
- [x] Added push-routing regression test to `web:check` and GitHub validation workflow.
- [x] Latest validation for integration head `5ee13c3eb8e92d72c1cfaade653316170960e789` passed: [run 50966054334](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/50966054334). The prior queued run on an intermediate commit is not acceptance evidence.
- [x] Latest available Android debug artifact from the same application-code revision family completed: [run 50965716756](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/50965716756), 3,762,500 bytes, SHA-256 `a484e834b0f2600df1d6a8048b005b8943edf24f6e53bb38da8f58cc281a0332`. Later commits in this set changed tests/workflow only, not app runtime code. This remains a debug artifact, not signed company release.
- [ ] End-to-end push acceptance still requires a legitimate company booking and authorized live driver account; no production booking was created or changed during this work.


## Role and audit authorization regression coverage (2026-12-22)
- [x] Added `scripts/test-role-security-contract.mjs` to assert Admin-only Manager promotion, active-driver-only target, no self-role changes, Manager-only role grants, revocation of public/anon execute, direct profile-role update policy removal, and fail-closed booking audit actor checks.
- [x] Added role authorization test to standard `web:check` and GitHub validation workflow.
- [x] Latest full validation [50966205044](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/50966205044) passed on commit `eb76cff4b1c30d6ad421599f5037fd7682700814`, including `YESBOSS profile-role authorization and audit fail-closed contract checks passed`.
- [ ] Android debug APK rebuild for the same commit is queued: [50966188267](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/50966188267). No new artifact claimed yet.

- [x] Debug APK build [50966188267](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/50966188267) completed successfully; artifact `YESBOSS-Android-Debug-APK`, 3,762,503 bytes, SHA-256 `61d6768642e1845bf5ec19f6a221747fc02c24c8bab80b5108162a8dfa9c6a57`, expires 2027-01-05. It is a debug artifact, not a signed company release.



## Finance expense input hardening (2026-12-22)
- [x] Expense form now rejects non-positive, over-precision (>2 decimal), and values outside the database `numeric(12,2)` range.
- [x] Expense category, payment method and description are required before save.
- [x] Expense date is validated as a real calendar date in strict `YYYY-MM-DD` form.
- [x] New expense form date defaults to the Dubai business date (`Asia/Dubai`), not the device timezone.
- [x] Unexpected save exceptions are shown to office staff and the save button is restored in `finally`.
- [x] Added finance expense validation regression test to `web:check` and CI.
- [x] Latest full validation passed: [run 50968354376](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/50968354376).
- [ ] Fresh Android debug APK build from the same app-code revision is running: [run 50968348822](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/50968348822). Do not claim an artifact until upload is confirmed.


## Latest navigation-enabled Android debug build (2026-12-22)
- [x] Android build, web validation, Capacitor sync, Gradle debug APK build and artifact upload all passed: [run 50969915320](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/50969915320).
- [x] Artifact: `YESBOSS-Android-Debug-APK`, 3,764,551 bytes, SHA-256 `3afa0ba0d2f4bc571fb6b1239c3f9cf7b0d8819f88faeda49e7bf99e4df10298`, expires 2027-01-05.
- [ ] This is a debug APK, not the signed company release; physical install/role/booking acceptance and signed-release workflow remain.

## Vehicle removal safety hardening (2026-12-22)
- [x] Found and fixed a code-level edge case: vehicle deletion previously checked unfinished bookings only when its assigned driver appeared in the active-driver dropdown. If the assigned driver was inactive, the check could be skipped.
- [x] Vehicle deletion now checks unfinished bookings directly by the stored `vehicle.driver_id` UUID, regardless of driver active status; if the booking query fails, deletion is blocked.
- [x] Root `app.js` and served `public/app.js` mirrored after fix.
- [x] Added `scripts/test-vehicle-removal-safety.mjs` and included it in `web:check` and GitHub CI.
- [x] Latest full validation passed: [run 50966723713](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/50966723713). Log confirms: `YESBOSS vehicle deletion booking-safety checks passed.`
- [ ] Rebuild Android debug APK from the updated app-code revision; the last successful APK predates this vehicle-removal fix. Debug APK is still not the signed company release.


## Business report CSV freshness guard (2026-12-22)
- [x] Fixed stale export behavior: starting a new booking-report query now invalidates the previous report data and its loaded date range.
- [x] The report records its exact date range only after the bookings query succeeds.
- [x] CSV export now refuses to export if the currently selected dates differ from the successfully loaded report range and tells office staff to regenerate the report.
- [x] Added `scripts/test-business-report-export.mjs`, wired it into `web:check` and the GitHub validation workflow.
- [x] Full GitHub validation passed on tracker-integrated source commit `e134d69633b6e75d7085df39bc76b1a06422243f`: [run 50970957229](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/50970957229).
- [ ] Fresh Android debug APK build from the report-fix source commit `5cc58a1f7f889a80be2973da965f48ac89501071` is still running: [run 50970894392](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/50970894392). Do not claim an APK artifact until upload is confirmed.


## Business report driver labels and latest CI (2026-12-22)
- [x] Booking report CSV now exports a readable `Driver` column using the loaded profile full name/driver label, instead of exposing raw assigned-driver UUIDs; it falls back to Assigned/Unassigned where appropriate.
- [x] Added regression assertions for label-map reset/population, readable CSV header and values, and no raw driver UUID in exported rows.
- [x] Latest full validation passed on integration commit `8f07cd3c1ca384b9408037ce964af001514acdf2`: [run 50972655559](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/50972655559).
- [x] Android debug build completed successfully on app commit `13128010c985df91a9e607a29a03c59454bafcef`: [run 50972642073](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/50972642073). Artifact `YESBOSS-Android-Debug-APK`, 3,764,673 bytes, SHA-256 `5ca9f603f1d367c20e4ae1b897f10a6b1c6fc3caedadf3aff6183ac3e11fc44f`, expires 2027-01-05. Debug only; not a signed company release.
- [ ] The intermediate validation run `50972642091` failed because it ran before the root/served app mirror commit landed; the subsequent full validation on the latest integration head passed. No open CI failure remains for the latest tested head.

- [x] After the root/served source mirror was synchronized, latest-head validation passed: [run 50972649437](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/50972649437).
- [x] Fresh Android debug APK built from synchronized source commit `4d123388aaa6f13946018105fa32981524c79a29`: [run 50972649443](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/50972649443). Artifact `YESBOSS-Android-Debug-APK`, 3,764,678 bytes, SHA-256 `8921b344167670c1801c9b0979e72f7fb601de5639d5cdbd6ee4930c1b0eba1a`, expires 2027-01-05. Still a debug APK, not signed company release.


## Signed Android release workflow static hardening (2026-12-22)
- [x] Static review found a Gradle generation defect: the Python workflow step wrote literal backslash-n characters around the release signing block instead of real newline characters. Corrected the workflow to emit valid Gradle formatting.
- [x] Added `scripts/test-android-release-workflow.mjs` to guard manual-only triggering, accepted source branch, protected keystore secrets, permanent alias, real newline generation, APK/AAB build, signature verification, artifact upload, and no secret logging.
- [x] Wired the signed-release workflow guard into `web:check` and GitHub validation.
- [x] The newline assertion was corrected after an earlier test-only failure; full GitHub validation passed on commit `0a32c649157c318b4586553cb28c05ce2d96bbd7`: [run 50978731599](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/50978731599). All 17 validation steps completed successfully, including the signed Android release workflow guard.
- [x] Added `npm run test:android-release` to `web:check` as well as the GitHub validation workflow, commit `77a24b918f427079577862200bb04c3342ce9fcc`; validation for this additional wiring is pending.
- [ ] Signed release still requires confirming the repository secrets are present and an explicitly approved manual workflow run; no signing workflow was triggered and no private key was generated or exposed.

## Supabase Security Advisor review (read-only, 2026-12-22)
- [x] Read-only Security Advisor returned 13 warnings for authenticated execution of SECURITY DEFINER RPCs. Inspected the deployed definitions and ACLs: all 13 grant EXECUTE only to `authenticated` (and owner `postgres`), not `anon`/PUBLIC; each mutating RPC contains an authenticated identity and/or Admin/Staff/Driver/Customer authorization check. These are app RPC endpoints and should not be blindly revoked or converted to SECURITY INVOKER because they intentionally perform guarded operations across RLS boundaries.
- [x] Reviewed leaked-password protection warning. It is an Auth dashboard security setting, not a code patch; left unchanged and retained as a company/security-owner setting for later review.
- [x] No Supabase schema, grants, auth settings, production records, or deployed functions were modified during this audit.


## Release workflow guard wiring follow-up (2026-12-22)
- [x] Added the signed Android release workflow contract test to `web:check` in commit `77a24b918f427079577862200bb04c3342ce9fcc`.
- [x] Full GitHub validation passed on that commit: [run 50978902145](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/50978902145); all 17 validation steps succeeded, including the signed-release guard.
- [ ] Android debug APK rebuild from the same commit is still running: [run 50978902310](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/50978902310). The Gradle build step is active; no artifact is claimed until upload completes.


## Debug APK rebuild completion (2026-12-22)
- [x] The previously running Android debug build [run 50978902310](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/50978902310) has now completed successfully; all 10 build steps passed, including Gradle APK build and artifact upload.
- [x] Artifact `YESBOSS-Android-Debug-APK`, 3,764,675 bytes, SHA-256 `ea653699a4b12ceccb77ba743e2feb9eea275fbbce3264de8d92717fcb22dd43`, expires 2027-01-05.
- [x] This confirms a fresh installable debug build from app commit `77a24b918f427079577862200bb04c3342ce9fcc`; it is not a signed company release and does not replace physical install/acceptance testing.
- [ ] Signed company APK/AAB remains blocked on protected signing secrets and an authorized manual release workflow run; no secret was accessed or changed.


## Office login and dashboard startup resilience (2026-12-22)
- [x] Investigated the Office login path in the accepted integration source. Found that login awaited the entire dashboard initialization and that the dashboard used one `Promise.all` for all section loaders; a single rejected loader could abort the overall startup path.
- [x] Wrapped sign-in/post-login initialization in visible error handling with a retry fallback rather than leaving an unhandled rejected login promise.
- [x] Changed Office dashboard section startup to isolated `Promise.allSettled` tasks so one failing report/finance/schedule/driver/vehicle/admin panel does not prevent the rest of the dashboard from opening; failed sections are surfaced in the dashboard message.
- [x] Mirrored `app.js` and `public/app.js` exactly (verified byte-identical).
- [x] Added `scripts/test-login-dashboard-resilience.mjs` and wired it into `web:check` plus GitHub validation.
- [ ] CI result for commit `32a14cd3c503754c7410927c46fa9e0f5cdbded8` has not yet appeared in the connector; do not call this regression verified until the workflow passes.
- [ ] Physical Office login verification on the Vivo remains a separate acceptance check; this code-level resilience patch is not a claim that the earlier native app exit is fully diagnosed.


## Office cold-start/login resilience follow-up (2026-12-22)
- [x] Guarded the app's cold-start session restoration (getSession and authenticated profile/dashboard initialization) so rejected startup promises return to a visible login/retry screen instead of becoming an unhandled failure.
- [x] Kept app.js and public/app.js identical after the change.
- [x] Extended scripts/test-login-dashboard-resilience.mjs to assert cold-start error handling as well as login and partial dashboard module recovery.
- [x] Latest integration validation workflow [50980262205](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/50980262205) passed on commit 745b14cda1f3f79ed177794f5b1cd6fa38c97175.
- [ ] Fresh Android debug APK for this cold-start fix is building in workflow [50980262220](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/50980262220); do not mark packaging complete until artifact upload succeeds.
- [ ] Physical Vivo login/cold-start test remains required to establish whether the earlier native app exit is resolved; static/CI checks do not prove device acceptance.


## Latest cold-start fix Android build artifact (2026-12-22)
- [x] Android debug build [50980262220](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/50980262220) completed successfully on integration commit `745b14cda1f3f79ed177794f5b1cd6fa38c97175`; all 10 build steps passed, including Gradle APK build and artifact upload.
- [x] Artifact `YESBOSS-Android-Debug-APK`: 3,765,374 bytes; SHA-256 `53e6b563b7a479c53e13f20e25425cf88c4e37eed9930a94164eb701c65f29a3`; expires 2027-01-05.
- [ ] Physical Vivo login/cold-start test remains required; this debug artifact is not the signed company release.
- [ ] Next independent work: review remaining Stage 5 finance/fleet/booking-photo and WhatsApp inbox gaps; add only compatible, test-backed code changes, then rerun validation and Android packaging. Keep company-only live acceptance and signed-release secret access gated.


## PR #4 finance/fleet integration compatibility audit (2026-12-22)
- [x] Re-read the advanced finance, finance-reports and fleet modules from `feature/bulk-booking-dispatch` against the current integration app before deciding whether to port them.
- [x] Static DOM contract comparison found 129 distinct element IDs referenced by those advanced modules and zero direct matches among the current `app.js` dashboard's 141 generated/static IDs. This confirms the modules are not safe drop-in replacements for the current dashboard; copying their script tags alone would leave their forms, tables and action targets unresolved.
- [x] Decision: retain the currently working Finance/Expense and Vehicle Management panels. Do not import the advanced modules wholesale or replay their migrations. Any future finance/fleet enhancement must first add a compatible dashboard section/DOM contract and tests against the live app structure.
- [ ] Remaining Stage 5 priorities stay scoped to compatible incremental improvements and evidence-based packaging; company-only live finance/fleet acceptance remains separate.

## Runtime and audit privacy follow-up (2026-12-22)
- [x] Latest integration runtime entrypoint validation passed on commit `8005d065225feb69b05b4d00ac3c56adadb9dcef`: [run 50981190355](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/50981190355). It checked root/public app, operations and audit mirrors, deferred script order, versioned cache-busting, and service-worker bypass for non-GET, cross-origin and Supabase API/Auth/Storage requests.
- [x] Code review found a privacy edge case in the Audit Trail: when before/after JSON was returned as a serialized string, the UI displayed it without applying sensitive-field redaction. Updated `audit.js` and `public/audit.js` to parse structured JSON strings and redact password/secret/token/device-ID, phone and email fields before rendering.
- [x] Added `scripts/test-audit-privacy-redaction.mjs` and wired it into `package.json` and the GitHub validation workflow.
- [ ] The new audit privacy test must pass in the next validation run before this patch is treated as CI-accepted. Previous run [51047890795](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/51047890795) passed before the dedicated test step was added; its logs do not show the new audit privacy test, so it is not acceptance evidence for this patch.
- [ ] The latest Android debug APK [50980262220](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/50980262220) predates this audit-only privacy fix. Rebuild from the validated latest integration source after CI passes. This remains debug packaging, not signed release.
- [x] Latest integration validation passed on commit `83b4426f06075663007e3194f97e00ffdfdcf6fd`: [run 51048033293](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/51048033293). All 19 validation steps succeeded, including the dedicated Audit Trail serialized-JSON privacy redaction test.

- [x] GitHub validation on the latest integration head passed all 19 steps, including the new audit privacy redaction check: [run 51048033293](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/51048033293). The corresponding push validation [51048017230](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/51048017230) also completed successfully.
- [x] Fresh Android debug APK built from the audit-redaction source commit `3a81539e0d7a76ff4eb6d5e8562b5ce9eb8f9000`: [run 51047882227](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/51047882227). Artifact `YESBOSS-Android-Debug-APK`, 3,765,434 bytes; SHA-256 `59b4986007c780ccf12776adbf832812f9b8ac725e55ffaa83d3f3e26857f503`; expires 2027-01-05. This is a debug APK, not a signed company release.

## Finance / Operations CSV export hardening (2026-12-22)
- [x] Code review found the Daily Booking Schedule export referenced an undefined `driverMap`; it now uses the populated `yesbossReportDriverLabels` map.
- [x] Hardened all three CSV exports (daily schedule, business reports, finance expenses) against spreadsheet formula injection by prefixing user-controlled values beginning with formula characters before CSV quoting.
- [x] Added executable regression coverage in `scripts/test-csv-export-safety.mjs`, including formula-leading values, ordinary text, quote escaping, all three export call sites, and the driver-label regression.
- [x] Mirrored root and `public/app.js`; the latest CI run [51048733602](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/51048733602) passed all 20 checks, including JavaScript syntax, existing finance/business-report contracts, audit privacy, CSV export safety, login resilience, and PWA checks.
- [ ] Fresh Android debug APK from commit `0936ff3fd5ca2c1995e752798bf68caaf97f853c` is still building in [run 51048733645](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/51048733645); artifact and digest to be recorded after upload.
- [ ] Physical Vivo install/login and actual export-open test remains required; CI cannot validate device behavior.

- [x] Fresh Android debug APK from source commit `0936ff3fd5ca2c1995e752798bf68caaf97f853c` completed successfully: [run 51048733645](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/51048733645). Artifact `YESBOSS-Android-Debug-APK`, 3,765,580 bytes; SHA-256 `6c91e32bd71f296c4874e9328be817036e4ce2cb4dc5ff793c78d9d0f7f2848a`; expires 2027-01-05. Debug only, not signed company release.

## Vehicle photo save reliability (2026-12-22)
- [x] Vehicle photo save flow now compensates failed uploads: when a newly inserted vehicle cannot receive its photo, the just-created vehicle row is deleted; if photo metadata update fails, the uploaded object is removed and a newly created row is rolled back. Cleanup failures are logged instead of hidden.
- [x] Added `scripts/test-vehicle-photo-rollback.mjs` covering JPG/PNG/WEBP and 5 MB validation, upload-failure rollback, metadata-failure object cleanup, and new-row rollback.
- [x] Latest validation passed all 21 steps on commit `44ca7fec494d1f5ea9fd3f9d25dea0b6b1a243e5`: [run 51049283037](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/51049283037). A second run [51049294041](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/51049294041) also completed successfully.
- [x] Android APK workflow now watches `scripts/**`, so test changes used by `web:check` trigger a fresh APK validation/build rather than leaving stale artifacts.
- [x] Fresh Android debug APK from latest validated source completed successfully in [run 51049402161](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/51049402161): artifact `YESBOSS-Android-Debug-APK`, 3,765,694 bytes, SHA-256 `d90c42c7b594cc5d2e2b0d38f26ed0df1866a4c8c25e2bda619edfdfb2c94d42`, source commit `5b23cf371a1365843ff9b77ded88497996a7ffe0`. Debug build only; not signed company release.
- [ ] The `vehicle-photos` bucket is public by current design. No bucket visibility/policy change was made; company must decide whether vehicle images are approved for public URLs or should be migrated to private signed URLs.
- [ ] Physical device test remains: install latest APK on Vivo, verify Office login/cold-start, save vehicle with photo, and open CSV exports. CI cannot replace device acceptance.


## Stage 6 company pilot preparation (2026-12-22)
- [x] Added `docs/COMPANY_PILOT_ACCEPTANCE_UR.md` on the integration branch: controlled pilot entry conditions, 14 end-to-end acceptance tests, stop/rollback criteria, evidence record, and explicit safety boundaries.
- [x] Confirmed latest integration validation [51049402144](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/51049402144) passed 21/21 checks.
- [x] Confirmed latest Android debug APK build [51049402161](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/51049402161) succeeded; artifact size 3,765,694 bytes; SHA-256 `d90c42c7b594cc5d2e2b0d38f26ed0df1866a4c8c25e2bda619edfdfb2c94d42`.
- [ ] Stage 6 live execution remains blocked until company Admin has an active vehicle and valid shift for an authorized driver and approves one genuine operational booking. Latest read-only snapshot had 0 active vehicles, 0 upcoming shifts and 0 eligible driver/vehicle pairs. No synthetic booking or production mutation has been made.
- [ ] Physical Vivo acceptance (cold start, Office/Driver login, photo save, CSV exports, notification behavior) remains outstanding; do not infer device success from CI or APK packaging.
- [ ] Company must decide whether vehicle photos may remain in the currently public `vehicle-photos` bucket or require private signed URLs before pilot approval.

## Startup reliability and security hardening (2026-12-22)
- [x] Pinned the Supabase browser SDK to exact version 2.121.0 instead of the floating major-version CDN reference.
- [x] Hardened app bootstrap: if the Supabase SDK is unavailable, the app now shows a clear retry state instead of throwing during script evaluation and leaving the splash screen stuck.
- [x] Mirrored root and served app/HTML entrypoints; added a startup-dependency regression test to `web:check`.
- [x] First npm audit found 6 known dependency vulnerabilities (3 high, 3 critical), including the Capacitor 7.4.3 Android/iOS proxy-origin advisory and vulnerable transitive `tar`/`plist` packages. Updated Capacitor packages to 7.6.11 and added patched transitive overrides `tar@8.0.2` and `plist@5.0.1`.
- [x] Follow-up npm dependency audit passed in GitHub validation run [51066249622](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/51066249622); full integration validation also passed on commit `ebf4ca1df2b8c4c2bc9157528c4928f2af01ea64`.
- [x] Added scheduled/push/PR CodeQL JavaScript security analysis using the security-extended query suite; the latest CodeQL run is still in progress.
- [ ] Fresh Android debug APK rebuild using patched Capacitor 7.6.11 is still running: [51066249706](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/51066249706). Do not claim APK packaging until Gradle build and artifact upload succeed.
- [ ] CodeQL scan result is pending: [51066249927](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/51066249927).
- [ ] These automated checks reduce known dependency and code risks but do not prove the app is malware-free or guarantee zero crashes; physical Vivo acceptance and ongoing company-use fixes remain separate.


## Driver, customer and WhatsApp experience upgrade (2026-12-22)
- [x] Opened PR #10 from `feature/driver-customer-experience-v1` into `integration/company-pilot-20261222`: https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/pull/10
- [x] Driver workspace now includes Dubai-local trip summaries, All/Today/Upcoming/Completed filters, one-tap guest calling, and preserves trip lifecycle, navigation, photo evidence and activity history.
- [x] Added driver self-service for own upcoming shifts, attendance history and leave requests. Reads and leave inserts use existing owner-scoped RLS; driver payroll remains admin-only and is not exposed.
- [x] Customer portal now renders journey cards and a five-stage trip progress tracker; customer request submit/history recovers from network errors and restores its submit button reliably.
- [x] Added Office/Admin/Manager/Staff WhatsApp Inbox using the existing `whatsapp_inbox` table and its staff SELECT/UPDATE RLS policies. Office can review/ignore messages and add message text to the existing bulk import editor; actual booking import remains a separate deliberate action.
- [x] Added responsive YESBOSS emerald/champagne styling and persistent login-aware module observers; root and `public/` copies are kept identical.
- [x] Added UI/contract tests for driver filters, customer journey progress and offline recovery, WhatsApp inbox access/workflow, and driver schedule/leave self-service.
- [x] Latest full GitHub validation passed on commit `4bdd9f8304354a69622859ca7ac47071db369296`: [run 51071727770](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/51071727770).
- [ ] CodeQL for the latest source is still running: [run 51071727713](https://github.com/jassarahmad13-lgtm/yesboss-luxury-transport/actions/runs/51071727713).
- [ ] PR #10 is open and not merged. Do not merge or deploy without explicit approval.
- [x] Added explicit opt-in driver live location for accepted/arrived/guest-received trips only, using the existing owner-scoped RLS policies. Sharing starts only after the driver taps Start, throttles writes, can be stopped, and pauses when the app moves to the background.
- [ ] Full ETA, continuous background tracking, production map validation, and physical Android acceptance after the integrated company APK is built remain unfinished. Complete Yango integration, fare calculation/pricing, and full finance/payroll/VAT workflows remain separate unfinished work.


## Office live driver-location monitor (2026-12-22)
- [x] Added an Office Operations Center view of driver live-location rows where `sharing_active=true` and the update is no older than 15 minutes.
- [x] Each row identifies the active trip/driver and opens the location in Google Maps; root and `public/` modules/styles are mirrored.
- [x] Read access relies on the existing staff RLS policy; no schema or production data mutation was made.
- [x] Added automated contract checks and wired them into the validation workflow.
- [ ] Latest validation and CodeQL are running for PR #10 head `bcd86ddd1c512fba3e77928586f3db75299531db`; verify results before integration.
- [ ] Office map auto-refresh, route ETA and continuous background tracking are not claimed as complete.

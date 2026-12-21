# YESBOSS Security Baseline

This document records security controls and remaining release gates. It is not a penetration-test certificate.

## Application and transport
- All production app traffic must use HTTPS.
- The Cloudflare Worker adds HSTS, anti-framing, MIME-sniffing, referrer, and browser feature-policy headers.
- Do not add a strict Content-Security-Policy until inline event handlers and dynamically loaded resources have been inventoried and refactored; an incorrect policy can break login, Supabase Realtime, and booking workflows.
- Keep dependencies pinned and commit a lockfile before production dependency updates. Review dependency advisories before every release.

## Identity and authorization
- Use Supabase Auth; never put service-role keys, Firebase private keys, Meta tokens, or webhook secrets in browser/mobile code or Git.
- Keep authorization in database RLS and server-side functions. A hidden button or client-side role check is not access control.
- Staff/admin RPCs must verify the current authenticated user and active role inside the function. Driver RPCs must verify that the caller is an active driver and that the booking is assigned to that caller.
- Security-definer functions are privileged entry points. Keep fixed empty/explicit search_path settings, validate auth.uid() and role, and grant execution only to the required roles. Never grant them to anon.
- Push tokens are user-owned rows; users may only register/update their own device tokens.
- Review every new public-schema table for RLS, explicit grants, and least-privilege policies.

## Data and operations
- Do not store payment-card data, passwords, API secrets, or full identity documents in ordinary booking fields.
- Restrict customer, driver, payroll, location, and WhatsApp data to the minimum roles that need it.
- Retain only necessary driver-location data and stop location collection when the active trip ends.
- Back up the database and periodically test restoration.
- Keep an audit trail for booking, payroll, access, and role changes.
- Rotate any secret if it was ever committed, pasted into chat, or exposed in logs.

## Android distribution and Play Protect
- Release APKs must be signed with the same protected release keystore for updates; keep its password and key out of the repository.
- Verify the APK signature and package ID for each release.
- Distribute the APK from the official GitHub Releases page or company-controlled HTTPS domain. Tell recipients the publisher, version, and SHA-256 checksum; never ask them to ignore a Play Protect warning.
- Play Protect can warn about an APK installed outside Google Play even when it is signed. Do not disable, bypass, or conceal Play Protect. Google Play publishing and any applicable verification/review are the preferred distribution route.
- A successful CI build/signature check is not a malware scan, security certification, or Play Protect approval.

## Current findings and remaining gates (2026-12-21)
- Supabase Security Advisor currently reports 13 authenticated-callable SECURITY DEFINER functions. The current definitions were inspected: the admin/device-management and role-management functions check active admin identity; staff request-review/conversion functions check active staff identity; customer booking retrieval is scoped to the authenticated customer; driver updates require an active driver and a booking assigned to that driver; device registration/request functions require an active supported role. These are intentionally callable by signed-in users, not anonymous users. Preserve their authorization checks and re-review them whenever changed.
- Supabase Auth leaked-password protection is currently disabled. Enable it in Supabase Dashboard > Authentication > Settings > Password Security before production onboarding.
- The Android release build now includes Firebase configuration (CI reported HAS_FIREBASE_CONFIG=true). A signed Android build was installed and the Office dashboard smoke test passed in the emulator; the user also confirmed Office and Driver login/dashboard on a single Vivo device after driver-device approval.
- A physical FCM test notification was received on the Vivo with sound and vibration. The production push sender also accepted a synthetic Driver-only status webhook (HTTP 200; one FCM send accepted). This synthetic sender test did not modify a booking row and does not prove the database booking trigger end-to-end path.
- The production booking trigger is enabled for INSERT and UPDATE OF assigned_driver/status. Its actual end-to-end delivery remains to be confirmed by the next legitimate booking event; do not create a fake production booking or send an unapproved broadcast just to test it.
- Meta WhatsApp credentials and company number subscription are still required before inbound WhatsApp is live.
- A qualified security review / penetration test and broader real-device testing remain release gates before company-wide rollout.

## Push notification routing (2026-12-21)
- The deployed `yesboss-send-push` Edge Function is active at version 6 and authenticates requests using the server-side webhook secret.
- Assigned drivers receive booking assignment and status-change notifications. Active Office/Admin/Manager profiles receive notifications for new bookings, driver assignment changes, and terminal statuses (completed/cancelled), not routine driver progress.
- The database trigger sends a minimized payload containing booking ID, assigned driver, status, booking reference, and pickup location; the old record contains only prior driver and status.
- The one-off test-token RPC has had public/anon EXECUTE revoked after the physical-device test.
- The implementation and migration are preserved in Draft PR #7. It remains unmerged; do not treat the GitHub PR as deployed code—the Supabase production function/migration were deployed separately.

## Dependency audit update (2026-12-14)

- Capacitor Android, CLI, iOS and Core were updated to the patched 7.6.11 line after CI found critical/high advisories in 7.4.3.
- CI now blocks critical vulnerabilities across the complete dependency tree and blocks high/critical findings in production dependencies.
- A remaining high-severity advisory is reported in the development-only transitive `tar` dependency used by Capacitor CLI 7.x. The available patched `tar` 8.x line is a breaking API change; it is not force-overridden into the Capacitor 7 toolchain. Track the upstream Capacitor CLI fix and reassess during a planned Capacitor 8 migration.
- This build-tool finding is not represented as a production-runtime clean bill of health; it remains documented and visible in the full CI audit report.

## CRM and billing controls (2026-12-14)

- Customer records are protected by RLS for active office roles; delete access is not granted.
- Invoice records are restricted to active admins and managers. Invoice events are read-only to those roles and written only by a trigger function whose EXECUTE privilege is revoked from API roles.
- Issued invoices are immutable; paid and void invoices are locked. Status changes are recorded in the invoice audit trail.
- Company billing identity can be read by admins/managers and edited only by active admins. Supplier identity is snapshotted onto each new invoice.
- CRM, invoice, and invoice-event tables explicitly revoke default table privileges before granting only required operations; anon has no table grants.
- Driver attendance, leave, and shift policies were consolidated to one policy per operation to remove overlapping permissive policies without changing staff/driver access.
- Security Advisor currently reports no performance warnings for these changes. Remaining security warnings include leaked-password protection disabled and 13 SECURITY DEFINER functions that are intentionally authenticated-callable with internal role/ownership checks. Keep their fixed search paths and authorization guards intact.

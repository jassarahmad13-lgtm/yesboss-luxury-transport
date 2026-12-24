# YESBOSS App UI Restoration & Authentication Specification

Date: 2026-12-24
Status: Requested by product owner; implementation and device verification pending.

## Non-negotiable brand direction
- Premium YESBOSS Luxury Transport identity; no cartoon-style vehicle artwork.
- Recognizable YB / YESBOSS launcher icon, legible at small Android icon sizes.
- Real luxury executive-car photography for the pre-login welcome screen and in-app brand moments.
- Visual palette: midnight navy / graphite, silver or ice-blue accents, restrained champagne detail, white text.
- Do not replace the requested premium design with a generic login template.

## Entry and authentication
- First screen must clearly offer three role entry choices: Customer, Office, Driver.
- Keep role authorization server/profile-driven; the role selector is an entry route, not a way to grant privileges.
- Email sign-up/login and password recovery.
- Add phone-number authentication only with secure Supabase phone OTP/provider configuration; do not fake phone login or store plaintext passwords.
- Preserve existing account/profile records and role routing.
- Add a proper profile/account view: name, email, phone (when verified), role, editable permitted profile fields, and explicit sign-out.

## Welcome experiences
- Before login: full-screen luxury-car visual with YESBOSS identity.
- After successful login: branded welcome moment for about 4–5 seconds, with large text: “Welcome to YESBOSS Luxury Transport”.
- Prefer a real, optimized short video asset; if no approved video asset exists, use a polished motion treatment with the luxury-car image rather than a cartoon.
- Do not delay critical booking/driver workflows unnecessarily; provide reduced-motion and low-bandwidth fallbacks.

## Navigation and dashboard
- Add a visible top hamburger menu with Overview and role-appropriate feature categories.
- Add global search across the user's permitted app areas; respect role permissions and row-level security.
- Replace long, vertically stacked dashboard sections with a compact, responsive rectangular-card grid.
- Prioritize key metrics and frequent actions above the fold; use category navigation or expandable sections for deeper tools.
- Avoid horizontal overflow and ensure usable layouts on small Android screens (including 4 GB RAM devices).

## Role workspaces
- Customer, Office, and Driver workspaces remain distinct and role-authorized.
- Office retains operational tools and reports; Driver retains trip actions and schedule; Customer retains booking and tracking.
- Profile access and logout must be available consistently across roles.

## Acceptance checks before a new signed APK
1. Launcher icon and splash branding are correct on Android (not just the web manifest).
2. Fresh install shows the three role entry choices.
3. Each role can authenticate only with an account whose stored profile authorizes that role.
4. Email login, password recovery, and sign-out work.
5. Phone OTP is enabled only after provider/configuration and real-device testing.
6. Post-login welcome runs for 4–5 seconds and routes to the correct workspace.
7. Hamburger menu, Overview, category navigation, global search and profile work.
8. Dashboard is a compact responsive card grid, not an excessively long scroll.
9. Existing booking, driver-device approval, push notification, finance, fleet and security tests remain green.
10. Signed APK is rebuilt and installed/tested on Android before calling the UI restored.

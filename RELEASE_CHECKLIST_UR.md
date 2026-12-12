# YESBOSS Release & Final QA Checklist

This document separates repository checks from live environment checks. A green code check does not prove that Supabase, Cloudflare, or a real Android device is configured correctly.

## Progress update — 12 Dec 2026

- [x] Production integration PR #3 merged into `main` (merge commit `81156e4727fd34839198ead8bf2b4486041e1896`).
- [x] Latest integration-source Android Debug APK built and uploaded as GitHub Actions artifact `YESBOSS-Android-Debug-APK`.
- [x] Cloudflare Workers build for the merged `main` commit completed successfully as a **preview**.
- [x] Validation workflow is enabled on `main`.
- [x] User confirms Cloudflare Production Branch is already `main`. Still verify that the latest `main` commit is deployed to the production Worker URL; a successful `previews/main` build alone does not prove production deployment.
- [x] Supabase live schema preflight completed: all seven required tables exist and have RLS enabled; private booking photo bucket exists; bookings Realtime is enabled.
- [x] Eight Supabase migrations are now recorded in live migration history, including driver device approval, vehicle fields, admin/manager controls, finance, booking Realtime, internal-trigger privilege hardening, RLS policy performance/test-function hardening, and foreign-key indexes/photo+vehicle policy cleanup.
- [x] Existing YESBOSS test data was preserved during migrations (4 bookings, 17 booking events, 3 booking photos; no vehicle or expense rows existed before acceptance testing).
- [ ] Live role-based acceptance tests remain; current project has one active Admin and one active Driver profile, but no Manager profile yet.
- [ ] Enable Auth leaked-password protection in Supabase Auth settings.
- [x] Optimized existing RLS policy auth.uid() checks without changing their authorization logic; revoked API access to unused diagnostic functions.
- [ ] Signed Android release workflow now uses one protected repository Actions secret, `ANDROID_SIGNING_BUNDLE`. A project-specific JKS signing key has been generated and verified; add the contents of the supplied signing-bundle file as that GitHub secret, then run **Build YESBOSS signed Android release**. Keep the keystore backup safe; never send it or its passwords in chat.
- [x] Added 12 missing foreign-key indexes and removed duplicate permissive photo policies; split vehicle management into explicit INSERT/UPDATE/DELETE policies while retaining the staff/owner SELECT policy. Live migration: 20261212011842.
- [ ] Remaining Supabase security warning: enable leaked-password protection in Auth settings. Six SECURITY DEFINER RPCs remain intentionally callable by authenticated users because the app requires them; their function bodies enforce active role/ownership checks. Direct anonymous access to internal trigger functions is revoked.

## Current repository validation

- [x] JavaScript syntax check for app.js, public/app.js, and public/service-worker.js.
- [x] Mirrored frontend files match (app.js, index.html, style.css).
- [x] PWA manifest parses and references the app icon.
- [x] HTML includes manifest and theme metadata.
- [x] Inline click handlers resolve to declared functions.
- [x] GitHub Actions validation workflow completed successfully.

## Important database prerequisite

The repository currently contains feature migrations for driver device approval, admin-only driver activation, finance expenses, booking Realtime, and vehicle fields. It does **not** contain a complete initial schema migration for the core tables.

First run the read-only diagnostic `supabase/diagnostics/yesboss_preflight.sql` in Supabase SQL Editor. It reports table/column definitions, RLS and policies, YESBOSS RPC functions, the photo bucket, and Realtime publication status. Share only its result grids (never credentials) so the schema can be checked safely.\n\nBefore applying feature migrations, confirm that the existing Supabase project already has these core objects and compatible columns:

- public.profiles
- public.bookings
- public.vehicles
- public.booking_photos
- public.booking_events (if the activity/audit trigger is installed)
- Storage bucket: booking-photos

Do not create replacement tables blindly in a project that already contains live data. Confirm the actual schema and take a database backup first.

## Supabase migration order

Run each SQL file in the Supabase SQL Editor only after confirming the core schema prerequisite above:

1. supabase/migrations/20261205_driver_device_approval.sql
2. supabase/migrations/20261211_vehicle_management_fields.sql
3. supabase/migrations/20261211_admin_manager_permissions.sql
4. supabase/migrations/20261211_finance_expenses.sql
5. supabase/migrations/20261211_live_booking_notifications.sql

After each migration, inspect the SQL Editor result for errors. Verify RLS is enabled and test using separate Admin, Manager, and Driver accounts. Never use a service-role key in the browser app.

## Live acceptance tests

### Authentication and roles
- [ ] Admin can sign in; inactive profiles are blocked.
- [ ] Manager can sign in and access permitted office modules.
- [ ] Driver can sign in and sees only their assigned bookings.
- [ ] Driver cannot open office-only finance, reports, or fleet-management actions.
- [ ] Manager cannot activate/deactivate driver accounts or approve/revoke driver devices.
- [ ] Admin can activate/deactivate a driver, subject to the active-booking safety check.

### Booking operations
- [ ] Office creates a booking and sees its reference.
- [ ] Office assigns/reassigns a driver.
- [ ] Driver accepts/rejects; accepted trip progresses through arrived, guest received, completed.
- [ ] Cancellation and invalid status transitions are rejected safely.
- [ ] Live updates reach the relevant office/driver sessions.
- [ ] Daily schedule, date filters, reports, and CSV exports show correct values.

### Photos, vehicles, and finance
- [ ] Driver uploads arrival/departure evidence; office can view signed photo links.
- [ ] A driver cannot upload evidence to another driver's booking.
- [ ] Admin/Manager can create and update vehicle records; invalid types/statuses are rejected.
- [ ] Admin/Manager can add, edit, filter, and delete expenses.
- [ ] Driver cannot read or mutate expense records.
- [ ] CSV exports correctly escape commas, quotes, and line breaks.

### Android and release
- [x] Main-branch debug APK build workflow and opt-in signed-release workflow are committed.
- [ ] Deploy the selected branch to the configured Cloudflare Worker.
- [ ] Open the HTTPS URL in Android Chrome and install YESBOSS from the browser menu.
- [ ] Verify app icon, standalone launch, login, camera/photo upload, and screen rotation.
- [ ] Verify offline behavior is limited to the cached app shell; booking data and login require internet.
- [ ] Test on a small Android phone and a larger phone/tablet.
- [ ] Build and sign an Android APK/AAB in a configured Android/Capacitor build environment; install and verify the actual artifact before calling it released.

## Deployment reminder

The Worker serves static assets from ./public according to wrangler.jsonc. Deploy from the intended branch/environment with the configured Cloudflare account:

```bash
npx wrangler deploy
```

Confirm the deployed URL and test the deployed version. A GitHub commit alone does not deploy the Worker.

## Current release status

Repository-level validation is green. Live Supabase migration status, database permissions, Cloudflare deployment, real-device PWA behavior, and APK/AAB build are not verified from this repository connection. Do not announce production readiness until the acceptance tests above pass.


## تازہ ترین پیش رفت — 12 دسمبر 2026، بعد ازاں

- [x] پیلا/کالا YESBOSS ڈیزائن زبردستی نیلا کرنے والا اضافی CSS override دونوں mirrored app.js فائلوں سے ہٹا دیا گیا؛ root اور public فائلیں ہم آہنگ ہیں۔
- [x] تازہ commit: fdaeaa38a6be982e0f4da1bf9c3c9e70a39689f9۔
- [x] اسی commit کی GitHub validation کامیاب ہوئی۔
- [x] اسی commit سے Android Debug APK کامیابی سے بنا؛ artifact ID 16588698922، نام YESBOSS-Android-Debug-APK۔ یہ debug build ہے، signed production release نہیں۔
- [x] APK SHA-256: b1e83e3d84b07e6ff2ea7b6b9f5400394472a9da6da2024be086c84e54f8509d۔
- [x] Live Supabase میں سات migrations موجود؛ موجودہ ڈیٹا برقرار: 4 bookings، 17 events، 3 photos؛ دو active profiles (Admin اور Driver)۔
- [ ] Manager کا حقیقی Auth user/profile موجود نہیں؛ الگ Manager login کے بغیر Manager acceptance test ممکن نہیں۔ موجودہ صارف کے بجائے فرضی اکاؤنٹ نہیں بنایا جائے گا۔
- [ ] Supabase Auth leaked-password protection ابھی بند ہے؛ Dashboard میں مالک کی جانب سے فعال کرنا باقی ہے۔
- [ ] Cloudflare Worker URL جواب دیتا ہے، لیکن اس commit کی Production deployment کی تصدیق دستیاب نہیں؛ Cloudflare deployment کنٹرول/اکاؤنٹ رسائی درکار ہے۔
- [ ] Signed APK کے لیے ایک GitHub Actions secret `ANDROID_SIGNING_BUNDLE` درکار ہے؛ اس کی فائل دی گئی ہے۔ Keystore backup محفوظ رکھیں؛ secret یا password چیٹ میں نہ بھیجیں۔
- [ ] اصل Android device، Admin/Manager/Driver role، camera upload، live booking، finance اور offline behavior کی آخری acceptance testing باقی ہے۔

**حیثیت:** repository validation اور تازہ debug APK مکمل؛ مکمل production release ابھی نہیں۔ صرف URL کھلنا یا debug APK بننا 100% production readiness کا ثبوت نہیں۔


## تازہ ترین کام — 12 دسمبر 2026، 01:20 UTC

- [x] Live Supabase migration `20261212011842_yesboss_foreign_key_indexes_and_policy_cleanup` کامیابی سے لاگو ہوئی۔
- [x] 12 foreign-key indexes شامل کیے گئے؛ موجودہ data rows تبدیل یا حذف نہیں کیے گئے۔
- [x] booking_photos کی دو duplicate permissive policies ہٹائی گئیں؛ زیادہ واضح uploader/assigned-driver/staff policies برقرار رکھی گئیں۔
- [x] vehicles کی ایک ALL policy کو الگ INSERT/UPDATE/DELETE policies میں تقسیم کیا؛ موجودہ staff/owner SELECT policy برقرار ہے۔
- [x] اسی migration کی SQL فائل repository میں محفوظ کی گئی۔
- [x] دوبارہ تصدیق: ساتوں public tables پر RLS فعال ہے؛ ایک Admin اور ایک Driver profile موجود ہیں۔
- [ ] Auth leaked-password protection ابھی Dashboard setting ہے؛ connector اسے تبدیل نہیں کر سکتا۔
- [ ] Manager login، Cloudflare production deployment، signed APK اور حقیقی Android device acceptance tests ابھی باقی ہیں۔


## تازہ ترین ایپ/ریلیز بہتری — 12 دسمبر 2026

- [x] Vehicle management میں driver selector اب `profiles.id` UUID محفوظ کرتا ہے، نہ کہ دکھانے والا `driver_id` code؛ list/edit/remove میں بھی UUID matching درست کی گئی۔
- [x] گاڑی کا رنگ خالی ہونے پر Save بٹن disable نہیں رہتا؛ validation پہلے ہوتی ہے، اور unexpected save errors واضح طور پر دکھائے جاتے ہیں۔
- [x] `app.js` اور `public/app.js` دوبارہ ایک جیسے verify کیے گئے۔
- [x] GitHub validation workflow تازہ code پر کامیاب (run 90)۔
- [ ] تازہ Android Debug APK build run 44 مکمل ہونے اور artifact upload ہونے کی تصدیق باقی ہے۔
- [x] Cloudflare production deploy کے لیے GitHub Actions workflow شامل کیا: `.github/workflows/cloudflare-deploy.yml`۔ یہ خود deploy کرے گا جب repository secrets `CLOUDFLARE_API_TOKEN` اور `CLOUDFLARE_ACCOUNT_ID` موجود ہوں؛ ان کے بغیر deployment نہیں چل سکتی۔
- [ ] Cloudflare secrets، Auth leaked-password protection، Manager Auth account، signed Android keystore secrets اور حقیقی device tests باقی ہیں۔


## فوٹو کیمرہ اور تازہ Android build — 12 دسمبر 2026

- [x] Driver photo evidence input میں rear-camera hint `capture="environment"` شامل؛ اب Android پر تصویر لینے کے لیے back camera کھولنے کی درخواست ہوتی ہے (اصل device پر حتمی تصدیق باقی)۔
- [x] `app.js` اور `public/app.js` برابر؛ تازہ validation run 95 کامیاب، JavaScript syntax، mirror files اور PWA references سب پاس۔
- [ ] اسی تازہ camera-enabled source کا Android APK build run 95 (GitHub run ID 48912469505) مکمل ہونے اور artifact کی تصدیق باقی۔
- [x] Cloudflare workflow اب credentials نہ ہونے پر کامیاب دکھانے کے بجائے واضح failure دیتا ہے؛ deployment کے لیے repository secrets `CLOUDFLARE_API_TOKEN` اور `CLOUDFLARE_ACCOUNT_ID` لازم ہیں۔
- [ ] Android camera permission/chooser، photo upload اور signed URL display کو حقیقی Android فون پر آزمانا باقی ہے۔


## تازہ Android APK — 12 دسمبر 2026، 01:25 UTC

- [x] Camera-enabled source کا Android Debug APK کامیابی سے build اور artifact سے نکالا گیا۔
- [x] APK میں rear-camera capture attribute کی موجودگی archive کے اندر bundled `public/app.js` سے verify کی گئی۔
- [x] APK SHA-256: `cac74fd29629e59eb7543dfabedda37d3fe74780a508b27d4ee6d5337924037c`
- [x] Build artifact: `YESBOSS-Android-Debug-APK`، ID `16589465781`، 14 دن تک دستیاب۔
- [ ] یہ debug APK ہے؛ signed production release نہیں۔ Android device پر install/camera/photo upload testing اور مستقل signing keystore کے ساتھ signed build باقی ہے۔


## اصل signed release کی تیاری — 12 دسمبر 2026

- [x] مستقل YESBOSS Android release JKS signing key بنائی گئی؛ alias `yesboss-release`، SHA-256 certificate fingerprint: `E0:A1:C8:52:F4:2F:48:6A:D1:35:93:5A:12:5B:E2:D8:99:ED:CD:56:22:38:18:21:C8:E6:51:F2:6E:B8:98:26`۔
- [x] Keystore کو keytool سے دوبارہ کھول کر alias اور certificate fingerprint verify کیا گیا۔
- [x] Android release workflow کو ایک secret `ANDROID_SIGNING_BUNDLE` استعمال کرنے کے لیے تبدیل کیا؛ signing-key preparation اور APK signing الگ steps ہیں، اور apksigner verification لازم ہے۔
- [x] اگر signing secret موجود نہ ہو تو release job failure دے گا؛ unsigned APK کو release کے طور پر upload نہیں کیا جائے گا۔
- [x] Cloudflare deploy workflow کو credentials نہ ہونے پر واضح failure دینے کے لیے تبدیل کیا گیا؛ silent skip یا false-success نہیں۔
- [x] تازہ repository validation run 105 کامیاب؛ JavaScript syntax، mirrored frontend files، vehicle UUID/camera regression checks اور PWA manifest checks پاس۔
- [ ] GitHub Actions میں `ANDROID_SIGNING_BUNDLE`, `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` شامل ہونے اور دونوں اصل workflows کے کامیاب ہونے کی تصدیق باقی۔
- [ ] Supabase Auth leaked-password protection، حقیقی Manager اکاؤنٹ، vehicles/expenses seed data، role-based live acceptance اور حقیقی Android device testing باقی۔
- [ ] Cloudflare production deployment اور signed APK build کے کامیاب ہونے کے بعد ہی production release لنک جاری کیا جائے۔


## تصدیق شدہ تازہ صورتحال — 12 دسمبر 2026، 06:40 UTC

- [x] Signed Android Release workflow run 48941726141 کامیاب؛ تمام build، signing، apksigner verification اور artifact upload steps کامیاب۔
- [x] Artifact `YESBOSS-Android-Signed-Release`، ID `16601804684`، APK فائل archive سے نکال کر Android package اور APK Signing Block کی موجودگی verify کی گئی۔ APK SHA-256: `893aa39f2ec320b95b41cc332ee45b235b8b86fc135f1087c566380c8c64c84b`۔ اصل فون پر install/upgrade اور runtime acceptance ابھی باقی ہے۔
- [x] Manager grant function کو migration `20261212063622_yesboss_manager_role_grant` کے ذریعے live database migration history میں محفوظ کیا؛ function SECURITY INVOKER ہے، صرف active Admin کو active Driver کو Manager بنانے دیتا ہے، Admin promotion/self-change/demotion نہیں کرتا۔
- [x] اسی migration کی SQL فائل repository میں `supabase/migrations/20261212014000_yesboss_manager_role_grant.sql` کے طور پر محفوظ ہے۔
- [x] تازہ live database check: ساتوں بنیادی public tables پر RLS enabled۔
- [x] موجودہ live row counts: 1 active Admin، 1 active Driver، 0 Manager، 0 Vehicles، 0 Expenses، 5 Bookings، 19 Booking Events، 3 Booking Photos، 1 Driver Device Access۔ کوئی فرضی vehicle، expense یا Manager login نہیں بنایا گیا۔
- [x] Storage buckets: `booking-photos` private، `vehicle-photos` public؛ دونوں پر 5 MB limit اور JPEG/PNG/WEBP MIME allowlist۔
- [ ] Cloudflare Production deploy ابھی blocked: GitHub Actions secrets `CLOUDFLARE_API_TOKEN` اور `CLOUDFLARE_ACCOUNT_ID` غائب ہیں؛ deploy run 48941726103 واضح طور پر اسی وجہ سے ناکام ہوا۔
- [ ] Supabase Auth leaked-password protection ابھی disabled ہے؛ Supabase Dashboard میں مالک کو فعال کرنا ہوگا۔
- [ ] Live Manager login test ممکن نہیں کیونکہ ابھی کوئی Manager Auth user/profile نہیں۔
- [ ] حقیقی Android فون پر تازہ signed APK install/upgrade، camera/photo upload، login، booking status، offline اور screen rotation کی acceptance test باقی ہے۔
- [ ] گاڑیوں اور اخراجات کی live lists خالی ہیں؛ business data صرف کمپنی کے اصل ریکارڈ سے درج کیا جائے۔

**احتیاط:** Signed APK کی کامیاب build/signature production readiness یا حقیقی فون پر کامیاب runtime test کے برابر نہیں۔ موجودہ پرانا app حذف نہ کریں جب تک نئے APK کا install/upgrade اور login عملی طور پر verify نہ ہو۔


## تازہ سکیورٹی اصلاح — 12 دسمبر 2026، 06:45 UTC

- [x] Live migration `yesboss_lock_profile_role_updates` کامیابی سے لاگو اور repository میں محفوظ۔
- [x] `profiles_staff_update` کی عام authenticated UPDATE policy ہٹا دی گئی؛ اب Data API کے ذریعے براہِ راست profile role تبدیل کرنے کا راستہ بند ہے۔
- [x] `yesboss_set_profile_role(uuid,text)` کو SECURITY DEFINER کے ساتھ محفوظ Admin checks کے تحت منتقل کیا؛ `search_path` خالی، anon/PUBLIC execute revoked، authenticated execute صرف RPC کے لیے granted۔
- [x] تصدیق: profiles پر صرف read policy باقی ہے؛ role-grant RPC کا anon execute بند اور authenticated execute فعال ہے۔
- [x] تازہ repository validation run 48942624870 کامیاب۔
- [ ] Supabase Security Advisor اب 7 authenticated-callable SECURITY DEFINER RPCs دکھاتا ہے؛ یہ app کے لازمی RPC endpoints ہیں، ہر ایک کے اندر role/ownership checks موجود ہیں، مگر انہیں الگ الگ live role tests سے verify کرنا باقی ہے۔
- [ ] Leaked-password protection اب بھی Supabase Auth Dashboard setting ہے۔
- [ ] Cloudflare production deployment اور اصل Android فون پر signed APK upgrade/runtime tests ابھی باقی ہیں۔


## مزید Live سکیورٹی اور Activity Log اصلاحات — 12 دسمبر 2026، 06:50 UTC

- [x] Live migration `yesboss_approve_only_active_drivers`: Device Approval RPC اب صرف Active Admin سے درخواست قبول کرتا ہے اور صرف Active Driver کے pending device request کو approve کرتا ہے۔
- [x] Live migration `yesboss_revoke_only_driver_devices`: Device Revoke RPC اب صرف حقیقی Driver profile کے device record کو revoke کرتا ہے؛ caller کا Active Admin ہونا لازم ہے۔
- [x] Live migration `yesboss_audit_manager_booking_actions`: Booking Activity Trigger اب Admin کے ساتھ Manager کے booking create/edit/assign/reassign/cancel actions بھی ریکارڈ کرتا ہے۔
- [x] Live migration `yesboss_audit_trigger_null_role_guard`: غیر موجود یا inactive profile کی صورت میں trigger fail-closed رہتا ہے؛ trigger function کا direct anon/authenticated EXECUTE بند ہے۔
- [x] Supabase migration history میں تازہ چاروں migrations درج ہیں؛ موجودہ booking rows یا event rows کو اس کام میں تبدیل/حذف نہیں کیا گیا۔
- [x] تازہ GitHub validation run 48943653496 کامیاب؛ JavaScript syntax، mirrored files، vehicle/camera checks اور PWA references پاس۔
- [x] profiles کی direct UPDATE policy موجود نہیں؛ role changes محفوظ Admin RPC سے ہوتے ہیں۔
- [ ] Supabase Security Advisor کے 7 authenticated SECURITY DEFINER RPC warnings کو ختم کرنے کے لیے blind revoke نہیں کیا جائے گا، کیونکہ app کو ان RPCs کی ضرورت ہے؛ ہر RPC کے اندر role/ownership validation ہے، مگر الگ role-based live acceptance tests باقی ہیں۔
- [ ] Leaked-password protection، Cloudflare production deployment، Manager Auth login، signed APK کی حقیقی فون پر upgrade/runtime test باقی ہیں۔


## Latest continuation — 12 Dec 2026

- [x] Premium YESBOSS launch screen now includes the company logo/name, gold/black visual identity, and a locally bundled luxury executive sedan illustration (public/yesboss-splash-car.svg).
- [x] Root and public HTML launch files are mirrored; service-worker cache bumped to yesboss-shell-v10-premium-car-splash and includes the new vehicle artwork.
- [x] Latest validation run 160 passed JavaScript syntax, mirrored frontend, vehicle/photo checks, and PWA manifest/reference checks (commit d5cca408d562d6037280c510309b29eb60717629).
- [ ] Signed Android release workflow run 38 is rebuilding the APK with the new launch screen; wait for signing verification and artifact upload before replacing the previously supplied APK.
- [ ] Cloudflare production deploy remains blocked because repository Actions secrets CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID are missing.
- [ ] Supabase Auth leaked-password protection remains a Dashboard setting to enable.
- [ ] Live role-based tests and installation/upgrade test on the actual Vivo Android phone remain outstanding.
- [x] Reviewed seven app RPCs: anonymous execution is revoked; authenticated execution is limited to intended app endpoints; SECURITY DEFINER functions use an empty search_path and perform role/ownership checks. Supabase advisor still flags these seven authenticated-callable functions as warnings by design; do not remove their grants without replacing the app workflows.
- [x] Driver booking transition RPC restricts updates to the signed-in active driver’s own assigned booking and enforces assigned → accepted/rejected → arrived → guest_received → completed transitions.
- [x] Driver device request, Admin approval/revocation, active-driver restrictions, Admin-only driver activation, and Manager role grant functions were reviewed for role checks.


## Signed release build completed — 12 Dec 2026, 07:03 UTC

- [x] Premium-car-splash source commit d5cca408d562d6037280c510309b29eb60717629 passed the signed Android Release workflow (run 48944240948).
- [x] Release APK was signed and verified by apksigner: v1, v2, and v3 signatures verified true. Workflow uploaded artifact YESBOSS-Android-Signed-Release (artifact ID 16603752332; 2,876,653-byte ZIP; expires 11 Jan 2027).
- [x] APK extracted and confirmed as an Android package with APK Signing Block. Release APK SHA-256: 2f6b8616e69cd2c5dbb07efa785b240cfc1d7a39657aea692b5b4bc4ceb1e668.
- [x] Matching Debug APK workflow run 48944240945 also succeeded and uploaded YESBOSS-Android-Debug-APK (artifact ID 16603968009).
- [ ] Cloudflare Production deploy run 48944240960 failed at credential verification because CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID repository Actions secrets are missing; deployment step did not run.
- [ ] Supabase Auth leaked-password protection remains disabled and must be enabled in Dashboard by the project owner.
- [ ] Actual Vivo phone install/upgrade and runtime tests (login, splash, camera/photo upload, booking flow, rotation/offline) remain required before declaring production-ready.
- [ ] Seven authenticated SECURITY DEFINER RPC advisor warnings remain intentional app endpoints with role/ownership checks; do not revoke blindly. Twelve unused-index INFO findings were reviewed; keep potentially useful future indexes until real workload/usage data supports removal.

**Release note:** The new launch screen contains a locally bundled luxury sedan illustration, not a real vehicle photograph. The signed APK is ready for device acceptance testing; it is not yet proof of production deployment or complete acceptance.

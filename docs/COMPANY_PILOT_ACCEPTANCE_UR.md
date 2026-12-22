# YESBOSS Company Pilot — Acceptance Runbook

**Purpose:** execute one controlled, evidence-based pilot of the Android app with company-authorized users and genuine operational bookings. This runbook is not permission to write to production, send notifications, merge code, or publish a release.

## 1. Pilot entry conditions

Do not start a live booking test until every item below is true:

- [ ] Company Admin confirms the pilot window and approves the named test participants.
- [ ] An authorized Office/Admin account and an authorized Driver account are available.
- [ ] The driver profile is active and linked to an active vehicle.
- [ ] Vehicle class matches the booking; registration and insurance are valid for the booking date.
- [ ] A scheduled/confirmed driver shift covers the genuine booking pickup time.
- [ ] Driver has signed in on the approved Android device and notification permission is enabled.
- [ ] Company confirms that the selected booking is a real operational booking and authorizes its use for acceptance testing.
- [ ] The latest candidate APK version, source commit, and SHA-256 are recorded before installation.

**Current known blocker:** the latest read-only production snapshot recorded 1 active driver, 0 active vehicles, 0 upcoming scheduled/confirmed shifts, and 0 eligible driver/vehicle pairs. Until company Admin completes the required company records, fair dispatch cannot be accepted. Do not create placeholder records or synthetic bookings to bypass this.

## 2. Pilot execution sequence

Run in order. Record PASS, FAIL, or BLOCKED and attach a timestamped screenshot/log reference without exposing passwords, tokens, guest phone numbers, or other personal data.

| ID | Test | PASS condition | Result / evidence |
|---|---|---|---|
| P01 | Install candidate APK | Installs and launches on the approved Vivo device; app version/commit match the recorded candidate | |
| P02 | Cold start | Force-close/reopen and device restart return to a stable login/dashboard; no unexpected home-screen exit | |
| P03 | Office login | Approved Office account authenticates; dashboard opens and partial module failures are visible rather than crashing the app | |
| P04 | Driver login | Approved Driver account sees only its own assigned work and permitted driver functions | |
| P05 | Real booking intake | Office enters/imports the authorized genuine booking; required fields and passenger limit are validated; duplicate protection behaves correctly | |
| P06 | Dispatch eligibility | Only eligible driver/vehicle/shift candidates are offered; assignment result is visible to Office | |
| P07 | Driver notification | The assigned driver receives the correct booking notification; sound/vibration behavior matches device settings; no unrelated user receives it | |
| P08 | Driver lifecycle | Driver can perform only valid transitions: assigned → accepted/rejected → arrived → guest_received → completed; invalid/out-of-order transitions are blocked | |
| P09 | Office visibility | Office sees the same booking status and chronological activity after each driver action | |
| P10 | Booking details/navigation | Pickup/drop-off details open correctly; Google Maps/Waze links resolve to the intended destinations | |
| P11 | Vehicle photo | Authorized Admin saves and reopens a permitted vehicle image; failed upload does not leave an orphan vehicle row/object | |
| P12 | CSV exports | Daily schedule, business report, and expense CSV files open correctly; driver labels are readable; formula-like text is not executed by spreadsheet software | |
| P13 | Role isolation | Customer, Driver, Office, Manager, and Admin cannot access or mutate functions outside their granted permissions | |
| P14 | Recovery | Sign-out/sign-in, app relaunch, network interruption/recovery, and notification re-open do not corrupt booking state | |

## 3. Stop / rollback criteria

Stop the pilot immediately if any of these occurs:

- A booking is assigned to the wrong driver or vehicle.
- A notification reaches an unrelated account or contains another customer's data.
- A role can view or change records outside its authorization.
- A booking skips or reverses a lifecycle state.
- The app crashes, loses a booking update, or displays contradictory Office/Driver status.
- A vehicle/photo operation leaves an inconsistent record or exposes an image contrary to company policy.

Do not retry by creating another production booking. Preserve the booking reference and redacted evidence, notify the company Admin, and investigate before continuing.

## 4. Completion criteria

Stage 6 can be marked complete only when:

1. All applicable P01–P14 tests are PASS, with any non-applicable test explicitly justified by the company.
2. At least one genuine, company-authorized booking completes the full Office → Driver → Office lifecycle.
3. Driver notification routing and delivery are confirmed for that booking.
4. No unresolved critical/high-severity issue remains.
5. The company pilot owner accepts the evidence and authorizes progression to the signed Android release stage.

A successful CI run or debug APK build alone does **not** complete Stage 6.

## 5. Evidence record

- Pilot date/time (Dubai): 
- Company pilot owner:
- Approved Office account identifier (redacted):
- Approved Driver account identifier (redacted):
- Device / Android version:
- APK version:
- Source commit:
- APK SHA-256:
- Genuine booking reference (redacted):
- P01–P14 results:
- Blocking defects and follow-up commits:
- Company acceptance decision:

## 6. Safety boundary

This runbook intentionally does not create test bookings, change production data, trigger live notifications, change storage visibility, redeploy Edge Functions, merge PRs, access signing secrets, or publish to the Play Store. Each of those actions requires the appropriate company/user authorization.

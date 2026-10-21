# Product Requirements Document

**Product:** ClassERP · **Owner:** Class Representative · **Status:** Approved for build

## 1. Summary
ClassERP replaces manual roll-calls with a secure, real-time, passkey-based attendance system for one university class. It is optimised for situations where no teacher is present (events, auditorium sessions) and the CR must produce a trustworthy record for faculty.

## 2. Goals and non-goals
**Goals**
1. A CR can start a session in ≤ 10 seconds.
2. A student can mark attendance in ≤ 15 seconds from opening the app.
3. The CR sees every mark live (< 2 s) and can correct errors with a full audit trail.
4. Faculty receive a clean, complete, correctly sorted PDF.
5. Identical look, feel and behaviour on web and mobile, in light and dark mode.

**Non-goals (v1):** multiple classes/tenants, teacher accounts, GPS/biometrics, email password reset, push notifications.

## 3. Personas
| Persona | Needs |
|---|---|
| **CR** (2 accounts, also class members) | Start fast from phone, monitor on laptop, fix mistakes (dead phone), resume for latecomers, hand a PDF to faculty, see who hasn't onboarded, keep past exports. |
| **Student** (51) | Mark quickly without friction, get unmistakable confirmation, check own history. |

## 4. Functional requirements
See `WORKFLOW.md` for the end-to-end sequence and rules.

### 4.1 Authentication and onboarding
- FR-1 Login with ERP ID + password (mapped internally to a pseudo-email). Accounts are created from `students.csv` (`erp_id, name, father_name, contact, role`).
- FR-2 First login forces a password change (default = ERP ID). Min 8 chars, must differ from ERP ID.
- FR-3 Then forces **Complete profile**: shows locked Name, **Class roll number** (1…53) and ERP ID; editable Father's name and Mobile (pre-filled); **required University/exam roll number** (unique); optional personal email; mandatory "details match university documents" checkbox.
- FR-4 Until both steps are done the user cannot reach a dashboard, and the database rejects marking (enforced server-side).
- FR-5 Each user has an onboarding status: **Not logged in → Profile pending → Active**, plus `last_seen`.

### 4.2 Session management (CR)
- FR-6 **Start Session** tab lists the **7 subjects**; choosing one starts a session with a random 6-digit passkey and a **15-minute** timer, then opens the Live Session screen.
- FR-7 Only **one live session** at a time (database-enforced); any CR may control it.
- FR-8 **End** any time. **Resume** an ended session if it ended within 24 h: fresh **10-minute** window, **new passkey**; students already present stay present; marks made after a resume are tagged **Late**.
- FR-9 **Extend +5 min** any number of times, total length capped at 60 min.
- FR-10 Passkey shown huge and monospace with Copy and a full-screen **Present on screen** mode.

### 4.3 Attendance marking (student)
- FR-11 Live session card with countdown from **server time**; the card appears in realtime when a session starts (optional push notification, Phase 8).
- FR-12 6-digit passkey entry (numeric keypad, auto-submit). Result states: success, wrong code (attempts left), locked, session ended, already marked, profile incomplete, revoked by CR, offline.
- FR-13 Max **5 wrong attempts** per student per session; CR sees locked students.
- FR-14 After a session ends, unmarked students are **ABSENT**.
- FR-15 CRs can also mark themselves via **My attendance** (same flow as a student).

### 4.4 Student dashboard
- FR-16 Home: live-session card, overall attendance ring, **per-subject** bars (≥75% green, 60–74% amber, <60% red), shortage hint ("attend the next N sessions to reach 75%"), recent sessions.
- FR-17 **Session history**: every held session with the student's own status (**Present / Absent / Late**), time marked, subject and date; filters by status, subject, month.
- FR-18 **Session detail**: my status, when/how marked ("Updated by CR" if overridden), class totals (no other students' names).
- FR-19 Profile and theme settings.

### 4.5 CR dashboard
- FR-20 **Dashboard:** live-session banner with quick actions, KPIs (sessions this week, class average, students active, profiles pending), "needs attention" alerts, recent sessions.
- FR-21 **Live board:** Present / Absent tabs with counts and progress, search by name/ERP ID/roll, realtime updates, activity feed.
- FR-22 **Manual override** on every row (Mark Present / Mark Absent) with confirmation, optional note, undo toast; every override is written to `audit_log`. Works on live **and** past sessions.
- FR-23 **Sessions history:** list/filter all sessions; open, edit, resume (if eligible), export.
- FR-24 **Students directory:** all 53 users with class roll, name, ERP ID, **status chip** (Not logged in / Profile pending / Active), last seen, attendance %; filters; **Student detail** (profile fields, exam roll no, call/WhatsApp, per-subject %, session list, override); **Reset password** (back to ERP ID, forced change).
- FR-25 **Exports library:** every generated PDF/CSV is saved and listed (session, time, columns, scope, size) for re-download or sharing.
- FR-26 **Analytics:** class average, subject averages, trend over time, lowest/most consistent students.

### 4.6 Export
- FR-27 Server-generated PDF (A4) with header (subject, date/time, CR name, counts), column picker (Class roll, ERP ID, Name, Exam roll no, Father's name, Contact, Email, Status, Signature), scope (Present only / All with status).
- FR-28 Auto-pagination with repeated header and "Page X of Y"; no truncation (font shrinks 10 → 5 pt, then wraps); sorted by class roll (`serial_no`).
- FR-29 CSV data export of the same selection.
- FR-30 Every export is stored (private storage) and recorded in the Exports library.

## 5. Non-functional requirements
| Area | Requirement |
|---|---|
| Performance | 53 concurrent marks complete in < 3 s (p95). Live board latency < 2 s. |
| Security | RLS on every table; passkey never readable by students; all writes through validated RPCs. See `SECURITY.md`. |
| Reliability | Idempotent marking; no double rows under concurrent taps. |
| Accessibility | WCAG 2.1 AA contrast in both themes, 44 px touch targets, screen-reader labels, status never conveyed by colour alone. |
| Theming | Light, Dark, and System; persisted per device; no flash on load. |
| Portability | Android APK; iOS via installable PWA; responsive web 360 px → 1920 px. |
| Privacy | Student PII only visible to the CR and the student themself; seed CSV never committed. |

## 6. Success metrics
- ≥ 95% of class marks within the first 3 minutes of a session.
- Zero duplicate attendance rows.
- CR override rate < 5% of marks.
- PDF generation < 3 s for 53 rows.

## 7. Resolved ambiguities from the original draft
| Issue | Decision |
|---|---|
| Class size 53 vs 55 users | Class = **53 people: 51 students + 2 CRs**. CRs are class members, so they appear on the roster, mark attendance like everyone else, and count in analytics. Class size is computed from active users, never hard-coded. |
| Timer values inconsistent | Start 15 / resume 10 / extend +5. |
| Passkey visible to students | Fixed: stored in `session_secrets`, checked server-side. |
| iOS strategy | PWA from the web app. |

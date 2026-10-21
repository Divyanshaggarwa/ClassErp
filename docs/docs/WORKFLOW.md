# Master Workflow

The single source of truth for **what happens, in what order, for whom**. Screens are specified in `UX_FLOWS.md`; data in `DATABASE.md`; ready-to-paste UI prompts in `stitch/`.

## 1. Actors
| Actor | Count | Notes |
|---|---|---|
| Student | 51 | Marks own attendance, views own history |
| CR | 2 | Class members **and** admins. Runs sessions, manages students, exports. Can also open **My attendance** to see/mark their own like a student |
| System | – | Enforces timers, passkeys, limits, audit (database) |

Identity data comes from `students.csv` (`erp_id, name, father_name, contact, role`). **Class roll number** (1…53) = `serial_no`, assigned at seeding in CSV order. **University/exam roll number** is entered by each user at first login.

## 2. The sequence

### A. Setup (once, by the CR/admin)
1. Prepare `students.csv` and the 7 subjects.
2. Run the seed script → 53 accounts exist, default password = ERP ID, status **Not logged in**.
3. Share the web link, Android APK and iOS PWA steps with the class.

### B. First login (every student and CR)
```
Login (ERP ID + default password)
  → Change password (forced)            status: Not logged in → Profile pending
  → Complete profile (forced)           status: Profile pending → Active
  → Dashboard (Student or CR by role)
```
**Complete profile screen shows:**
| Field | Source | Editable |
|---|---|---|
| Full name | CSV | No (locked) |
| Class roll number | seeded (1, 2, 3…) | No (locked) |
| ERP ID | CSV | No (locked) |
| Father's name | CSV | Yes (to correct typos) |
| Mobile number | CSV | Yes |
| **University / exam roll number** | – | **Required, entered by user** |
| Personal email | – | Optional |
| Disclaimer checkbox | – | Required ("details match my university documents") |

Until both steps are done the user cannot reach the dashboard, and the database refuses `mark_attendance` (not just the UI).

### C. CR runs a session
1. **Start Session** tab shows the **7 subject cards**. CR taps a subject → confirmation sheet ("15 minutes · passkey auto-generated") → **Start**.
2. **Live Session** screen opens automatically:
   - Large passkey + countdown ring + LIVE chip.
   - Controls: **+5 min**, **End**, **Present on screen** (projector mode).
   - Tabs **Present (n)** / **Absent (n)** updating in realtime, search, activity feed.
   - Per-row **manual override** (Mark Present / Mark Absent, optional note, undo toast).
3. Students see a **live session card** on their dashboard the moment it starts (and an optional push notification, Phase 8).
4. Session ends by **End** or when the timer hits zero.

### D. Student marks attendance
```
Dashboard → live card → Enter 6-digit passkey → auto-submit → PRESENT (green) 
```
Failures: wrong code (attempts left), locked after 5, session ended, profile incomplete, offline. Latecomers: see D2.

### D2. Late students and resume
- CR opens the ended session → **Resume** (only if it ended within the last 24 h and no other session is live).
- Resume gives a **fresh 10-minute window and a new passkey**; students already present stay present.
- Anyone marking in a resumed window is tagged **Late** (visible in board, history, PDF status column optionally).
- CR can **+5 min** repeatedly (total session length capped at 60 min).
- Older sessions are corrected only by **manual override** (no timer needed).

### E. After the session
1. **Ended summary:** present/absent counts, Resume, Export PDF, Download data (CSV).
2. Export is generated server-side, **saved to the Exports library** and downloadable again any time.
3. Session appears in **Sessions history** with attendance %.

### F. Ongoing use
| Student | CR |
|---|---|
| Dashboard: live card, overall %, per-subject %, "sessions needed to reach 75%" | Dashboard: live banner, KPIs, alerts (not logged in, low attendance) |
| Session history with **my Present/Absent/Late** per session | Sessions history (open, edit, resume, export) |
| Session detail (subject, time, when I marked) | **Students** directory: login/profile status, attendance %, details |
| Profile, theme, sign out | **Exports** library (PDFs + data), Analytics, Settings |
| | **My attendance** (CR as student) |

## 3. State machines
**Onboarding status** (derived, shown as a chip in the Students directory)
```
Not logged in  → (password changed) →  Profile pending  → (profile saved) →  Active
(first_login_at null)                  (must_change=false)                   (profile_completed)
```
**Session**
```
Live ──End / timer expiry──▶ Ended ──Resume (≤24h, 10 min, new passkey)──▶ Live
 └──+5 min (cap 60 min total)──┘
```
**Attendance (per student per session)**
```
Absent (no row) ─marks / CR override─▶ Present ─CR override─▶ Absent (revoked)
Present carries a tag: Self | CR override | Late (resume round ≥ 1)
```

## 4. Business rules
| Rule | Value |
|---|---|
| Passkey | 6 random digits, regenerated on start and resume |
| Initial window | 15 min · Resume 10 min · Extend +5 min (max total 60 min) |
| Live sessions at once | 1 (any CR can control it) |
| Wrong attempts | 5 per student per session, then locked (CR can override) |
| Resume eligibility | Ended ≤ 24 h ago, nobody else live |
| Overrides | CR only, any session, always audited, optional note |
| Password reset | CR resets to ERP ID from Student detail; user is forced through B again |
| Attendance % | present sessions ÷ held sessions (per subject and overall) |
| Shortage warning | < 75% amber/red; "sessions needed" = `max(0, 3·held − 4·present)` if attending all next sessions |

## 5. Features by priority
**MVP:** onboarding, start/end/resume/extend, passkey marking, live board + override, student history, CR history, students directory (status), PDF export + library, light/dark.
**Plus (build after MVP is stable):** analytics trends, CSV data export, push notification on session start, "Remind absent students", activity feed, present-on-screen mode, student streak, bulk CSV re-import.

## 6. Edge cases
| Situation | Handling |
|---|---|
| Student phone dead / no internet | CR override |
| Student forgot password | CR "Reset password" (→ ERP ID, forced change) |
| Two CRs act at once | Last write wins; both see realtime state; audit shows who did what |
| Session expires while typing code | Result: "Session ended"; CR can resume |
| Student marked absent by CR tries to re-mark | `REVOKED_BY_CR` message, talk to CR |
| Clock skew on student device | Countdown uses server time offset |
| Same exam roll no entered twice | Rejected (unique); message tells them to check |
| CR also needs to be marked | CR opens **My attendance** and enters the passkey like a student |

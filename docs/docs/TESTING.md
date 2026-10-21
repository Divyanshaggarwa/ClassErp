# Testing Strategy

## 1. Pyramid
| Layer | Tool | Scope |
|---|---|---|
| Unit | Vitest | `packages/shared` (timer maths, error map, routing decision, percent calc) |
| Database | pgTAP or SQL tests via Supabase CLI | RLS and RPC behaviour |
| Component | Testing Library (web), RN Testing Library (mobile) | PasskeyInput, StatusBadge, TimerRing |
| E2E web | Playwright | Core flows in light and dark |
| E2E mobile | Maestro | Login → mark → result on Android |
| Load | k6 or a Node script | 53 concurrent `mark_attendance` calls |

## 2. Must-pass database tests
1. Unauthenticated: 0 rows from every table.
2. Student cannot SELECT `session_secrets`, other users' rows, `audit_log`.
3. Student cannot INSERT/UPDATE `attendance` directly.
4. `mark_attendance`: correct code succeeds; wrong code decrements attempts; 6th try → `LOCKED`; expired session → `SESSION_ENDED`; double call is idempotent; revoked row → `REVOKED_BY_CR`.
5. Second `start_session` ends the first (never two live sessions).
6. `resume_session` rotates passkey and sets a 10-minute window.
7. `cr_set_attendance` writes `audit_log`.
8. Student with `must_change_password = true` cannot mark.
9. `complete_profile` rejects a duplicate exam roll number and never changes name/class roll/ERP ID.
10. `resume_session` rejects sessions ended > 24 h ago and when another session is live; marks after resume have `resume_round ≥ 1`.
11. `student_directory` returns correct onboarding status for the three states; students cannot call it.
12. Non-CR cannot read `session_exports` or request export downloads or password resets.

## 3. E2E scenarios (run in light and dark)
- First login → change password → profile → home.
- CR starts session; student marks; board updates < 2 s.
- CR overrides and undoes; audit row exists.
- Session expires: student card flips to ended; ABSENT shown.
- PDF: 53 rows, sorted, no truncation, multi-page header repeats.
- Offline banner and recovery.
- Resume flow: student marks late after resume → Late chip in board, history and PDF.
- Students directory reflects Not logged in → Profile pending → Active as a test user onboards.
- Exports library: generate → appears → re-download works; CSV matches PDF rows.
- CR password reset forces the student back through onboarding.

## 4. Visual and accessibility checks
- Screenshot every screen in both themes at 360, 768, 1280 px.
- axe (web) with zero serious violations; manual VoiceOver/TalkBack pass on Login, Passkey, Live Board.
- Contrast script passes for all tokens.

## 5. Pre-release checklist
- [ ] All DB tests green · [ ] Playwright + Maestro green · [ ] Load test p95 < 3 s
- [ ] Dark/light parity reviewed on web and Android
- [ ] APK installs on 3 different Android versions
- [ ] iOS Safari PWA install and mark attendance verified
- [ ] Seed with real roster in a staging project and dry-run with 5 students

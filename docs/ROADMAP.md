# ClassERP Roadmap

Build in order. **Do not start a phase until the previous Definition of Done (DoD) is met.**
**Dual-platform rule:** every user-facing feature ships on web **and** mobile, in light **and** dark, before the phase closes.
Sequence and rules are defined in `docs/WORKFLOW.md`.

| Phase | Focus | Outcome |
|---|---|---|
| 0 | Foundation | Monorepo compiles |
| 1 | Database & security | Locked-down schema, RPCs, seed (53 users, 7 subjects) |
| 2 | UI design (Stitch) & design system | Approved screens, tokens, component library |
| 3 | Auth & onboarding | Login → password → profile → dashboard |
| 4 | CR sessions | Start (7 subjects) / end / resume / extend |
| 5 | Student dashboard & marking | Live card, passkey, history, subject stats |
| 6 | Live board | Realtime Present/Absent, override, audit |
| 7 | Exports | PDF/CSV, stored, Exports library |
| 8 | Directory, history, analytics (+ optional push) | Students directory, CR history, analytics |
| 9 | Hardening & QA | Tests, a11y, load |
| 10 | Release | Vercel, APK, PWA, rollout |

---
## Phase 0 — Foundation
- npm workspaces: `apps/web`, `apps/mobile`, `packages/shared`, `packages/design-tokens`.
- TypeScript strict, ESLint, Prettier, GitHub Actions; Next.js `transpilePackages`; Expo Metro `watchFolders`.
- Supabase project + CLI linked; `.env.example` files; `.gitignore` includes `scripts/students.csv`.
**DoD:** both apps render a page importing from `packages/shared`.

## Phase 1 — Database, RLS, RPC, Seed
- Migrations for every table in `DATABASE.md` (incl. `session_exports`, `push_tokens`, onboarding view), RLS default-deny, private `exports` bucket.
- RPCs for sessions, marking, overrides, profile, history, stats, directory, exports list; `pg_cron` expiry; realtime publication.
- `scripts/seed.ts` from `students.csv` (`erp_id,name,father_name,contact,role`) + `subjects.json` (7).
**DoD:** unauthenticated reads return 0 rows; students can't read passkeys or write attendance; seed creates 53 users (51 students + 2 CRs) with `serial_no` 1–53 and 7 subjects; DB tests 1–12 pass.

## Phase 2 — UI Design and Design System
- Generate all screens with **Google Stitch** using `docs/stitch/` (Tier 1 first), light + dark, mobile + web; review with the consistency checklist; save exports/links in `docs/stitch/` notes.
- Implement `design-tokens` preset (Tailwind + NativeWind), theme provider (Light/Dark/System, no flash), primitives (Button, Input, Card, Chip, Tabs, Sheet/Dialog, Toast, Skeleton, EmptyState, TimerRing, PasskeyInput, ProgressBar).
- Component gallery screen on both platforms.
**DoD:** gallery identical in look on web and Android in both themes; contrast script passes; Tier 1 designs approved.

## Phase 3 — Authentication & Onboarding
- ERP-ID login; web middleware and mobile guards using shared routing; `first_login_at`, `last_seen_at`.
- Change-password (rules + strength meter) → Complete profile (locked name/class roll/ERP ID; father's name, mobile; required exam roll no; optional email; disclaimer).
**DoD:** a seeded user goes Not logged in → Profile pending → Active across both platforms; skipping steps is impossible; duplicate exam roll rejected; CR/Student land on the right dashboard.

## Phase 4 — CR Sessions
- CR Dashboard shell with live banner; **Start Session** (7 cards); Live Session header (passkey, timer from server time, present-on-screen).
- End, Resume (≤ 24 h, 10 min, new passkey), Extend (+5, cap 60); single-live-session UX.
**DoD:** start on laptop, end, resume from phone; timers match within 1 s; no overlapping sessions.

## Phase 5 — Student Dashboard & Marking
- Student Home (live card, overall %, per-subject bars, shortage hint, recent sessions); Enter passkey with all result states; **History** and **Session detail** with Present/Absent/Late; Profile & settings.
- CR **My attendance** entry point.
**DoD:** student marks on mobile → PRESENT; wrong codes show attempts left; 6th wrong try locks; history shows correct status for every seeded session.

## Phase 6 — Live Board
- Realtime subscription → query cache, polling fallback; Present/Absent tabs, counts, search, activity feed, Late/CR/Locked chips.
- Override with confirmation, note, undo; audit writes; works on past sessions too.
**DoD:** update appears < 2 s without refresh; overrides flip status on all devices; audit rows verified.

## Phase 7 — Exports
- Authorised export route (PDF + CSV), column allow-list, scope, pagination, auto-shrink; upload to private bucket + `session_exports`.
- Export builder; **Exports library** with download/share/regenerate.
**DoD:** all-columns PDF for 53 users sorted by class roll, nothing overlaps or truncates; export appears in the library and re-downloads; non-CR gets 403.

## Phase 8 — Directory, History, Analytics (+ optional notifications)
- **Students directory** (status chips, filters, detail, call/WhatsApp, Reset password route); CR Sessions history and Session detail (Attendance / Exports / Audit); Analytics.
- Optional: push "session started", "Remind absent students".
**DoD:** directory status matches reality for test users; numbers match SQL ground truth; reset password forces onboarding again.

## Phase 9 — Hardening & QA
Playwright + Maestro suites, load test (53 concurrent marks), axe checks, screenshots in both themes, security checklist. **DoD:** `docs/TESTING.md` §5 passes.

## Phase 10 — Release
Production Supabase, Vercel, EAS APK, PWA manifest, class announcement. **DoD:** all 53 can access via APK or web link; CR completes a real session and exports the PDF.

---
## Backlog
Multi-class support · CSV re-import UI · date-range reports · Hindi localisation · biometric app lock · parallel live sessions (if ever needed).

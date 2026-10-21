# Security and Anti-Proxy Controls

## 1. Threat model
| Threat | Example | Control |
|---|---|---|
| Proxy attendance | Friend marks for an absent student | Short window, live CR monitoring, per-student attempts, audit trail |
| Passkey leakage via API | Student reads code from network tab | Passkey in `session_secrets` (CR-only RLS), validated in RPC |
| Brute force | Trying all 1,000,000 codes | 5 wrong attempts → locked for that session |
| Privilege escalation | Student calls CR RPC or edits own role | `is_cr()` check inside every RPC; no direct table writes; `role` not updatable |
| Data leak | Student reads others' PII | RLS: students see only their own `users` and `attendance` rows |
| Key exposure | Service key shipped to client | `SUPABASE_SERVICE_ROLE_KEY` only in Vercel server env |
| Unauthorised PDF | Student hits export URL | Route verifies JWT and `role = 'cr'` before using service role |
| CR abuse | Silent edits | Every override and session action written to `audit_log` |
| Export leakage | Guessing a PDF URL | Private bucket, no public URLs, 60 s signed URLs issued only to CRs |
| Mass password reset abuse | Non-CR calls reset route | Route verifies JWT + `role = 'cr'`, logs `password_reset` |
| Weak initial password | Default = ERP ID | Forced change before any action (enforced in RPC), min 8 chars, not equal to ERP ID |

## 2. Authentication
- Supabase Auth (JWT). Login identifier `<erp_id>@<ERP_EMAIL_DOMAIN>` built in one shared helper; email confirmation disabled.
- Verify in dev that the chosen domain is accepted by Supabase's email validation; keep it in a single constant.
- Password reset is manual via CR/Supabase dashboard (no real inbox behind pseudo-emails).
- Web sessions via httpOnly cookies (`@supabase/ssr`); mobile tokens in `expo-secure-store`.

## 3. Authorisation
- RLS on every table, default deny; see `DATABASE.md`.
- All mutations are RPCs with `security definer` and explicit `set search_path = public`.
- Every RPC begins with a role/ownership check and returns stable error codes.

## 4. Secrets
| Secret | Where | Never |
|---|---|---|
| `SUPABASE_SERVICE_ROLE_KEY` | Vercel env (server), seed script locally | Client bundles, mobile app, git |
| anon key | Client | – (safe because of RLS) |
| `students.csv` | Local only, gitignored | Repository, chat, screenshots |

Enable GitHub secret scanning and add `.env*`, `scripts/students.csv` to `.gitignore`.

## 5. Anti-proxy measures
1. **Random 6-digit passkey**, regenerated on every start and resume.
2. **15-minute window** (10 on resume), server-enforced.
3. **Attempt limit** (5/student/session).
4. **Live monitoring** by CR with search and instant override.
5. **Unique constraint** `(session_id, student_id)`.
6. **Audit log** for disputes.
7. Optional, best-effort: show the passkey only on the projector/board rather than in chat. Device fingerprinting is *not* used (spoofable, privacy cost).

## 6. Privacy
- Collect only what faculty needs (roll no, father's name, contact, email).
- PII visible to the CR and the owner only; exports are generated on demand, not stored.
- Retention: keep data for the academic year; provide a `scripts/reset.ts` to wipe.

## 7. Hardening checklist
- [ ] RLS enabled on all tables; verified with an unauthenticated and a student token (returns 0 rows / denied)
- [ ] `revoke insert, update, delete` on tables for `authenticated`
- [ ] Rate limit on login (Supabase Auth settings)
- [ ] CORS / allowed redirect URLs limited to the production domain
- [ ] Security headers on web (`X-Content-Type-Options`, `Referrer-Policy`, CSP)
- [ ] Dependency audit (`npm audit`) before release

## 8. Exports storage
Exports contain PII (names, contacts). Bucket `exports` is private; only the server route writes; reads are via signed URLs after a CR check. Delete exports at semester end (`scripts/reset.ts` also clears the bucket).

## 9. Student visibility
Students see only their own records and anonymous class totals per session (counts, never other students' names).

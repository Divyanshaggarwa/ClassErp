# System Architecture

## 1. Overview
ClassERP is a serverless, real-time system. Both clients talk **directly to Supabase** for reads and realtime, and call **database RPC functions** for every state-changing action. The only custom server code is the PDF export route.

```text
┌──────────────────────┐     ┌───────────────────────┐
│ Next.js Web (Vercel) │     │ Expo Mobile (Android) │
│ CR + Student + PWA   │     │ CR + Student          │
└──────────┬───────────┘     └───────────┬───────────┘
           │  supabase-js (anon key + user JWT)
           │  reads · realtime · rpc()
           ▼                             ▼
   ┌────────────────────────────────────────────────┐
   │                   SUPABASE                     │
   │  Auth (JWT) · Postgres + RLS · RPC functions   │
   │  Realtime (postgres_changes) · pg_cron         │
   └────────────────────────────────────────────────┘
           ▲
           │ service_role (server only)
   ┌───────┴──────────────────────────┐
   │ Next.js route handler            │
   │ GET /api/sessions/[id]/export    │  → pdf-lib → application/pdf
   └──────────────────────────────────┘
```

## 2. Key principles
1. **The database is the authority.** Timers, passkey validation, one-live-session, rate limits and role checks are enforced in Postgres, never only in the UI.
2. **Clients never write attendance directly.** All writes go through `SECURITY DEFINER` RPCs (see `DATABASE.md`).
3. **Server time is truth.** Clients compute countdowns from `expires_at` plus a measured clock offset.
4. **One design system, one shared domain layer.** UI parity comes from shared tokens and shared types, not copy-paste.

## 3. Monorepo
```text
packages/shared          Types (generated from DB), Zod schemas, error map, supabase client factory,
                         domain helpers (formatTimer, attendancePercent, passkey regex)
packages/design-tokens   Tailwind preset + CSS variable maps (light/dark) used by web and mobile
apps/web                 Next.js App Router, Tailwind, shadcn/ui, next-themes, TanStack Query
apps/mobile              Expo Router, NativeWind, TanStack Query, expo-secure-store
supabase/migrations      Versioned SQL: schema, RLS, RPCs, cron
```
Tooling: npm workspaces, TypeScript strict, ESLint + Prettier, Vitest (shared), Playwright (web e2e), Maestro (mobile e2e), Supabase CLI (migrations + type generation: `npm run db:types`).

## 4. Client data layer
- **TanStack Query** on both platforms for caching, retries, optimistic updates.
- **Realtime subscriptions** update the query cache (no manual state arrays).
- Auth: web uses `@supabase/ssr` (cookies + middleware); mobile uses `supabase-js` with `expo-secure-store` storage adapter.
- Role routing: web middleware + mobile route guards read `users.role`, `must_change_password`, `profile_completed` and redirect via the same decision function in `packages/shared/routing.ts`.

## 5. Realtime
| Channel | Subscriber | Source | Purpose |
|---|---|---|---|
| `attendance:session=<id>` | CR | `postgres_changes` on `attendance` filtered by `session_id` | Live Board |
| `sessions` | everyone | `postgres_changes` on `sessions` | Show/hide live card, end/extend/resume |
| `my-attendance` | Student | `attendance` filtered by `student_id=<uid>` | Instant PRESENT badge (also revocations) |

Flow: Student submits → `rpc('mark_attendance')` → row inserted → Realtime event → CR cache updated → row animates from Absent to Present. A 20-second **polling fallback** (refetch on focus/reconnect) covers dropped sockets.

## 6. Session lifecycle
```text
          start_session            end_session / expiry
  (none) ───────────────▶ LIVE ─────────────────────────▶ ENDED
                           ▲  extend_session(+5)             │
                           └──── resume_session (10 min, new passkey)
```
- Effective *live* = `status = 'live' AND expires_at > now()`.
- Expired sessions are flipped to `ended` lazily by RPCs and every minute by `pg_cron`.

## 7. PDF export
1. CR taps **Export** → picks columns/filter.
2. Client calls `GET /api/sessions/:id/export?cols=serial,name,erp&scope=all` with `Authorization: Bearer <JWT>`.
3. Route verifies the JWT, loads the caller's profile and **rejects non-CR users (403)**.
4. Columns are validated against an allow-list (no arbitrary field access).
5. Route uses `service_role` to read the roster + attendance, sorted by `serial_no`.
6. `pdf-lib` renders: header block, table with computed column widths, `drawTextSafely` (10 pt → 5 pt, then wrap), automatic new page when `y < 60` with the header redrawn, footer "Page X of Y".
7. The file is uploaded to the private Storage bucket `exports` and recorded in `session_exports` (so it appears in the **Exports library** forever).
8. Response `application/pdf`, `Content-Disposition: attachment`, `X-Export-Id`.
9. Web downloads; mobile saves via `expo-file-system` and opens `expo-sharing`. Re-downloads use short-lived signed URLs.

**Other server routes:** `POST /api/admin/students/[id]/reset-password` (CR only, service role) and `GET /api/exports/...`. **Optional:** a Supabase Edge Function for push notifications (Phase 8).

## 8. Platform strategy
(See also `WORKFLOW.md` for roles and states.)
| Platform | Delivery |
|---|---|
| Laptop | Vercel web app (CR primary) |
| Android | EAS-built APK shared via link |
| iOS | Web app installed as **PWA** (manifest, icons, `display: standalone`) |

## 9. Observability
Supabase logs + Vercel logs; Sentry (optional) on web and mobile; `audit_log` for business-critical actions.

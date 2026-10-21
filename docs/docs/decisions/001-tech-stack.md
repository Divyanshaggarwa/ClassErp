# ADR 001: Technology Stack

**Status:** Accepted (revised) · **Date:** 2026-10-20

## Context
Cross-platform attendance for 53 users (51 students + 2 CRs). The developer knows Vercel and Supabase; mobile must be sideloadable without store approval; web and mobile must look the same.

## Decision
| Concern | Choice |
|---|---|
| Web | Next.js (App Router) + Tailwind + shadcn/ui |
| Mobile | Expo (React Native) + Expo Router + NativeWind |
| Backend | Supabase (Postgres, RLS, Auth, Realtime, pg_cron) |
| Data fetching | TanStack Query |
| Validation | Zod (shared) |
| PDF | `pdf-lib` in a Next.js route |
| Monorepo | npm workspaces |

## Rationale
- Supabase gives auth, realtime and database-level security with no custom backend.
- Tailwind + NativeWind lets both apps share one token preset (ADR 007).
- TanStack Query unifies caching and realtime updates across platforms.

## Consequences
- Two UI codebases, one shared domain and token layer.
- Pin exact versions of Next.js, Expo SDK and NativeWind; upgrade deliberately.

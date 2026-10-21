# ClassERP

**Fast, secure, passkey-based attendance for a university class.**
Built for a Class Representative (CR) who needs to take attendance in under a minute, without a teacher, in a crowded auditorium.

| | |
|---|---|
| **Web** | Next.js (App Router) — laptop for CRs, installable PWA for iOS students |
| **Mobile** | Expo (React Native) — Android APK for students and CRs |
| **Backend** | Supabase — PostgreSQL + Row Level Security, Auth, Realtime |
| **Design** | One design system, light + dark, identical on web and mobile |

---

## What it does
**Everyone:** first login → forced password change → complete profile (name, class roll, father's name, mobile, university roll no) → dashboard.

**Student**
- Live-session card the moment a session starts; enter the 6-digit passkey → **PRESENT**.
- Dashboard with overall and per-subject attendance, shortage hints, and a full **session history** showing Present / Absent / Late for every session.

**CR** (2 CRs, also class members)
- **Start Session** from 7 subject cards → **Live Board** (Present / Absent tabs, realtime) with **manual override**.
- **End, Resume (latecomers), Extend +5 min.**
- **Students** directory: who has logged in, who has completed their profile, attendance %, reset password.
- **History** of all sessions, **Exports** library of every previous PDF/CSV, analytics.
- **My attendance** to mark themselves like a student.

## Documentation map

| Document | Purpose |
|---|---|
| [`docs/PRD.md`](docs/PRD.md) | Product goals, personas, requirements, success metrics |
| [`docs/WORKFLOW.md`](docs/WORKFLOW.md) | **Start here.** End-to-end sequence, states, rules |
| [`docs/UX_FLOWS.md`](docs/UX_FLOWS.md) | Every screen, state and navigation (web + mobile) |
| [`docs/stitch/`](docs/stitch) | Paste-ready Google Stitch prompts for all screens (light + dark) |
| [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md) | Tokens, typography, components, light/dark rules |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | System design, monorepo, realtime, PDF flow |
| [`docs/DATABASE.md`](docs/DATABASE.md) | Schema, RLS, RPC functions (copy-paste SQL) |
| [`docs/API.md`](docs/API.md) | RPC contracts, export endpoint, realtime channels |
| [`docs/SECURITY.md`](docs/SECURITY.md) | Threat model and anti-proxy controls |
| [`docs/TESTING.md`](docs/TESTING.md) | Test strategy and release checklist |
| [`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md) | Local setup, scripts, troubleshooting |
| [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) | Vercel, Supabase, EAS APK, PWA |
| [`docs/LEARNING.md`](docs/LEARNING.md) | Concept tracker for the developer |
| [`docs/decisions/`](docs/decisions) | Architecture Decision Records (ADR 001–007) |
| [`ROADMAP.md`](ROADMAP.md) | Phased build plan with Definitions of Done |
| [`CHANGELOG.md`](CHANGELOG.md) | Release history |

## Repository layout

```text
classerp/
├── apps/
│   ├── web/              # Next.js — CR dashboard, student portal, PDF route
│   └── mobile/           # Expo Router — both roles
├── packages/
│   ├── shared/           # Types, Zod schemas, Supabase client factory, domain logic
│   └── design-tokens/    # Colors, spacing, radii → Tailwind preset used by web AND mobile
├── supabase/
│   ├── migrations/       # SQL schema, RLS, RPC functions (source of truth)
│   └── config.toml
├── scripts/              # seed.ts, reset.ts (never commit real student data)
├── docs/
└── ROADMAP.md
```

## Quick start

```bash
git clone <repo> && cd classerp
npm install
cp apps/web/.env.example apps/web/.env.local        # fill in Supabase keys
cp apps/mobile/.env.example apps/mobile/.env
npx supabase db push                                 # apply migrations
npm run seed                                         # needs scripts/students.csv (gitignored)
npm run dev:web      # http://localhost:3000
npm run dev:mobile   # scan QR with Expo Go
```

Full instructions: [`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md).

## Status

Pre-release (`0.1.0`). Follow [`ROADMAP.md`](ROADMAP.md): do not start a phase until the previous Definition of Done is met.

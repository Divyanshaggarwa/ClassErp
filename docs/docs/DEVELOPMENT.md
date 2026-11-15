# Local Development

## 1. Prerequisites
- Node.js 20 LTS or newer, npm 10+
- Supabase CLI (`npm i -D supabase` is already a dev dependency) and Docker (optional, for local Supabase)
- A Supabase project (cloud) **or** `npx supabase start` for fully local
- Expo Go on an Android/iOS device, or an Android emulator
- Git

## 2. Environment variables
`apps/web/.env.local`
```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=        # server only, never prefix with NEXT_PUBLIC_
NEXT_PUBLIC_ERP_EMAIL_DOMAIN=erp.classerp.dev
```
`apps/mobile/.env`
```env
EXPO_PUBLIC_SUPABASE_URL=
EXPO_PUBLIC_SUPABASE_ANON_KEY=
EXPO_PUBLIC_API_BASE_URL=http://<your-LAN-ip>:3000   # for PDF export in dev
EXPO_PUBLIC_ERP_EMAIL_DOMAIN=erp.classerp.dev
```
Root `.env` (scripts only): `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`.
Commit `.env.example` files, never real values.

## 3. Install and run
```bash
cd apps\mobile
npm ci
npx expo start --go
```
Scan the QR code with Expo Go on a device connected to the same network. For local Supabase:
```bash
cd ..\..
npx supabase link --project-ref <ref>
npx supabase db push            # applies supabase/migrations
npm run db:types                # regenerates packages/shared/src/database.types.ts
npm run seed                    # reads scripts/students.csv (gitignored)
npm run dev:web                 # http://localhost:3000
```

## 4. Scripts
| Script | What it does |
|---|---|
| `npm run dev:web` | Start the web app |
| `npx expo start --go` (from `apps\mobile`) | Start the mobile app in Expo Go |
| `npm run lint` / `typecheck` / `test` | Quality gates (run in CI) |
| `npm run db:types` | Generate TS types from DB |
| `npm run seed` / `npm run reset` | Populate / wipe auth users and cascade (**never run against production without a backup**) |
| `npm run build:web` | Production build of web |

## 5. Branching and commits
- `main` is always deployable. Work on `feat/<name>`, merge by PR.
- Conventional Commits: `feat:`, `fix:`, `docs:`, `chore:`.
- CI (GitHub Actions): install → lint → typecheck → test → build web.

## 6. Troubleshooting
| Symptom | Fix |
|---|---|
| Red squiggles on `process.env` in mobile | `npm i -D @types/node --workspace=apps/mobile` |
| Expo can't resolve `packages/shared` | `metro.config.js`: `watchFolders = [workspaceRoot]` and `nodeModulesPaths` for app + root; start with `--clear` |
| Next.js can't import shared TS | Add the package to `transpilePackages` in `next.config.js` |
| Dynamic route cached unexpectedly | Use `export const dynamic = 'force-dynamic'` on the export route, or read `cookies()`/`headers()`; check your Next.js major's caching defaults |
| `useSearchParams` build error | Wrap the component in `<Suspense>` |
| Mobile can't reach `localhost:3000` | Use your machine's LAN IP in `EXPO_PUBLIC_API_BASE_URL` |
| Realtime events not arriving | Confirm tables are in the `supabase_realtime` publication and the user passes RLS |
| NativeWind classes ignored | Check `tailwind.config.js` preset, `babel.config.js` and `global.css` import per NativeWind docs |

## 7. Definition of "done" for any feature
Works on web **and** mobile · light **and** dark · loading/empty/error states · accessibility labels · tests · docs updated.

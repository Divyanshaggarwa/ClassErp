# Learning Log

Track concepts as you build. Update status as you go.

**Legend:** ⬜ Todo · 🟡 Learning · ✅ Can use without docs · 🟢 Can teach it

| Concept | Status | Needed in phase |
|---|---|---|
| npm workspaces | 🟡 | 0 |
| Monorepo structure, `packages/shared` | 🟡 | 0 |
| `transpilePackages` (Next.js) and Metro `watchFolders` | ⬜ | 0 |
| SQL basics, constraints, indexes | ⬜ | 1 |
| Row Level Security and `security definer` functions | ⬜ | 1 |
| Supabase migrations and type generation | ⬜ | 1 |
| Tailwind, design tokens, CSS variables | ⬜ | 2 |
| NativeWind and shadcn/ui | ⬜ | 2 |
| Next.js App Router, server vs client components | ⬜ | 3 |
| Expo Router and secure storage | ⬜ | 3 |
| Supabase Auth with `@supabase/ssr` | ⬜ | 3 |
| TanStack Query (cache, optimistic updates) | ⬜ | 4 |
| Supabase Realtime `postgres_changes` | ⬜ | 6 |
| `pdf-lib` text measurement and pagination | ⬜ | 7 |
| Playwright / Maestro | ⬜ | 9 |
| EAS Build and PWA install | ⬜ | 10 |

## Answered
- **Why a monorepo?** Shared types and logic are written once; bugs are fixed in one place.
- **Why `transpilePackages`?** Next.js only compiles its own folder by default; shared TypeScript outside `apps/web` must be listed explicitly.
- **Why does Expo need `watchFolders`?** Metro only watches the app directory; the workspace root must be added so it can bundle `packages/*`.
- **Why RPCs instead of direct inserts?** The database can validate the passkey, expiry and attempt limits atomically; the client is never trusted.

## Open questions
- How does RLS interact with Realtime filters?
- When should a Supabase Edge Function replace a Next.js route?

## Weekly reflection template
What I built · What confused me · What I will learn next.

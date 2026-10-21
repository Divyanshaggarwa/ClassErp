# Design System

One system, two platforms, two themes. Web uses **Tailwind CSS + shadcn/ui (Radix)**; mobile uses **NativeWind** (Tailwind for React Native). Both consume the same preset from `packages/design-tokens`, so a class such as `bg-surface text-fg border-border` means the same thing everywhere.

## 1. Brand
Calm, trustworthy, modern SaaS. Indigo primary, neutral slate surfaces, generous whitespace, soft 1 px borders instead of heavy shadows.

## 2. Colour tokens
Defined as CSS variables (web) / NativeWind `vars()` (mobile). Never hard-code hex in components.

| Token | Light | Dark | Use |
|---|---|---|---|
| `bg` | `#F8FAFC` | `#0B1020` | App background |
| `surface` | `#FFFFFF` | `#121935` | Cards, sheets |
| `surface-2` | `#F1F5F9` | `#1A2244` | Inputs, subtle fills |
| `border` | `#E2E8F0` | `#273056` | Dividers, outlines |
| `fg` | `#0F172A` | `#E8ECFF` | Primary text |
| `fg-muted` | `#475569` | `#9AA6D1` | Secondary text |
| `primary` | `#4F46E5` | `#818CF8` | Primary actions, links |
| `primary-fg` | `#FFFFFF` | `#0B1020` | Text on primary |
| `success` | `#16A34A` | `#4ADE80` | Present, ≥ 75% |
| `success-soft` | `#DCFCE7` | `#0F2E1D` | Present badge bg |
| `warning` | `#D97706` | `#FBBF24` | Timer < 5 min, 60–74% |
| `warning-soft` | `#FEF3C7` | `#33260A` | |
| `danger` | `#DC2626` | `#F87171` | Absent, errors, < 60% |
| `danger-soft` | `#FEE2E2` | `#3A1212` | |
| `ring` | `#4F46E5` | `#818CF8` | Focus ring |

All text/background pairs above meet WCAG AA (4.5:1) — verify with the contrast script in `packages/design-tokens/scripts/contrast.ts` when editing.

## 3. Typography
- **Font:** Inter (web via `next/font`, mobile via `@expo-google-fonts/inter`). Monospace for passkeys/IDs: JetBrains Mono.
- Scale (px / line-height): `caption 12/16`, `body-sm 14/20`, `body 16/24`, `title 20/28`, `headline 24/32`, `display 32/40`, `passkey 56/64` (mono, letter-spacing 0.12em).
- Weights: 400 body, 500 labels, 600 titles/buttons, 700 display.

## 4. Spacing, radius, elevation
- Spacing: 4-pt grid (`1=4px … 6=24px … 8=32px`). Screen padding 16 (mobile) / 24–32 (web).
- Radius: `sm 8`, `md 12` (inputs/buttons), `lg 16` (cards), `xl 24` (sheets), `full` (badges/avatars).
- Elevation: cards = 1 px border + `shadow-sm` in light, border only in dark. Modals/sheets = `shadow-lg` + scrim `rgba(2,6,23,.5)`.

## 5. Components (parity table)
| Component | Web | Mobile | Notes |
|---|---|---|---|
| Button (primary / secondary / ghost / destructive) | shadcn `Button` | `ui/Button` | Height 44 (md) / 52 (lg); loading state replaces label with spinner, width fixed |
| Input / PasswordInput | shadcn `Input` | `ui/Input` | Label above, helper/error below, 44 px min |
| **PasskeyInput** | custom | custom | 6 boxes, numeric, paste support, auto-submit, shake on error |
| Card | `Card` | `ui/Card` | 16 radius, 16–20 padding |
| StatusBadge | `Badge` | `ui/Badge` | `PRESENT` (check icon) · `ABSENT` (x icon) · `LIVE` (pulsing dot) · `ENDED` |
| TimerRing | SVG | `react-native-svg` | Colour by thresholds, announces every minute to screen readers |
| ProgressBar | `Progress` | `ui/Progress` | 8 px, colour by threshold |
| Tabs / SegmentedControl | `Tabs` | `ui/Segmented` | |
| BottomSheet / Dialog | `Dialog`/`Sheet` | `@gorhom/bottom-sheet` | Sheets for actions on mobile, dialogs on desktop |
| Toast | `sonner` | `burnt` or custom | Undo action supported |
| Skeleton, EmptyState, ErrorState | shared pattern | shared pattern | Illustration + title + CTA |
| Avatar (initials) | `Avatar` | `ui/Avatar` | Colour hashed from ERP ID, never relied on for meaning |
| Table / DataList | `Table` | `FlashList` rows | Same columns, different density |

Icons: **Lucide** (`lucide-react` / `lucide-react-native`), 20 px default, 1.75 stroke.

## 6. Layout rules
- Web breakpoints: `sm 640`, `md 768`, `lg 1024`, `xl 1280`. Content max-width 1200.
- Live Board: 2 columns ≥ 768 px; segmented tabs below.
- Safe areas respected on mobile (`react-native-safe-area-context`).
- Thumb zone: primary actions in the bottom 40% on phones.

## 7. Motion
150–250 ms ease-out for state changes; 400 ms for success check. Animations: success check, wrong-passkey shake, new-arrival highlight (2 s fade). All disabled when *reduce motion* is on.

## 8. Theming implementation
**Web:** `next-themes` with `attribute="class"`, `defaultTheme="system"`, `disableTransitionOnChange`. Inline script prevents flash. Tokens as CSS variables in `:root` and `.dark`.

**Mobile:** `useColorScheme()` + persisted preference (`expo-secure-store` / `AsyncStorage`) in a `ThemeProvider`; NativeWind `vars()` applied at the root so `className` tokens resolve identically.

**Rule:** only token classes (`bg-surface`, `text-fg`…) in components. A lint rule (`no-raw-colors`) fails CI on hex/`bg-slate-*` usage outside the tokens package.

## 9. Tone of voice
Short, active, friendly. "Marked present" not "Attendance has been successfully recorded." Errors say what happened and what to do next.

## 10. Status chips (icon + text, always)
| Chip | Icon | Colour |
|---|---|---|
| Present | check | success |
| Absent | x | danger |
| Late | clock | warning |
| Live | pulsing dot | success |
| Ended | flag | muted |
| Locked | lock | danger |
| Not logged in | circle-dashed | muted |
| Profile pending | user-cog | warning |
| Active | circle-check | success |
| Updated by CR | shield-check | primary |

UI generation prompts for Google Stitch live in `docs/stitch/`.

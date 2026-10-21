# 00 · Master Style (paste first, and prepend to every screen prompt)

## Style block
```
Design a modern, premium education-SaaS attendance product called "ClassERP" for a university class, as a responsive web app (desktop 1440x900) and a native-feeling mobile app (390x844). Both must look like one product.

Look and feel: calm, trustworthy, minimal, lots of whitespace, 8px grid, soft 1px borders instead of heavy shadows, rounded corners (12px controls, 16px cards, 24px sheets). Font: Inter; passkeys and IDs in JetBrains Mono. Icons: Lucide-style line icons, 1.75px stroke. No stock photos, no heavy gradients; simple line illustrations only for empty states.

LIGHT palette: background #F8FAFC, surface #FFFFFF, subtle fill #F1F5F9, border #E2E8F0, text #0F172A, muted text #475569, primary indigo #4F46E5 (white text), success #16A34A on #DCFCE7, warning #D97706 on #FEF3C7, danger #DC2626 on #FEE2E2.
DARK palette: background #0B1020, surface #121935, subtle fill #1A2244, border #273056, text #E8ECFF, muted #9AA6D1, primary #818CF8 (dark text), success #4ADE80 on #0F2E1D, warning #FBBF24 on #33260A, danger #F87171 on #3A1212.

Components: buttons (primary, secondary, ghost, destructive, 44px high), inputs with label above and helper below, status chips that ALWAYS pair an icon with text (Present = check, Absent = x, Late = clock, Live = pulsing dot, Ended = flag, Locked = lock), cards, tabs, segmented control, bottom sheets (mobile) / dialogs (desktop), toasts with Undo, skeleton loaders, circular countdown timer ring that turns amber under 5 min and red under 1 min, six-box numeric passkey input.
Navigation: desktop = left sidebar (collapsible) + top bar with theme toggle and avatar; mobile = bottom tab bar (max 5 tabs) with large touch targets (min 44px).
Accessibility: WCAG AA contrast, never rely on colour alone.
Produce both LIGHT and DARK versions with identical layouts.
```

## Sample data (use in every screen)
- Class: 53 people (51 students + 2 CRs). Class roll numbers 1–53.
- Students: 1 Aarav Sharma · 2 Ananya Verma · 3 Rohan Mehta · 4 Isha Gupta · 5 Kabir Singh · 6 Meera Nair · 7 Vihaan Joshi · 8 Diya Patel
- CR: Divyansh (CR) and one other CR.
- ERP IDs look like 2024001…; contact numbers like +91 98XXXXXX01.
- Subjects (7, sample): Data Structures · Database Systems · Operating Systems · Computer Networks · Discrete Mathematics · Software Engineering · Technical Communication.
- Live session example: Data Structures, passkey 482 913, 11:42 remaining, 38 present / 15 absent.

## Component sheet prompt
```
[Style block]
Create a one-page component sheet for ClassERP in light and dark: buttons (all variants and states), text input (default, focus, error, disabled), password input with show/hide and strength meter, six-box passkey input (empty, filled, error shake state, success), status chips (Present, Absent, Late, Live, Ended, Locked, Not logged in, Profile pending, Active), cards, tabs with counts, segmented control, list row with avatar + name + chip + action, toast with Undo, circular timer ring (normal, amber, red), progress bar with 75% threshold markers (green/amber/red), bottom sheet, dialog, empty state, skeleton row, sidebar and bottom tab bar.
```

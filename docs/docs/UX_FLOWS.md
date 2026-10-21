# UX Flows and Screen Inventory

Sequence and rules: `WORKFLOW.md`. Visual rules: `DESIGN_SYSTEM.md`. Screen IDs (S = student/shared, C = CR) match the prompts in `stitch/`.

## 1. Principles
1. One primary action per screen; the thing the user came for is the biggest control.
2. State is always visible: Live / Ended / Locked / Offline / Late with icon + label + colour.
3. No dead ends: every error says what to do next.
4. Same mental model on web and mobile: same names, icons, colours, copy.
5. Skeletons not spinners; optimistic UI for overrides; undo for destructive-looking actions.

## 2. Navigation
| Role | Mobile (bottom tabs) | Web (sidebar ≥ 1024 px; bottom tabs < 768 px) |
|---|---|---|
| Student | Home · History · Profile | Home · History · Profile |
| CR | Home · Session · Students · History · More | Dashboard · Start Session · Live Session · History · Students · Exports · Analytics · Settings |

- CR **More** (mobile) = Exports, Analytics, My attendance, Settings.
- **Live Session** shows a pulsing dot while a session is live; Home shows a live banner on both roles.
- Theme toggle (Light / Dark / System): web top bar + Settings/Profile; mobile Settings/Profile.

## 3. Screen inventory
| ID | Screen | Role | Key elements |
|---|---|---|---|
| S1 | Login | all | ERP ID, password, error banner, theme toggle |
| S2 | Change password (1/2) | all | rules checklist, strength meter |
| S3 | Complete profile (2/2) | all | locked name/class roll/ERP ID; father's name, mobile; **exam roll no**; disclaimer |
| S4 | Student Home | S | live card, overall %, per-subject bars, hint, recent sessions |
| S5 | Enter passkey | S | 6 boxes; success / wrong / locked / ended states |
| S6 | Student History | S | filters, summary strip, grouped list with Present/Absent/Late |
| S7 | Session detail | S | my status, how/when marked, class totals |
| S8 | Profile & settings | S, CR | details, theme, password, sign out |
| C1 | CR Dashboard | CR | live banner, KPIs, needs-attention, recent |
| C2 | Start Session | CR | 7 subject cards, start bar |
| C3 | Live Session – Present | CR | passkey, timer, controls, tabs, feed |
| C4 | Live Session – Absent + override | CR | override sheet, locked chips |
| C5 | Timer sheets | CR | Extend / End confirm / Resume |
| C6 | Session ended summary | CR | counts, Resume, Export, absentees |
| C7 | Sessions history | CR | filters, table/cards, actions |
| C8 | Session detail (CR) | CR | Attendance / Exports / Audit tabs |
| C9 | Students directory | CR | status filters, table, bulk export |
| C10 | Student detail | CR | profile, call/WhatsApp, per-subject %, reset password |
| C11 | Exports library | CR | previous PDFs/CSVs |
| C12 | Export builder | CR | scope, columns, presets |
| C13 | Analytics | CR | KPIs, trend, subject bars, top/bottom |
| C14 | Settings + My attendance | CR | theme, password, switch to student view |

## 4. Key flows

### 4.1 Onboarding
`S1 Login → S2 Change password → S3 Complete profile → Home`. Stepper "1 Password · 2 Profile". Guards redirect anyone who tries to skip. Save button stays disabled until required fields and the checkbox are valid; exam-roll duplicate shows an inline error.

### 4.2 CR session
`C2 Start Session → C3 Live Session → (End) → C6 Summary → Export / Resume`. Timer ring colours: > 5 min neutral, 1–5 min amber, < 1 min red (icon + text too). Resume shows only when eligible (≤ 24 h, none live).

### 4.3 Override
Row action → sheet "Mark *Rohan Mehta* as Present?" + optional note → Confirm → optimistic update → toast "Marked present · Undo (5 s)". Audited.

### 4.4 Student marking
`S4 live card → S5 passkey → result`. Success: green PRESENT, check animation, haptic (mobile). Wrong: shake + attempts left. Locked: "Ask your CR". Ended: neutral. Revoked: "Talk to your CR".

### 4.5 Students directory
`C9 filter (Not logged in / Profile pending / Active / Below 75%) → C10 detail → Call / WhatsApp / Reset password / Override`. Alerts on C1 deep-link into pre-filtered lists.

### 4.6 Exports
`C6 or C8 → C12 builder → Generate → saved to C11 Exports library`; web downloads, mobile opens the share sheet.

## 5. Empty, loading and error states
Every list ships with a skeleton, an empty state with a CTA (e.g. "No sessions yet. Start your first session."), and an error card with **Retry**. Technical errors are mapped to friendly copy in `packages/shared/errors.ts`.

## 6. Accessibility checklist per screen
Visible focus ring; labels on icon-only buttons; `aria-live="polite"` / `accessibilityLiveRegion` for timer and result; 200% zoom/dynamic type; reduce-motion honoured; chips never colour-only.

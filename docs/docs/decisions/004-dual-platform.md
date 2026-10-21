# ADR 004: Both Roles on Both Platforms; iOS via PWA

**Status:** Accepted (revised)

## Decision
Student and CR roles exist on web and mobile. Android gets an APK; iOS uses the installable PWA of the web app (no separate Expo Web build).

## Rationale
CR starts on phone, monitors on laptop. One web codebase serves laptops and iOS.

## Consequences
- Features are built twice with a shared domain layer and design system.
- Role routing logic lives in `packages/shared/routing.ts` so both platforms behave the same.
- The web app must be mobile-first responsive and PWA-ready.

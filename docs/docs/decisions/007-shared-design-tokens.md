# ADR 007: Shared Design Tokens (Tailwind + NativeWind)

**Status:** Accepted

## Context
Web and mobile must look the same in light and dark mode.

## Decision
Define colours, type scale, spacing and radii once in `packages/design-tokens` as a Tailwind preset plus CSS-variable maps. Web uses Tailwind/shadcn; mobile uses NativeWind with the same preset. Components use only semantic token classes; a lint rule blocks raw colours.

## Consequences
- Re-theming is a one-file change.
- Contrast is verified by a script in CI.
- NativeWind version must be pinned and tested against the Expo SDK in use.

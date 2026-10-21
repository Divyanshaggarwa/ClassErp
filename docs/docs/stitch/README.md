# Google Stitch UI Pack

Paste-ready prompts to generate the ClassERP UI (web + mobile, light + dark) so every screen matches. I have not verified Stitch's current feature limits; if a step below isn't available, do the nearest equivalent.

## How to use (in this order)
1. Open a new Stitch project. Paste **`00-master-style.md`** first and generate the **component sheet** (buttons, inputs, chips, cards, nav, timer ring, passkey boxes). Review it until you love it, in light **and** dark.
2. Generate screens in the order of the files: `01-auth-onboarding` → `02-student` → `03-cr`. For every screen, paste the **style block** at the top of the prompt, then the screen prompt.
3. Generate **Mobile (390×844)** and **Web (1440×900)** for each screen. Then ask Stitch to produce the **Dark** variant with "same layout, only switch to the dark palette".
4. If a screen drifts, don't restart: ask for targeted edits ("use the same chip style as the Live Board").
5. Export to Figma/code if available; keep the hex values from `DESIGN_SYSTEM.md` as the source of truth and map them to `packages/design-tokens`.

## Priority tiers (do Tier 1 first)
| Tier | Screens |
|---|---|
| 1 | Login · Change password · Complete profile · Student Home · Enter passkey · CR Dashboard · Start Session · Live Session (Present/Absent) |
| 2 | Student History · Session detail · CR Sessions history · Session detail (CR) · Students directory · Student detail |
| 3 | Exports library · Export builder · Analytics · Settings · Resume/Extend/End sheets |

## Consistency checklist (review every generated screen)
- [ ] Same indigo primary, same radius, same Inter type scale
- [ ] Status chips always have icon + text (never colour only)
- [ ] Passkey in monospace, large
- [ ] Primary action is the biggest control; mobile primary actions in the thumb zone
- [ ] Light and dark layouts are identical
- [ ] Sample data uses the dataset in `00-master-style.md`
- [ ] Empty, loading and error states exist for lists

# Report: home hero redesign (2026-12-18)

## What changed

- Created `components/sections/hero.tsx`: full-bleed NexIT blue field hero,
  bottom-aligned two columns (eyebrow and headline at start, paragraph and
  CTAs at end), rectangular solid dark and white outline buttons, existing
  copy and destinations (`/contact#contact-form`, `/nexbot`), EN/AR RTL
  mirroring, mobile stacking, visible focus states.
- `app/globals.css`: hero field gradient (deep navy into brand blue
  `#0066FF`), four blurred horizontal light streaks drifting and pulsing on
  14, 16, 18, and 20 second cycles with staggered delays, faint scanline
  overlay, `prefers-reduced-motion` stills the streaks.
- `app/home-client.tsx`: removed the Spline viewer and script, the fixed
  SVG lines background, and the scroll-progress state and imports that only
  served them. Rest of the home page unchanged.
- `docs/DESIGN_SYSTEM.md`: home hero pattern recorded.
  `docs/workflow.md`: delivery record entry added.

## Verification (executed on the project machine)

Real outputs in `evidence/verification.txt`:

- Dev server hot reload: `GET http://localhost:3000/` returned 200 with the
  hero headline and `nexit-hero` class present and no Spline markup.
- TypeScript: same 3 baseline errors, 0 new.
- `verify-project.py`: PASS, 0 failures, 0 warnings (after this report was
  added; the first run failed only on the link to this then-missing report).
- `check-ui-controls.py`: 181 legacy raw controls in 34 files, unchanged.
- Em dash scan of changed files: 0 hits.

## Not verified

- Desktop screenshot (`evidence/hero-desktop.png`, headless Edge 1440x900)
  was visually inspected: blue field, streaks, bottom-aligned columns, and
  buttons render as designed. The 390px mobile capture
  (`evidence/hero-mobile.png`) shows right-edge clipping that also affects
  the pre-existing navbar, so a page-level overflow at that width is
  suspected but its root cause was not isolated in this task. Animation
  feel and Arabic RTL still need owner or browser review.
- No commit or push. Changes sit uncommitted with the em dash removal for
  owner review.

## Follow-up fix (2026-12-18, mobile clipping and desktop height)

- Mobile clipping root cause: not page overflow. Headless Edge enforces a
  minimum layout width (measured outer innerWidth 492px) even when asked
  for a 390px window, so the first 390x844 capture cropped a 492px layout.
  Measured inside a true 390px frame: innerWidth 390, document
  scrollWidth 380, no page-level horizontal overflow. Elements wider than
  the frame are only the intentional horizontal card strips.
- Guard added anyway: `overflow-x: clip` on body in app/globals.css
  (clip, not hidden, so sticky and fixed bars keep working).
- Desktop hero height: section min-height changed from 100svh to
  calc(100svh - 2.5rem), and calc(100svh - 12rem) on large screens, with
  large-screen top padding reduced from pt-44 to pt-36. The hard bottom
  edge and the metrics strip now show inside a 1440x900 viewport.
- Re-captured evidence: hero-desktop.png (1440x900, direct) and
  hero-mobile.png (true 390px layout via a 390px frame, cropped to
  390x844). Mobile shows no clipping: navbar, paragraph, and both buttons
  fully visible. Two theme toggle icons in the mobile navbar are
  pre-existing and untouched by this task.

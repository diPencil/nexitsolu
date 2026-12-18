# Plan: home hero redesign (2026-12-18)

Owner request: replace the current home hero with the layout and animation
style of the 21st.dev community reference the owner linked, in NexIT colors
with NexIT copy. No reference brand, copy, logo, or announcement bar.

## Scope

- New `components/sections/hero.tsx`: full-bleed NexIT blue field,
  bottom-aligned two columns (eyebrow and headline at start, paragraph and
  CTAs at end), rectangular solid dark and outlined buttons, existing copy
  (`hero.status`, `hero.title`, `hero.subheading`, `hero.cta`) and existing
  destinations (`/contact#contact-form`, `/nexbot`).
- Background animation in `app/globals.css`: four heavily blurred
  horizontal light streaks drifting and pulsing on 14 to 20 second cycles,
  plus a faint scanline overlay. `prefers-reduced-motion` stills the
  streaks. No mouse interaction, no scroll parallax.
- `app/home-client.tsx`: remove the Spline viewer, its script, the fixed
  SVG lines background, and the scroll-progress state that only served
  them. Rest of the home page unchanged.
- Bilingual EN/AR with RTL mirroring, mobile stacking, visible focus
  states, no em dash character, no raw form controls.
- `docs/DESIGN_SYSTEM.md`: record the hero pattern.

## Out of scope

Navbar/topbar, other pages, copy changes, commits, pushes, database,
production build.

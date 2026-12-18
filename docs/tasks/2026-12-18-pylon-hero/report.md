# Pylon home hero

Adapted the [selected Pylon section](https://21st.dev/community/sites/www.usepylon.com?section=01-section) after inspecting it in Edge. The live Pylon site showed an email field while the selected version used two actions. Preserved the two NexIT routes and existing bilingual text, navigation and following sections. No announcement bar or outside video dependency.

Changed components/sections/hero.tsx and app/globals.css. Added an original 2048 by 800 periodic WebP texture generated with gradients and sine waves at public/hero-light.webp (60,286 bytes). Two masked layers scroll at separate speeds above the bottom-aligned responsive grid. Updated docs/DESIGN_SYSTEM.md and docs/workflow.md.

## Executed checks

- Edge via Playwright, isolated React server render of the hero with locale dictionary values and compiled project Tailwind CSS. See evidence/isolated.txt and isolated screenshots. Both directions and themes at 390 and 1440 pixels fit without horizontal page overflow. Normal motion in dark and reduced motion in light. Both hrefs checked, destination flows untested.
- The initial full home test on port 3000 timed out (evidence/browser.txt).
- TypeScript tsc --noEmit --pretty false returned the three known errors only (evidence/types.txt). The UI controls scan passed with 181 existing warnings in 34 files (evidence/controls.txt).
- No production build because its script includes a destructive database push. No deployment.
- The temporary Turbopack server produced a client manifest error and was stopped (turbo.txt, home.txt). The regular local server on port 3000 then returned HTTP 200 for all four language/theme combinations. See evidence/homepage.txt and the eight full home screenshots at 390 and 1440 pixels. Document widths match viewports. Arabic resolved to RTL and English displayed LTR. The existing duplicate mobile theme toggle remains outside scope.
- python docs/scripts/verify-project.py initially failed five Git ownership checks (governance.txt). With process-only safe.directory entries for the five specific vendored repositories all pinned hashes matched and verification passed with zero warnings (governance-retry.txt). No persistent Git settings changed.

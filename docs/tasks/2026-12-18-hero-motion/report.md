# Home hero motion, brand and height

The previous two translated WebP layers moved the entire texture. Inspected the live Pylon hero at several playback times. Its video varies luminance, position and shape over 25 seconds. The local preview now plays the same muted looping clip from [Pylon's public CDN](https://cdn.prod.website-files.com/6a2c6d7ab6674379553c0824/6ac688a39a5d47433c6b35c4_pylon-hero-bg-v4-1920.mp4) as public/pylon-hero.mp4 (3,187,377 bytes). Commercial redistribution rights have not been verified. Confirm permission before publication. No deployment.

components/sections/hero.tsx switches to the static WebP for reduced motion or a failed video load. app/globals.css maps luminance to NexIT blue, darkening the background behind white text. Reduced decorative height from 27vw to 20vw on desktop and from 45svh to 31svh on mobile with new limits. Existing copy, actions and shared navigation preserved. Updated docs/DESIGN_SYSTEM.md and docs/workflow.md.

## Evidence

- Initial Edge playback wait expired (browser.txt). The retry showed a playing 25-second loop and English heights of 524 and 693 pixels at 1440 and 390 respectively, previously 625 and 812. The next navigation logged an invalid token and Arabic selector timeout (retry.txt).
- TypeScript tsc --noEmit --pretty false returned the same three baseline errors (types.txt). check-ui-controls.py passed with 181 legacy controls in 34 files (controls.txt).
- No production build because of the database push in the build script.
- Final Edge run with separate page contexts returned HTTP 200 in EN and AR, both themes and widths (final.txt and JPGs). Normal motion showed advancing playback and loop enabled in dark mode. Reduced motion used the static texture in light mode. Arabic height measured 521 and 675 pixels. Document widths matched both viewports. No destination flow tests.
- python docs/scripts/verify-project.py passed with zero warnings using process-only Git safe.directory entries for the five pinned skill repositories with different ownership (governance-retry.txt).

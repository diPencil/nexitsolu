# Sticky services delivery

Updated the category group in app/services/services-client.tsx. Sticky positioning applies at lg with at least 35rem height. Its grid limits travel.

Local Edge and Playwright verified English and Arabic in light and dark. See evidence/live.txt and live-*.jpg. Values record computed position, viewport top, gap to grid bottom and scroll Y. At widths 1024 and 1440 the top held at 112px from scroll 225 to 300, then the bottom gap reached zero at scroll 410. At 360 and 768 positioning stayed static. Height was 770. Shorter screen fallback inspected only. Initial hydration timed out and scroll.txt measured English only. The final run waited for live controls.

python docs/scripts/verify-project.py passed. python docs/scripts/check-ui-controls.py passed with one existing NexBot input warning. node node_modules/typescript/bin/tsc --noEmit --pretty false retained only the existing TS2367 in profile-dashboard-client.tsx line 104. No deployment.

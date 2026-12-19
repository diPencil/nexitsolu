# Chat opening repair

Updated components/chat/chat-bubble.tsx and locales/en.json and ar.json. Guest actions now occupy the dialog body. The header reserves room for controls and uses localized copy. Signed-in chat displays loading, empty and failure text. Opening dismisses the teaser. The development RTL launcher clears the Next.js indicator.

Edge with Playwright exercised the launcher on /services/. Logs list width, title, link count and booleans for composer presence, header buttons within bounds, resolved translations and panel within viewport. Guest checks used a fresh context. Signed-in checks used simulated session, profile and empty message responses with no real message submission. History and return were exercised at 360px. No deployment.

English guest and simulated account checks at 320, 360, 768, 1024 and 1440 are in rerun.txt and final.txt. Early runs encountered changed navbar selectors and a Next.js overlay blocking Arabic clicks. After the development offset, rtl.txt records Arabic signed-in checks through 768px including 1440. A navigation interrupted 1024 and a subsequent attempt timed out waiting for hydration.

python docs/scripts/verify-project.py passed. python docs/scripts/check-ui-controls.py passed with the existing NexBot input warning. node node_modules/typescript/bin/tsc --noEmit --pretty false retained the existing profile-dashboard-client.tsx TS2367 at line 104.
The last local rerun logged Invalid or unexpected token and timed out before launcher mount. Arabic guest and 1024px signed-in coverage remain unverified. See arabic.txt.

# Infrastructure button delivery

Updated app/resources/it-infrastructure/page.tsx. All four cards render the shared large primary button for Deploy. Inactive controls are inert during expansion or collapse. The existing card handler and service destinations remain intact.

Edge Playwright on the local infrastructure route measured the English networking button at 1440px with the shared blue fill, 5px rim, 32px arrow and nexit-jello-vertical hover animation. Clicking expanded the card. See evidence/browser.txt and en.jpg. No deployment.

python docs/scripts/verify-project.py passed. python docs/scripts/check-ui-controls.py passed with one existing NexBot input warning. node node_modules/typescript/bin/tsc --noEmit --pretty false retained only the existing profile-dashboard-client.tsx TS2367 on line 104.
Arabic at 360px also passed the same hover and click checks. See ar.jpg.

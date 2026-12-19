# Services directory delivery

Changed app/services/services-client.tsx and the service_order introduction and short action in locales/en.json and locales/ar.json. The default category is Digital Services. The selector switches between existing catalog entries in place. The index keeps all category, service and quote URLs. No data, navigation or chatbot changes.

Edge with Playwright against localhost:3000/services/ used the navbar language and theme controls. See evidence/edge.txt and edge-*.jpg. Each of four locale/theme combinations matched viewport widths 360, 768, 1024 and 1440 without horizontal page overflow. At 1024 keyboard activation revealed all six panels and 37 detail/category links matched the service query of paired quote links after normalizing trailing slashes. No form submission or deployment. The existing chat greeting can overlap lower rows until dismissed or scrolled.

Earlier attempts with preloaded storage timed out waiting for hydration, one reported an invalid token, and an initial comparison failed on the trailing slash. Partial logs and check-* images belong to those attempts. The final run used the live toggles and exited successfully.

- python docs/scripts/verify-project.py passed with zero warnings.
- python docs/scripts/check-ui-controls.py passed with the known NexBot input warning.
- node node_modules/typescript/bin/tsc --noEmit --pretty false reported only the baseline TS2367 in profile-dashboard-client.tsx line 104.

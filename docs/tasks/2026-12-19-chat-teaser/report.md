# Chat greeting restored

In components/chat/chat-bubble.tsx, opening the dialog temporarily hides the greeting. Closing restarts the 1500ms timer. Only the small dismiss control saves the new session key. Previous implicit dismissals are ignored.

Edge Playwright on local /services/ verified both opening paths, return after closing and explicit dismissal surviving reload in English desktop and Arabic mobile. See evidence/result.txt, en.jpg and ar.jpg. Earlier attempts timed out and the development layout bundle intermittently reported a syntax error. The final run recovered on reload and exited successfully. No deployment.

python docs/scripts/verify-project.py passed. python docs/scripts/check-ui-controls.py passed with the existing NexBot input warning. node node_modules/typescript/bin/tsc --noEmit --pretty false reported the same profile-dashboard-client.tsx line 104 TS2367.

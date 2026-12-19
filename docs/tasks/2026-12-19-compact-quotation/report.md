# Compact service order form

Updated layout and typography in app/quotation/request/page.tsx only. Reduced padding, row gaps, field height, message area and adjacent intro scale. Kept all controls, handlers, validation, URL selection and success state. The message field can grow vertically.

Local Edge Playwright measurements at 320, 360, 768, 1024 and 1440px in English dark and Arabic light recorded viewport, document width, direction, card size, input and textarea heights, card scroll and client widths, and service value. No horizontal overflow. At 1440x900 the card measured 667x672. Fields measured 44px and the textarea 96px. The first run timed out waiting for the Arabic page and scroll library. Retesting with the RTL form and selected value as readiness conditions passed. See browser.txt and arabic.txt. The browser used a guest session fixture and the local layout chunk from disk with hot reload disabled. The floating greeting can overlap lower fields until dismissed or scrolled. No order submitted or deployment performed.

python docs/scripts/verify-project.py passed. python docs/scripts/check-ui-controls.py passed with the existing NexBot input warning. node node_modules/typescript/bin/tsc --noEmit --pretty false reported only baseline TS2367 in profile-dashboard-client.tsx line 115.

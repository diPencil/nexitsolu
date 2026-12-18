# Dashboard Phase 5 report: UX, i18n, accessibility, consolidation

Date: 2026-12-18. Status: implemented and verified as below, left
uncommitted for joint owner review. No commit, no push, no schema
change, no migration, no build run, no real email sent.

## What changed

- Design-system controls: every admin raw input, select, textarea,
  button, and label now renders through components/ui. Exact
  approved classes are preserved through new bare variants on
  Input, Textarea, Label, and Button, plus a NativeSelect wrapper
  for existing approved native dropdowns. check-ui-controls went
  from 179 total and 130 in admin to 49 total and 0 in admin. The
  remaining 49 raw controls are outside admin and are listed in
  the evidence log as separate debt.
- Accessibility: 109 label htmlFor associations, bilingual
  aria-labels on icon-only buttons, focus-visible rings on bare
  controls, hover-only row actions visible on touch and on
  keyboard focus-within, dialog role and aria-modal on 25 admin
  modal overlays, and full alertdialog semantics with Escape,
  initial focus, focus return, and a double-confirm guard on the
  shared ConfirmDialog. Page modals still lack a focus trap;
  A-08 stays partial for that reason.
- i18n: missing keys added (digital design details in both
  languages, English hosting plans from the existing Arabic,
  Arabic marketing and BMS badges, admin phase5 keys), English
  and Arabic key sets identical at 1117 leaf keys each, hardcoded
  admin strings localized, EGP and status and role labels
  localized through lib/shared/admin-labels.ts, admin dates and
  numbers follow the selected language, and all 27 governorates
  including Sharqia live in one shared list with Arabic display
  names and unchanged stored values.
- Dead controls: settings language card now switches language,
  the notification card describes the real bell instead of
  claiming an enabled service, admin badges show real account
  status, tech support can reopen and close from pending and
  contact by phone, WhatsApp, or email, and tech support search
  matches displayed labels, phone, and message. Internal expenses
  delete uses ConfirmDialog instead of the native confirm.
- Honest numbers: product detail shows delivered orders with a
  real salesCount from the API, loading state is shown, the
  invented tag fallback is gone, light-mode text on cards is
  fixed, customer and company detail counts are true totals from
  the API, and purchases show the server total, an all-time
  label, and the amount still owed to suppliers.
- Layout: admin layout DOM mutation removed, sidebar starts
  closed on mobile and closes on navigation there, duplicate
  mobile theme toggle fixed, RTL search icons and label spacing
  use logical positioning, dead imports removed across admin, and
  the duplicate customers search icon removed.
- Double submit: create and edit forms guard re-entry and disable
  the submit button while saving (A-10).
- Customers and companies duplication: shared governorate,
  currency, status, and role logic merged. A full merge of the
  two near-identical pages was judged unsafe without visual
  regression coverage and is documented, not done (A-13 partial).

## Final consolidation

docs/tasks/2026-12-18-dashboard-fixes-summary.md maps all 128
findings: 88 fixed, 34 partial, 6 deferred, each with phase and
reason, plus the written Phase 4 schema plan with owner gates.
docs/workflow.md carries the Phase 5 delivery record and final
risk register states.

## Verification

Evidence in evidence/runtime-and-static.log. Runtime 21/21 with
disposable phase5-test records and a temporary admin, all cleaned
up with zero leftovers verified; the temporary harness route was
removed and verified absent. TypeScript: exactly the 3 baseline
errors, 0 new. verify-project PASS. check-ui-controls 179 to 49,
admin 130 to 0. i18n parity identical. Em dash scan 0. Summary ID
count 128 unique. Home 200 before and after. Before and after
screenshots of home and login taken with headless Edge; admin
look preservation rests on exact class preservation, as no
authenticated screenshot session was established.

## Owner review points

1. Revenue definition: collected money only, booked gross shown
   separately. Confirm, especially subscription counting.
2. Phase 4 decisions in the summary: retention and soft delete,
   currency column, subscription billing automation, document
   correction flow, Favorite versus Wishlist, rate-limit store.
3. Contact reply by email waits on the SMTP provider decision.
4. Customer notification UI and retention policy.
5. Image storage lifecycle and orphan cleanup.
6. Whether the full customers and companies page merge and the
   49 non-admin raw controls become separate tasks.
7. Credential rotation and SMTP verification from the earlier
   security work remain owner actions.

# Dashboard Phase 5 plan: UX, i18n, accessibility debt and final consolidation

Date: 2026-12-18. Owner instruction: fix the remaining problems, do
not break anything, joint review at the end, no commit and no push.
Schema changes stay owner-gated (Phase 4 is written as a plan only).

## Scope

- Admin raw input, select, textarea, button, and label elements move
  to design-system components with the exact approved classes
  preserved through bare variants and a NativeSelect wrapper, so the
  look does not change. Target: zero raw controls in admin.
- Labels get htmlFor with matching control ids, icon-only buttons get
  bilingual aria-labels, focus is visible, hover-only actions are
  reachable by touch and keyboard focus.
- Missing i18n keys are added, English and Arabic locale key sets
  become identical, hardcoded admin strings are localized, and EGP
  plus status labels are localized in the Arabic UI through one
  shared label module.
- Dead controls are wired or made honest: settings language card,
  settings notification card and admin status badges, tech support
  reopen, close from pending, and contact links.
- Product analytics numbers are corrected or labelled honestly.
- Modal semantics where the components allow it: dialog role,
  aria-modal, Escape, initial focus, and double-confirm guard on the
  shared dialogs; role and aria-modal on page modal overlays.
- Duplicate theme toggle in the mobile navbar, admin layout DOM
  mutation removal, mobile sidebar starting closed.
- A-65 and A-69 partials from Phase 2 completed where safe.
- Final consolidation: one summary mapping all 128 finding IDs to
  fixed, partial, or deferred with phase and reason, a written
  Phase 4 schema plan with owner gates, workflow delivery and risk
  register final states, and the memory topic update.

## Hard limits

No schema change, no migration, no db push, no build run. No
pre-existing record modified or deleted. Runtime tests use
disposable phase5-test records and clean up. Temporary admin
deleted after tests. No env or secret values read or printed; the
stale local database credentials noted in Phase 3 are not touched.
No real SMTP. No em dash character. No visual redesign.

## Verification

Runtime smoke of admin pages and key flows, TypeScript against the
3-error baseline, verify-project, check-ui-controls before and
after, i18n key parity script, em dash scan, home page 200, summary
ID count script, before and after screenshots with headless Edge.

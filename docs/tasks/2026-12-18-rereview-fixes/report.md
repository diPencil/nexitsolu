# Re-review fixes report

Task: fix all 70 findings from the 2026-12-18 full re-review
(docs/tasks/2026-12-18-full-rereview/), phase by phase, joint
review at the end, no commit or push until the owner approves.
Plan: [plan.md](plan.md). Evidence: [evidence/](evidence/).

## R0 urgent (done, pending joint review)

Scope: B2-01, B2-02, B2-03, A2-04, B2-05, B2-06, B2-07,
B2-08 (moved into R0 by the owner task), B2-09.
Evidence: [evidence/r0-tests.txt](evidence/r0-tests.txt),
65 of 65 runtime tests passed on disposable marker records,
cleaned up afterwards (0 marker users remaining).

- B2-01: Next.js 15.1.7 to 15.5.31, React and React DOM 19.2.0
  to 19.3.1, exact pins through npm on Windows, lockfile updated
  by the package manager. Home, admin, services, store, login,
  register, forgot-password, and reset-password all returned 200
  on the upgraded framework. npm audit still reports 30
  vulnerabilities in other packages (5 moderate, 23 high,
  2 critical); those are outside the React2Shell fix and belong
  to the dependency review in R2 or R3.
- B2-02: middleware activity logging now posts only to a fixed
  configured origin (INTERNAL_ACTIVITY_LOG_URL, default
  http://127.0.0.1:3000), never a Host-derived origin, and the
  internal ingest compares the secret in constant time. Note:
  ACTIVITY_LOG_INTERNAL_SECRET is not set in the local
  environment, so generic middleware logging is currently
  inactive (ingest answers 503) until the owner sets it.
- B2-03 and A2-04: no token table exists and no schema change
  was allowed, so reset tokens are signed and stateless, bound
  to the current password hash, expiring, and single-use in
  practice because a reset changes the hash. Guest Managed IT
  accounts are created non-loginable as PENDING_VERIFICATION in
  one transaction with the request, claimable only through the
  emailed link or Forgot password, which activates them.
  Registration against a pending email returns claim guidance
  instead of a dead-end conflict. New forgot-password and
  reset-password pages and endpoints, generic responses that do
  not enumerate accounts, reset links built from NEXTAUTH_URL
  only (set it in production), login honours a validated
  same-site redirect, language switch on login, register,
  corporate register, forgot, and reset pages, new auth locale
  keys in English and Arabic (1189 keys each, identical sets).
  Email delivery itself was not tested with a real mailbox;
  tests used reserved .invalid addresses and no mail was sent.
- B2-05: unpaid PENDING orders expire after 72 hours by default
  (ORDER_UNPAID_EXPIRY_HOURS) with stock restored exactly once,
  lazily on order list and checkout because no cron exists. At
  most 5 open unpaid orders per account by default
  (ORDER_MAX_OPEN_UNPAID), checkout rate limited, and customers
  can cancel their own unpaid PENDING order with restock exactly
  once. Paid orders and orders past PENDING are never expired
  or self-cancelled.
- B2-06: idempotency key, payment reference, and the open-unpaid
  cap are re-checked inside a serializable transaction with
  retry; payment references are normalized (case, spaces,
  hyphens) before comparison and storage. Concurrent same-key
  submissions returned one order with one stock decrement;
  concurrent same-reference submissions produced one order and
  one 409. Database unique constraints remain an owner-gated
  schema item for R3, and references stored before this change
  in unnormalized form are a documented residual.
- B2-07 and B2-08: NexBot input budget is 8000 characters total
  across message and history (message 2000, history 10 entries
  of 2000), rate limit 10 per minute per address, a daily
  global budget with hard stop (NEXBOT_DAILY_REQUEST_CAP,
  default 1000, in-memory), provider timeout 20 seconds
  (NEXBOT_TIMEOUT_MS), output capped at 800 tokens, Gemini key
  sent in the x-goog-api-key header, history roles
  server-validated and folded in as unverified user content,
  model name from GEMINI_MODEL with the current identifier as
  default until the owner confirms a stable model on the
  production key, malformed or blocked provider replies answered
  honestly instead of a 500. The NexBot client now sends only
  the last 8 history entries, truncated, so long chats stay
  inside the budget.
- B2-09: shared requireUser gate fails closed when the session
  id claim is missing, applied to orders, invoices,
  subscriptions, messages, conversations, favorites, wishlist,
  managed-it, profile, profile update, and change-password.
  Unauthenticated requests to all nine owner list routes
  returned 401 in tests.

Verification: type check shows exactly the 3 baseline errors
with 0 new; verify-project.py PASS with 0 failures and 0
warnings; check-ui-controls.py unchanged at 43 total and 0
admin; home 200.

Blocker for the owner: port 3000 is held by a dev server
process (PID 21632) owned by another Windows user, which feliz
cannot stop (access denied), and it stopped answering after
the framework upgrade changed node_modules under it. R0 was
verified on a fresh dev server on port 3001. The owner needs
to stop the old server on 3000 and start it again
(npm run dev) so localhost:3000 serves the upgraded code.
No commit or push was made, per instructions.

Concurrent work note: during R0, unrelated NexBot local-first
files appeared in the working tree (admin nexbot pages and API,
lib/ai nexbot engine files, a task docs folder). They were not
touched by R0 and are not part of this report.

## R1 correctness (done, pending joint review)

Scope: A2-01, A2-02, A2-03, A2-05, A2-06, C2-01, plus the
owner additions pulled into R1: the broken /nexit-land home
link and /apple-icon.png 404 from A2-09, the public products
list bounding from B2-14, and checkout wording and
shipping-zone dead-end basics from A2-22 where the A2-01 and
A2-05 files were already being touched.
Evidence: [evidence/r1-tests.txt](evidence/r1-tests.txt),
78 runtime checks on disposable r1-test marker records,
cleaned up afterwards (0 marker users, products,
subscriptions, and payment rows remaining, temporary admin
deleted). The first full run passed 74 of 78; the 4 failures
were two test-payload mistakes and one wrong expected ledger
row count, all in the test script, fixed and rerun. The rerun
passed 77 of 78 with one transient dev-server 500 on /terms;
the page had passed in the first run and returned 200 with
its metadata twice on immediate recheck, so it is recorded
as a dev compile transient, not a product failure.

- A2-01: Buy Now now carries only product id, selected
  quantity, and an optional shipping city in the URL (home,
  store, product page, and related products). Checkout
  refetches the product, so the summary name, price, and
  stock are live server values; quantity is honoured and
  capped by live stock with a bilingual notice when capped,
  and an out-of-stock or failed load shows an honest state
  instead of a checkout. The legacy buyNow JSON parameter is
  still accepted for its id and quantity only; every other
  field in it is ignored. Runtime: quantity 3 order accepted
  at 3 x 80 + 50 shipping = 290 with stock decremented by 3,
  and a tampered-price total was rejected by the server.
- A2-02: portal and chat-bubble replies send the selected
  conversationId, and the messages API now actually replies
  into the named conversation (before, the id was validated
  and then the newest open ticket was used). Unknown ids are
  404, closed tickets 409, and the clients follow the thread
  the server used. Runtime: a reply to the older of two open
  tickets landed in that ticket and was present after reload.
- A2-03: company role is derived from the session during
  render instead of state that started false, so company
  deep links to subscriptions, contracts, and invoices no
  longer bounce to the overview. A wrong username segment is
  canonicalized to the signed-in user, preserving the
  section. Runtime: company session and all three deep links
  serve 200; the redirect itself is client-side and was
  verified by code inspection, not a browser session.
- A2-05: zero stock is zero everywhere (the stock || 99
  masking is gone from store, product page, and cart adds).
  Store cards disable Buy Now with an out-of-stock label,
  home cards do the same, the store list renders loading,
  load-failure with retry, and empty as three distinct
  states, and favorite and wishlist toggle failures toast
  instead of failing silently. Runtime: zero-stock product
  reports stock 0 from the API and its order is rejected
  server-side.
- A2-06: one domain identity. nexitsolu.com is the
  operational domain (emails, invoice documents), so
  metadataBase, canonicals, sitemap, robots, JSON-LD, and
  the portal invoice email all use it through one constant
  (lib/shared/site-metadata.ts); nexit-solutions.com and
  nexitweb.com references are gone, and the invented JSON-LD
  social profiles were removed. Main public pages gained
  their own metadata from the existing bilingual hero copy
  (services digital, hardware, and hosting, store, about
  team and tech support, resources case studies, tech
  insights, infrastructure, industries, and advanced
  infrastructure, privacy, terms, and the three tools
  pages), with Arabic title and description carried as meta
  entries because language is still client-side only
  (A2-12). Existing metadata pages gained canonicals on the
  same domain. Detail pages under a category segment inherit
  the category metadata until they get their own.
- C2-01: subscription payments are recorded in a payment
  ledger (lib/subscriptions/subscription-payments.ts). No
  payment table exists and no schema change is allowed in
  this phase, so each collected payment is an ActivityLog
  record with action SUBSCRIPTION_PAYMENT and amount, date,
  source, and period in metadata, written in the same
  transaction as the subscription change. Initial, renewal,
  and reactivation payments are recorded; the admin renewal
  dialog asks for the amount collected, prefilled with the
  subscription price. Collected subscription revenue is the
  sum of payment records plus the stored amount once for
  legacy subscriptions with no payment record yet. The first
  renewal, reactivation, or amount edit of a legacy
  subscription materializes a legacy-baseline record at the
  old amount, dated at its creation, so amount edits only
  change future prices and never rewrite collected history.
  A dedicated payment table remains the Phase 4 schema item.
  Runtime on a marker subscription: baseline 28,000 EGP,
  initial 1,000 and renewal 1,200 took collected to 30,200,
  an amount edit to 9,999 moved nothing, a legacy 700
  subscription edited to 5,000 still counted 700, and its
  800 renewal added exactly 800.
- A2-09 partial: the home About link now points to
  /about/nexit-land and the apple icon points at the
  existing /icon.svg (both verified 200). The rest of A2-09
  stays in R2.
- B2-14 partial (public part): GET /api/products is bounded
  and paginated with the shared pagination contract
  (page and pageSize, max 100, envelope response, malformed
  params 400, search by name, Arabic name, and category);
  the legacy bare-array shape stays for existing callers but
  is capped. Store, home, and related products request the
  first 100. Runtime: envelope, cap, 400, legacy array, and
  marker search all verified against a 117-product catalogue.
  The rest of B2-14 stays in R3.
- A2-22 partial (basics): cash-on-delivery full payment is
  labelled Due on Delivery in the summary and confirm step,
  shipping shows calculated after city selection instead of
  Free before a city is chosen, and a shipping-zone load
  failure shows an error with retry instead of an empty
  governorate list. The rest of A2-22 stays in R2.

Verification: type check shows exactly the 3 baseline errors
with 0 new; verify-project.py PASS with 0 failures and 0
warnings; check-ui-controls.py unchanged at 43 total and 0
admin; locale parity 1,232 keys each with identical sets
(3 new store keys in English and Arabic); home 200 on the
dev server on port 3001. Port 3000 remains held by the stale
server from R0 and was not touched. No commit or push was
made, per instructions. The concurrent NexBot local-first
work was not touched.

## R2 product polish (done, pending joint review)

Scope: A2-07 to A2-31 and B2-10 to B2-13, B2-16 to B2-21, as assigned.
No commit, no push, no schema change, no build. Concurrent NexBot
local-first files were not touched.

Frontend:

- A2-07 sitemap now lists the advanced-infrastructure page, the four
  IT-infrastructure detail pages, and all 13 case-study and 13 article
  slugs with their real content dates, in trailing-slash form, without
  fake lastModified values. Store product pages stay out because they
  are database-driven and the sitemap is force-static; that remainder
  is documented in the file. Robots disallows admin, api, profile,
  auth, cart, and checkout paths.
- A2-08 the only two missing referenced assets were /og-image.png and
  /services/software-og.png. References now point at existing brand
  assets (/The-Nexit-Story.jpg, /services/software/Custom-Development.jpg)
  and false 1200x630 claims were removed. verify-project.py gained a
  check that literal public asset references exist (77 references, PASS).
- A2-09/A2-10 remainder: industries card call-to-action is a real link,
  team and API hero decorative cursor-pointer removed, PageHero uses
  Next Link, home and related-product heart/share work outside the
  product link, case-study and article share buttons share or copy the
  URL, the portal dedicated-support card opens messages, stat cards and
  support cards are real buttons.
- A2-11 branded bilingual not-found, error, and global-error boundaries
  plus loading boundaries for root, store, profile, and resources.
  Unknown routes return a real 404 (runtime-verified). An unknown
  product id still renders the client not-found view with HTTP 200
  because the product page is client-fetched; documented remainder.
- A2-12 safe improvement only: pre-paint script applies the saved
  language and direction before first paint, the choice persists in a
  one-year cookie mirrored from localStorage. Server-rendered copy is
  still English and there are no locale URLs; locale routing remains
  an owner decision.
- A2-13 unknown product tags fall back to the raw tag text.
- A2-14 named leftovers fixed: portal Status Found, Items Overview,
  Invoice, dollar icon, hardcoded EGP in Arabic, raw status codes and
  locale-less dates; advanced-infrastructure and hosting buying labels;
  contact placeholders and labels; cart modal currency. 65 new common
  locale keys in both languages, parity exact. The roughly 934 inline
  bilingual ternaries were not mass-migrated; partial by design.
- A2-15 raw controls 43 to 1. The remaining one is in the concurrent
  NexBot file that R2 must not touch. Admin stays 0.
- A2-16 labels, ids, and autocomplete added across login, register,
  corporate register, checkout, contact, tech-support, reviews, NexBot,
  support bubble, and portal settings and completion.
- A2-17 icon buttons labelled with 40px targets, hover-only card
  actions visible on focus and touch, nested Link and Button fixed on
  home, store, product, cart, and checkout, mobile menu text sizes and
  targets raised, social links labelled.
- A2-18 nav dropdown opens on focus and click with aria-expanded,
  menu roles, Escape returning focus; mobile menu is a labelled dialog
  with Escape and focus return; cart modal, support bubble, and portal
  modals carry dialog semantics and Escape. Full focus traps are not
  implemented; partial.
- A2-19 global focus outline removal deleted; a visible focus-visible
  ring replaces it.
- A2-20 image optimization enabled with remote patterns for
  admin-entered URLs, sizes added to 63 fill images, raw img converted
  on home, partners, case studies, and portal, localized alt text on
  detail pages and product imagery. The product lightbox keeps a raw
  img for arbitrary URLs with a real alt; partial.
- A2-21 portal fetches are array-guarded with per-section error banners
  and retry distinct from empty states, the Messages stat counts
  conversations, profile completion and change-password surface server
  errors, currency and statuses and dates are localized.
- A2-22 checkout validates Egyptian mobile numbers and transaction ids
  at every step, prefill fills empty fields only, saved governorates
  resolve to shipping zones, payment choices are radiogroups, steps are
  buttons. Hardcoded bilingual ternaries remain; partial with A2-14.
- A2-23 cart storage is sanitized, new items are stock-capped, and the
  cart page, cart modal, and checkout revalidate price and stock
  against the live product, removing unavailable lines with a toast.
  Cart entry with count added to navbar and mobile menu.
- A2-24 headline price is the unit price with a separate labelled
  shipping line; invented fallback shipping zones and prices removed;
  tabs have full keyboard semantics; gallery thumbnails are labelled
  with pressed state and image fallbacks.
- A2-25 reviews surface load, submit, and reply failures with retry,
  refetch when the session resolves, average and counts use approved
  reviews only in both the section and the product header, star rating
  is a radiogroup, dates are localized, author names are guarded.
- A2-26 NexBot message links are allowlisted (internal, http, https,
  mailto, tel); unsafe schemes render as plain text. Thumbs feedback
  posts to a new /api/ai/feedback endpoint recorded in the existing
  activity log with rating, language, and a capped excerpt only. Copy
  and share confirm or fall back to copy. One in-flight send at a time.
  Chat header keeps language toggle and a home exit.
- A2-27 guests see the support bubble with sign-in, NexBot, and contact
  paths. The fake Always Online line and fake unread dot are removed.
- A2-28 one shared governorate list stores the English zone-matching
  value with localized labels, legacy bilingual values still resolve,
  registration and corporate registration require terms and privacy
  consent and cross-link each other, success copy says to sign in,
  password minimum is 8 everywhere.
- A2-29 contact collects the phone it already accepted, clears after
  sending, and localizes placeholders; tech-support clears after
  sending and its service picker is pressed-state; managed-IT replaces
  alert and silent catch with toasts, prefills empty fields only,
  requires reachable guest contact details, and the locked panel links
  corporate registration beside contact.
- A2-30 logical positioning applied across every surface R2 touched
  (navbar, dropdown, mobile menu, bubble, NexBot, reviews, auth forms,
  portal modal, cards, badges). Not a full-site sweep and not
  screenshot-verified; partial.
- A2-31 an honest note under the home metrics says figures are based on
  project records and references are available on request. The metrics,
  testimonials, and case-study results themselves are unchanged owner
  claims and still need owner evidence; partial, flagged.

Backend:

- B2-10 change-password validates with zod, enforces the 8 to 200
  policy, rejects reusing the current password, and is throttled per
  account and IP. The portal parses the JSON error.
- B2-11 public product list and detail no longer include revenue,
  salesCount, or totalUnitsSold, and skip the order-items join for
  non-admins. Admins keep the aggregates.
- B2-12 one-megabyte body cap with 413 on the shared body readers, and
  rate limits on messages, reviews, favorites, wishlist, profile
  update, notifications, order cancel, pusher auth, admin send,
  change-password, product stats, and internal-auth failures. The
  limiter is still in-memory and single-instance, as documented.
- B2-13 zod validation on favorites, wishlist, profile update, and
  reviews, with unknown or inactive products returning 404 and
  concurrent toggle races tolerated.
- B2-16 product stats validates the type, throttles per IP and product,
  returns a plain 404 for unknown or inactive products, and leaks no
  error message or stack.
- B2-17 quotation confirmation to the submitted address is fully
  generic with no submitter-controlled text and an ignore-if-not-you
  line; the full submission goes only to the admin mailbox; a
  per-recipient limit joins the per-IP limit.
- B2-18 internal activity ingest keeps constant-time secret comparison,
  throttles failed guesses, validates and caps every field including
  metadata size, answers 400 for malformed payloads, and 500 when the
  row could not be stored. Without a configured secret it fails closed
  with 503 (runtime-observed).
- B2-19 admin categories GET has its inline admin gate, shipping GET
  shows active zones only to non-admins, and security headers are set
  site-wide: a baseline CSP matching actual loads, frame options,
  nosniff, referrer policy, permissions policy, and HSTS assuming
  production HTTPS. Owner to confirm the HSTS assumption.
- B2-20 framer-motion 11.18.2 installed as an exact direct dependency.
- B2-21 typecheck script added and ESLint 9 with eslint-config-next
  installed behind a flat config, so lint runs. It reports 674
  pre-existing problems (374 errors, 300 warnings); none were mass-fixed
  or hidden by weakening rules. typescript.ignoreBuildErrors stays on
  purpose because the 3 baseline type errors would break the build;
  npm run typecheck is the gate until they are fixed. Build not run.

Verification (evidence/r2-tests.txt):

- Runtime on port 3001: 45 checks passed, 2 harness issues since
  resolved (internal activity 503 is the fail-closed behaviour without
  a configured secret; marker cleanup then ran clean, deleting 1
  activity row and 1 quotation request, 0 remaining). Key pages 200,
  unknown route 404, security headers present, sitemap and robots
  content correct, og asset 200, stats 400 and 404 without stack,
  admin categories 401 unauthenticated, shipping public active-only
  (30 zones, 0 inactive), oversized body 413, feedback validation and
  write, quotation request 201 with a .invalid address, 31 internal
  home links all resolving. The public products list returned 0
  products from this database, so the revenue-field check is
  code-inspected plus empty-list runtime, not populated-list runtime.
- TypeScript: exactly the 3 baseline errors, 0 new.
- verify-project.py: PASS, including the new asset check.
- check-ui-controls.py: TOTAL 1 (concurrent NexBot file), 0 admin.
- Locale parity: exact, 1334 keys each by flattened count.
- Lint: runs, 674 pre-existing problems reported honestly.
- No commit, no push. Port 3000 untouched.

## R3 data and platform (done, pending joint review)

Scope: A2-32 to A2-36, B2-14 remainder, B2-22 to B2-29, C2-02,
C2-03, C2-04, C2-07, C2-09, C2-10, plus the dependency audit
left from R0 and the final consolidation. No commit, no push,
no schema change, no migration, no db push, no build.
Concurrent NexBot local-first files were not touched.
Evidence: [evidence/r3-tests.txt](evidence/r3-tests.txt),
78 of 78 runtime checks passed on disposable r3-test marker
records, cleaned up afterwards (0 marker users, products,
orders, invoices, and reviews remaining, temporary admin
deleted, test harness removed and answering 404 after).

Frontend:

- A2-32 mobile menu now carries account entry reflecting
  session state (sign in and register for guests, my account
  for customers, admin dashboard for admins) and the cart entry
  shows the item count. Theme toggle and scroll-to-top labels
  are bilingual locale keys; language toggle labels were
  already bilingual from earlier phases.
- A2-33 the root layout wrapper is a div with a skip-to-content
  link as the first focusable element, so each page keeps its
  own single main landmark instead of nested mains. Home HTML
  verified with exactly one main tag and the skip link present.
- A2-34 Lenis smooth scrolling never starts under
  prefers-reduced-motion and reacts to live preference changes;
  global CSS pauses marquees and decorative perpetual
  animation and disables smooth scroll behavior under reduced
  motion; scroll-to-top jumps instantly for those users.
- A2-35 portal invoice print isolates the invoice area with
  print CSS scoped by :has, so portal chrome and backdrop no
  longer print and ordinary pages still print normally. The
  invoice email already used the official nexitsolu.com domain
  from R1; the remaining wrong-domain logo alt text is fixed.
- A2-36 dead code deleted after verifying zero imports:
  resources-dropdown, tools-dropdown, sections/tools (which
  also removes one of the three baseline type errors), and the
  unused theme-provider. Duplicated constants extracted: store
  category labels to lib/shared/store-categories.ts and the
  WhatsApp glyph to one shared component used by footer,
  mobile menu, contact, and corporate register. Splitting the
  2,180-line portal component remains a future refactor, not
  done blind in this phase.

Backend and data:

- B2-14 remainder: every non-admin list is bounded with the
  shared pagination contract (orders, invoices, subscriptions,
  messages, conversations, favorites, wishlist, managed IT,
  categories, subscription services, reviews with thread
  messages capped). Legacy callers keep the bare array capped
  at 500; page and pageSize return the envelope. Checkout now
  loads cart products in one batched query. Numbering no
  longer scans whole tables: the candidate starts above the
  latest issuance record and the greatest live number, then
  walks with exact existence checks; deleted numbers are still
  never reused (runtime-verified). A sequence table remains
  the Phase 4 replacement.
- B2-22 SQLite and LibSQL are gone: runtime db push at server
  start deleted, dead database-url helper deleted,
  create-admin.mjs rewritten against MariaDB with required
  environment values, LibSQL dependencies removed from
  package.json and the lockfile, standalone tracing no longer
  bundles the Prisma CLI for a runtime push, and .env.example
  lists every key the code reads with placeholders, including
  SMTP and the new maintenance secret. The real .env was never
  read or changed.
- B2-23 scheduled work has a design and a trigger instead of
  an in-process timer: lazy on-read enforcement stays, and
  POST /api/internal/maintenance runs global unpaid-order
  expiry with exactly-once restock plus honest counts
  (subscriptions past end, stale leads, old notifications),
  gated by an admin session or the MAINTENANCE_SECRET bearer
  token, idempotent, and recorded in the activity log. An
  external scheduler (hosting cron or timer) calls it; the
  design, suggested schedule, and the jobs deliberately not
  automated (retention deletion, reminders, billing, email
  retry) are documented in lib/shared/maintenance.ts.
  Runtime: marker stale order expired and restocked, second
  run expired 0, unauthenticated and wrong-secret calls 401.
- B2-24 review integrity: verified-purchase badge computed
  from real DELIVERED orders containing the product, with a
  bilingual moderation note in the reviews section; one review
  per customer and product across every status, so hidden or
  trashed reviews cannot be resubmitted without limit;
  duplicate check and create in a serializable transaction;
  customer reply writes commit together and are refused on
  hidden or trashed reviews. The unique constraint is Phase 4.
- B2-25 mail transport honors SMTP_PORT and SMTP_SECURE with
  exactly one attempt, never a blind second-port retry that
  could duplicate invoices; failures report whether they are
  ambiguous (the server may already have accepted the
  message); every message carries a plain-text alternative;
  the From address comes from SMTP_FROM or the authenticated
  SMTP_USER, with no hardcoded fallback. No real email was
  sent in tests; configuration and text derivation were
  verified as pure functions.
- B2-26 login runs a dummy bcrypt comparison for unknown
  accounts so timing does not enumerate users, error messages
  stay generic, and identifiers are normalized: email login is
  case-insensitive and username case variants work
  (runtime-verified). Admin MFA needs stored secrets and is an
  owner decision in the Phase 4 plan, not improvised here.
- B2-27 product create and update share one consistency rule
  set checked against effective values: price above zero,
  discount above zero and below price, category must exist,
  shipping zone names must exist. Matching trims names because
  live catalog data carries stray spaces (a category stored
  with a leading space was found by the runtime tests and
  would otherwise have broken every product save). Legacy
  inconsistent rows only block updates that touch price,
  discount, category, or zones.
- B2-28 cart validation is a pure module
  (lib/cart/cart-validation.ts): stored carts are shape-checked,
  capped at 100 lines, duplicate lines merged and re-capped by
  stock, discounts at or above price dropped, unsafe image
  schemes dropped, and every add including the first is
  stock-capped. Runtime-verified as pure functions.
- B2-29 health endpoint performs a SELECT 1 database check
  with a two-second timeout and answers ok or 503 degraded
  with status and time only, no connection details. Pagination
  page numbers are capped at 10000. Pusher is split into
  server and client modules so the server package and secret
  configuration never enter the client graph.
- C2-02 collected revenue can still double count an unlinked
  paid invoice for an order sale, so it now warns instead of
  staying silent: a dedupe heuristic (same customer, amount
  matching a paid order total or paid amount) feeds a
  dashboard warning with the invoice and order numbers, and
  creating a PAID unlinked invoice that matches returns a
  warning in the response. Revenue figures themselves are
  unchanged until the owner decides the definition; the
  standalone flag is Phase 4.
- C2-03 status vocabulary aligned: HIDDEN and QUOTED labels
  added to the shared map, legacy display labels documented,
  schema comments updated to match the transition table
  (comments only, no schema change), and the leads page uses
  the shared labels with the CONVERTED manual-target omission
  documented as deliberate.
- C2-04 invoice PDF and email both show amount paid and
  amount due, from the linked order paid amount or the full
  total when PAID, so the two documents agree. A partially
  paid standalone invoice still cannot be represented until
  the Phase 4 amountPaid column.
- C2-07 schema integrity still rests on application guards by
  design until Phase 4; R3 added the missing guards (product
  consistency, review uniqueness in code, duplicate-invoice
  warning, bounded lists, numbering without scans) and the
  written Phase 4 plan in
  [phase4-schema-plan.md](phase4-schema-plan.md).
- C2-09 subscription services seed exactly once ever, guarded
  by a seeded-once marker in the activity log that is
  backfilled on existing databases, so deleting every default
  service stays deleted. Runtime: seed header 0, marker
  present, service count unchanged; no real services were
  deleted in tests.
- C2-10 retention and orphan risks are enumerable through a
  read-only admin report, GET /api/admin/orphans: products
  with unknown category or shipping zone, duplicate review
  groups, orders paid above total, suspected duplicate paid
  invoices, old pending-verification accounts, stale leads,
  and retention counts including the NUMBER_ISSUED rows that
  must never be pruned while numbering depends on them.
  Nothing is deleted or repaired by the report.

Dependency audit (from the R0 note): npm audit reported 30
vulnerabilities after the framework upgrade. Removing the
LibSQL dependencies took it to 29, and `npm audit fix` without
--force took it to 7 (1 moderate, 6 high, 0 critical) with
lockfile-only changes and no package.json version changes, so
no major upgrades were smuggled in. The remaining 7 each need
a breaking major upgrade and are owner decisions, not silent
fixes: next 16.5.3, nodemailer 10.6.7, zod 4.6.7, and prisma
6.12.0 as the suggested fix for the prisma and effect chain
(a downgrade across a major, to be evaluated, not applied).
Type check and runtime tests were rerun after the audit fix.
Lint still reports the 674 pre-existing problems from R2;
they were not mass-fixed and rules were not weakened. New R3
files are lint-clean.

Verification (evidence/r3-tests.txt):

- Runtime on port 3001: 78 of 78 checks passed. The first run
  passed 65 of 78 and found a real data trap: a live category
  name stored with a leading space, which the first version
  of product validation rejected; validation now matches
  trimmed names and the rerun passed 78 of 78. Marker records
  cleaned up with zero remaining, temporary admin deleted,
  harness removed and answering 404, home 200 on 3001.
- TypeScript: exactly 1 baseline error remains (profile
  dashboard section comparison TS2367), down from 3. The
  sections/tools error is gone with the dead file, the
  activity-log error is gone after the audit-fix dependency
  updates, and a profile useState typing error was fixed.
  Zero new errors. typescript.ignoreBuildErrors stays until
  that last error is fixed; npm run typecheck is the gate.
- verify-project.py: PASS, 0 failures, 0 warnings.
- check-ui-controls.py: TOTAL 1 (concurrent NexBot file),
  0 admin, unchanged.
- Locale parity: exact, 1341 keys each by flattened count
  (7 new common keys in English and Arabic).
- No commit, no push. Port 3000 was answering 200 when
  checked and was not touched; verification ran on 3001.

## Final consolidation (all 70 findings)

Final status across R0 to R3, per the table below: 57 fixed,
13 partially fixed, 0 deferred outright. Every partial item
names its remainder, and every remainder is either an owner
decision, a Phase 4 schema item in
[phase4-schema-plan.md](phase4-schema-plan.md), or a named
future refactor. Runtime checks across phases: R0 65, R1 78,
R2 45, R3 78, total 266 checks on disposable marker records,
all cleaned up, temporary admins deleted, no real records
modified, no real email sent, no commit or push at any phase.

Partial remainders, honestly: A2-12 locale URLs, A2-14 inline
bilingual ternary mass migration, A2-18 full focus traps,
A2-20 product lightbox raw img, A2-30 full RTL sweep with
screenshots, A2-31 owner evidence for home metrics and
testimonials, B2-21 lint debt and ignoreBuildErrors until the
last type error is fixed, B2-23 retention and billing jobs,
B2-26 admin MFA, C2-02 revenue definition and standalone
flag, C2-04 standalone partial payments, C2-07 structural
schema integrity, C2-10 retention periods and deletion jobs.

Owner actions and decisions at joint review:

1. Stop the stale dev server on port 3000 if it is still the
   pre-upgrade process, then start fresh with npm run dev so
   localhost:3000 serves the current code. Port 3000 answered
   200 during R3 and was left untouched.
2. Set ACTIVITY_LOG_INTERNAL_SECRET (middleware logging is off
   until then), NEXTAUTH_URL to the real public origin
   (password reset links are built from it), GEMINI_MODEL to a
   stable model on the production key, and MAINTENANCE_SECRET
   plus an external scheduler calling
   POST /api/internal/maintenance.
3. Verify SMTP with a real mailbox (host, port, secure mode,
   From matching the authenticated account) before relying on
   password reset, invoice, quotation, or lead email. No real
   email has been sent in any phase.
4. Rotate credentials that were ever exposed in the old code
   and history: reserved admin password, default-password
   accounts, database credentials if the old fallback was real,
   Pusher secret, SMTP password. This remains owner-side.
5. Confirm the revenue definition (collected-only assumption,
   cash on delivery counting only when delivered) and whether
   unlinked paid invoices are legitimate standalone sales.
6. Confirm production is HTTPS-only so the HSTS header added
   in R2 is correct, and provide evidence or corrected figures
   for the home metrics and testimonials (A2-31).
7. Decide the Phase 4 items in order: backup and migration
   baseline first, then the owner decisions listed in the
   schema plan (retention, document correction, billing,
   currency, MFA, Favorite versus Wishlist).
8. Decide the breaking dependency upgrades left by npm audit
   (next 16, nodemailer 10, zod 4, prisma chain) as separate
   tested tasks, and whether to fix the last type error so
   ignoreBuildErrors can be removed.
9. Review and commit the whole uncommitted tree when ready;
   nothing in R0 to R3 has been committed or pushed.

## Per-finding status (all 70)

| ID | Severity | Phase | Finding | Status |
|---|---|---|---|---|
| A2-01 | High | R1 correctness | Buy Now ignores the selected quantity and trusts URL-supplied product data for the summary | Fixed in R1, pending joint review |
| A2-02 | High | R1 correctness | Support replies do not send the selected conversation id | Fixed in R1, pending joint review |
| A2-03 | High | R1 correctness | Company deep links can bounce to overview, and the profile username in the URL is never checked | Fixed in R1, pending joint review |
| A2-04 | High | R0 urgent | No password recovery, checkout redirect is dropped, and auth pages have no language switch | Fixed in R0, pending joint review |
| A2-05 | High | R1 correctness | Store masks zero stock, and load failure looks like an empty catalogue | Fixed in R1, pending joint review |
| A2-06 | High | R1 correctness | Page metadata covers 9 of 82 non-admin pages and the domain identity conflicts | Fixed in R1, pending joint review |
| A2-07 | Medium | R2 product polish | Sitemap omits public detail pages and robots allows private areas | Fixed in R2 (product pages documented remainder), pending joint review |
| A2-08 | Medium | R2 product polish | Referenced public assets are absent from this source copy | Fixed in R2, pending joint review |
| A2-09 | Medium | R2 product polish | One broken internal link and several dead affordances | Fixed in R2, pending joint review |
| A2-10 | Medium | R2 product polish | Dead buttons on product cards, articles, case studies, and portal support | Fixed in R2, pending joint review |
| A2-11 | Medium | R2 product polish | No loading, error, or not-found boundaries anywhere | Fixed in R2 (unknown product HTTP status documented), pending joint review |
| A2-12 | Medium | R2 product polish | Language is client-only with an English first paint and no locale URLs | Partially fixed in R2 (persist and pre-paint; locale URLs are an owner decision) |
| A2-13 | Medium | R2 product polish | Unknown product tags render as raw translation keys | Fixed in R2, pending joint review |
| A2-14 | Medium | R2 product polish | Hardcoded bilingual strings bypass locales, with English-only and wrong-currency leftovers | Partially fixed in R2 (named leftovers and currency; ternary mass migration remains) |
| A2-15 | Medium | R2 product polish | Remaining non-admin raw form controls: 43 in 12 files | Fixed in R2 (43 to 1, remainder is concurrent NexBot file), pending joint review |
| A2-16 | Medium | R2 product polish | Labels are placeholder-only or unassociated, and autocomplete is missing | Fixed in R2 on touched surfaces, pending joint review |
| A2-17 | Medium | R2 product polish | Icon-only, hover-only, tiny, and nested interactive controls | Fixed in R2 on touched surfaces, pending joint review |
| A2-18 | Medium | R2 product polish | Menus and dialogs lack keyboard and focus behaviour | Partially fixed in R2 (keyboard and dialog semantics; no full focus traps) |
| A2-19 | Medium | R2 product polish | Global CSS removes focus outlines on form controls | Fixed in R2, pending joint review |
| A2-20 | Medium | R2 product polish | Image handling: optimization off, no sizes, raw img tags, weak alt text | Partially fixed in R2 (optimization, sizes, alt; lightbox raw img remains) |
| A2-21 | Medium | R2 product polish | Portal data states conflate loading, empty, and error, and can crash on error payloads | Fixed in R2, pending joint review |
| A2-22 | Medium | R2 product polish | Checkout wording and validation mislead, and shipping-zone failure is a dead end | Fixed in R2 (ternary wording remains under A2-14), pending joint review |
| A2-23 | Medium | R2 product polish | Cart keeps stale prices and stock, and add-to-cart does not cap new items | Fixed in R2, pending joint review |
| A2-24 | Medium | R2 product polish | Product page folds shipping into the headline price and has tab and gallery gaps | Fixed in R2, pending joint review |
| A2-25 | Medium | R2 product polish | Reviews fail silently and the average includes pending reviews | Fixed in R2, pending joint review |
| A2-26 | Medium | R2 product polish | NexBot feedback is decorative and message links are unsanitized | Fixed in R2, pending joint review |
| A2-27 | Medium | R2 product polish | Support chat bubble is guest-invisible and shows fake presence | Fixed in R2, pending joint review |
| A2-28 | Medium | R2 product polish | Registration governorate values cannot match checkout zones, and consent and cross-links are missing | Fixed in R2, pending joint review |
| A2-29 | Medium | R2 product polish | Contact, tech-support, and managed-IT forms have silent or missing pieces | Fixed in R2, pending joint review |
| A2-30 | Medium | R2 product polish | RTL still relies on physical positioning in many places | Partially fixed in R2 (touched surfaces; no full sweep or screenshots) |
| A2-31 | Medium | R2 product polish | Home metrics and testimonials are hardcoded claims needing owner evidence | Partially fixed in R2 (honest note added; owner evidence still needed) |
| A2-32 | Low | R3 data/platform | Mobile navigation has no account or cart entry, and toggle labels are ambiguous | Fixed in R3, pending joint review |
| A2-33 | Low | R3 data/platform | Nested main landmarks and no skip link | Fixed in R3, pending joint review |
| A2-34 | Low | R3 data/platform | Reduced-motion is respected by the hero but not by smooth scroll or marquees | Fixed in R3, pending joint review |
| A2-35 | Low | R3 data/platform | Portal invoice print prints the whole page and shows a wrong-domain email | Fixed in R3, pending joint review |
| A2-36 | Low | R3 data/platform | Dead code and duplicated frontend constants will drift | Fixed in R3 (dead files deleted, shared category and WhatsApp modules; portal split remains a future refactor), pending joint review |
| B2-01 | Critical | R0 urgent | Critical, VERIFIED versions: Next.js 15.1.7 and React 19.2.0 are in the React2Shell RCE range | Fixed in R0, pending joint review |
| B2-02 | High | R0 urgent | middleware sends the internal log secret to a Host-derived origin | Fixed in R0, pending joint review |
| B2-03 | High | R0 urgent | guest Managed IT submission squats an unverified email as a company account | Fixed in R0, pending joint review |
| B2-05 | High | R0 urgent | unpaid PENDING orders hold stock indefinitely, with no cap or expiry | Fixed in R0, pending joint review |
| B2-06 | High | R0 urgent | checkout idempotency and payment reference uniqueness are check-then-create races | Fixed in R0, pending joint review |
| B2-07 | High | R0 urgent | AI chat cost is bounded by request count, not by tokens, and has no timeout | Fixed in R0, pending joint review |
| B2-08 | Medium | R0 urgent | Gemini API key travels in the URL, and history roles are client-forged | Fixed in R0, pending joint review |
| B2-09 | High | R0 urgent | owner list routes trust `session.user.id` without checking it exists | Fixed in R0, pending joint review |
| B2-10 | Medium | R2 product polish | change-password has no length policy, no throttling, and no validation | Fixed in R2, pending joint review |
| B2-11 | Medium | R2 product polish | public product endpoints disclose per-product revenue and sales volume | Fixed in R2, pending joint review |
| B2-12 | Medium | R2 product polish | rate limiting and body-size limits cover public forms only | Fixed in R2 (in-memory limiter limitation documented), pending joint review |
| B2-13 | Medium | R2 product polish | residual validation gaps on untouched customer routes (B-24 remainder) | Fixed in R2, pending joint review |
| B2-14 | Medium | R3 data/platform | non-admin lists are unbounded, and numbering scans whole tables | Fixed in R3 (all non-admin lists bounded with the shared pagination contract, checkout batched, numbering without whole-table scans; sequence table is Phase 4), pending joint review |
| B2-16 | Medium | R2 product polish | product stats endpoint is public, unthrottled, and leaks a stack trace | Fixed in R2, pending joint review |
| B2-17 | Medium | R2 product polish | quotation request emails an arbitrary address with attacker text | Fixed in R2, pending joint review |
| B2-18 | Medium | R2 product polish | internal activity ingest is weakly protected and unvalidated | Fixed in R2, pending joint review |
| B2-19 | Medium | R2 product polish | one admin GET has no inline gate, shipping GET exposes inactive zones, and no security headers are set | Fixed in R2 (HSTS assumes production HTTPS), pending joint review |
| B2-20 | Medium | R2 product polish | framer-motion is imported 91 times but is not a direct dependency | Fixed in R2, pending joint review |
| B2-21 | Medium | R2 product polish | build ignores TypeScript errors and lint cannot run | Partially fixed in R2 (lint runs with 674 pre-existing problems; ignoreBuildErrors kept on purpose) |
| B2-22 | Medium | R3 data/platform | SQLite remnants contradict the MariaDB runtime, and the env template is stale | Fixed in R3 (SQLite and LibSQL removed, env template complete), pending joint review |
| B2-23 | Medium | R3 data/platform | no cron, queue, or scheduled job exists for time-based work | Partially fixed in R3 (maintenance endpoint and scheduled-job design; retention, reminders, and billing need owner decisions and Phase 4) |
| B2-24 | Low | R3 data/platform | review integrity rests on moderation alone | Fixed in R3 (verified-purchase badge, one review per customer and product, transactional replies; unique constraint is Phase 4), pending joint review |
| B2-25 | Low | R3 data/platform | mail transport ignores configured port and retries ambiguously | Fixed in R3, pending joint review (no real email sent in tests) |
| B2-26 | Low | R3 data/platform | login enumeration, case sensitivity, and no admin MFA | Partially fixed in R3 (generic timing, case-insensitive email and username; admin MFA is an owner decision in the Phase 4 plan) |
| B2-27 | Low | R3 data/platform | product write validation allows inconsistent catalog data | Fixed in R3, pending joint review |
| B2-28 | Low | R3 data/platform | cart state is unvalidated local storage with a stock-cap bypass | Fixed in R3, pending joint review |
| B2-29 | Low | R3 data/platform | health endpoint does not check the database | Fixed in R3 (database health check, page cap, Pusher server and client split), pending joint review |
| C2-01 | High | R1 correctness | subscription renewal records no payment, and amount edits rewrite revenue history | Fixed in R1, pending joint review |
| C2-02 | Medium | R3 data/platform | collected revenue can double count an unlinked paid invoice for an order sale | Partially fixed in R3 (dedupe heuristic, invoice warning, dashboard warning; revenue definition and standalone flag are owner and Phase 4 decisions) |
| C2-03 | Medium | R3 data/platform | status vocabulary drift between transition table, schema comments, admin labels and UI | Fixed in R3, pending joint review |
| C2-04 | Medium | R3 data/platform | invoice PDF and email show no paid or remaining split for unlinked invoices | Partially fixed in R3 (paid and due split in PDF and email from linked order or PAID status; standalone partial payment needs the Phase 4 amountPaid column) |
| C2-07 | Medium | R3 data/platform | schema integrity load still rests on application guards; counts unchanged | Partially fixed in R3 (missing application guards added, orphan report, written Phase 4 plan; structural integrity is Phase 4) |
| C2-09 | Low | R3 data/platform | seed-on-read can resurrect subscription services an admin deleted on purpose | Fixed in R3 (seeded-once marker, deletions stay deleted), pending joint review |
| C2-10 | Low | R3 data/platform | retention and orphan risks are unchanged and now enumerable | Partially fixed in R3 (read-only orphan and retention report; retention periods and deletion jobs are owner and Phase 4 decisions) |

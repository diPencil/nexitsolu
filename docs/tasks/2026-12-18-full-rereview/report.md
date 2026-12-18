# Nexit full re-review report

Date: 2026-12-18. HEAD reviewed: 56d6c07 (feat(services): orderable service catalog with admin lead flow), working tree clean, dev server on localhost:3000. Read-only review: no code, config, schema, or data changed, no mutations, no build, no commit. Owner request: review again and find remaining problems.

## Executive summary

The dashboard fixes and service ordering held up: a regression check of every named Phase 0 to 5 and service-ordering fix found **no regressions** in code. The new problems live mostly outside the dashboard, in areas the first review covered lightly: public store and portal frontend, non-admin APIs, auth recovery, AI chat cost, and dependency currency.

**70 unique findings: 1 Critical, 13 High, 43 Medium, 13 Low** (75 raw across three audits, 5 duplicates merged: password reset, conversation id, domain identity, numbering scans, validation remainder). One finding needs action before any public deployment: the framework versions are in a known unauthenticated remote-code-execution range.

## Top 10

1. **B2-01 Critical:** Next.js 15.1.7 and React 19.2.0 are in the React2Shell RCE range (CVE-2025-55182 / CVE-2025-66478). Upgrade to a patched release before public exposure; rotate secrets if this build was ever public.
2. **B2-02 High SUSPECTED:** middleware sends the internal activity-log secret to a Host-derived origin; Host spoofing may exfiltrate it.
3. **B2-03 + A2-04 High:** guest Managed IT submission creates a company account for an unverified email, and there is no password reset or email verification anywhere to recover.
4. **B2-05 High:** unpaid PENDING orders hold stock indefinitely with no cap, expiry, or customer cancel.
5. **B2-06 High:** checkout idempotency and payment-reference uniqueness are check-then-create races with no database unique constraint.
6. **B2-07 High:** NexBot AI chat allows roughly 164k input characters per request at 30 requests/min/IP with no token budget or timeout; cost abuse risk. Gemini key also travels in the URL (B2-08).
7. **B2-09 High SUSPECTED:** nine owner list routes filter by session user id without checking it exists; an id-less session could return all customers data.
8. **C2-01 High:** subscription renewal records no payment, so renewed customers add 0 to collected revenue; amount edits rewrite revenue history.
9. **A2-01/A2-05 High:** Buy Now ignores selected quantity and trusts URL price for the summary; store masks zero stock as 99 and shows load failures as an empty catalogue.
10. **A2-02/A2-03 High:** support replies do not send the selected conversation id (wrong-thread risk); company portal deep links can bounce to overview on load.

## Coverage inventory

- Frontend: 82 non-admin pages of 104 routes, 120 tsx files scanned, locales 1,171 keys each identical, 249 href occurrences checked (115 unique literal targets, 1 broken), 43 raw non-admin controls in 12 files, SEO files and asset references.
- Backend: all 66 API route files, 120 handlers plus NextAuth; 81 inline ADMIN, 20 authenticated owner, 16 public or optional-session, 1 internal secret, 1 middleware-only ADMIN, 1 public 405 stub. Middleware, auth, AI, messaging, cart, rate limiting, validation, numbering, activity logging, package.json and lockfile, next.config.
- Data and regression: 26 Prisma models, every named prior fix spot-checked with file and line evidence, all 40 partial/deferred items reassessed (none silently fixed, none worsened).
- Runtime GET probing on localhost:3000: home, services index and categories, store, login, contact, NexBot, Managed IT, admin shell all 200 (trailing-slash 308 redirects are normal); admin stats unauthenticated 401; sitemap and robots 200; unknown page 404. Internal link crawl from home, services, store, contact: 34 links, broken or suspect: home link `/nexit-land/` 404 (real route is `/about/nexit-land`, A2-09), `/apple-icon.png` 404 (referenced in layout metadata), `/api/products/` returned about 594 KB in about 11 seconds on the dev server (unbounded payload, B2-14). Cart and checkout live under `/store/cart` and `/store/checkout`; bare `/cart` and `/checkout` 404 by design.

## Regression check

No regressions found. Verified still in place: delete guards 409 with counts, self and last-admin guards, temporary password shown once, admin error surfacing, invoice PDF amount due, server-recomputed totals, paid and approved document locks, 11-entity status transition table, cancel restock exactly once, COD paidAmount honest, leads admin surface with PENDING badge and guarded conversion, subscription renew and expiry on read, single checkout with idempotency key, pagination bounds, rate limits, build script free of db push, admin raw controls 0 (43 total), service catalog 6 categories and 31 details complete against pages, sitemap, form and API with honeypot and dedupe, hero present, em dash count 0 across app, components, locales, docs and lib, i18n parity 1,171 to 1,171. Three partials remain partial by design: subscription renewal payment recording (C2-01), zod coverage (15 mutating routes without schema), numbering scans (B2-14).

## Findings table

Proposed fix phases: R0 urgent (security and money correctness), R1 correctness (High), R2 product polish (Medium frontend and API), R3 data and platform (schema-adjacent, deferred items, Low). Effort S under half a day, M one to three days, L over three days. Full evidence, impact, and fix approach per finding are in the three child audits kept with this task working papers.

| ID | Severity | Status | Finding | Phase | Effort |
|---|---|---|---|---|---|
| A2-01 | High | VERIFIED | Buy Now ignores the selected quantity and trusts URL-supplied product data for the summary | R1 correctness | S |
| A2-02 | High | VERIFIED | Support replies do not send the selected conversation id | R1 correctness | S |
| A2-03 | High | VERIFIED | Company deep links can bounce to overview, and the profile username in the URL is never checked | R1 correctness | S |
| A2-04 | High | VERIFIED | No password recovery, checkout redirect is dropped, and auth pages have no language switch | R0 urgent | M |
| A2-05 | High | VERIFIED | Store masks zero stock, and load failure looks like an empty catalogue | R1 correctness | S |
| A2-06 | High | VERIFIED | Page metadata covers 9 of 82 non-admin pages and the domain identity conflicts | R1 correctness | M |
| A2-07 | Medium | VERIFIED | Sitemap omits public detail pages and robots allows private areas | R2 product polish | S |
| A2-08 | Medium | SUSPECTED | Referenced public assets are absent from this source copy | R2 product polish | S |
| A2-09 | Medium | VERIFIED | One broken internal link and several dead affordances | R2 product polish | S |
| A2-10 | Medium | VERIFIED | Dead buttons on product cards, articles, case studies, and portal support | R2 product polish | S |
| A2-11 | Medium | VERIFIED | No loading, error, or not-found boundaries anywhere | R2 product polish | M |
| A2-12 | Medium | VERIFIED | Language is client-only with an English first paint and no locale URLs | R2 product polish | L |
| A2-13 | Medium | VERIFIED | Unknown product tags render as raw translation keys | R2 product polish | S |
| A2-14 | Medium | VERIFIED | Hardcoded bilingual strings bypass locales, with English-only and wrong-currency leftovers | R2 product polish | L |
| A2-15 | Medium | VERIFIED | Remaining non-admin raw form controls: 43 in 12 files | R2 product polish | M |
| A2-16 | Medium | VERIFIED | Labels are placeholder-only or unassociated, and autocomplete is missing | R2 product polish | M |
| A2-17 | Medium | VERIFIED | Icon-only, hover-only, tiny, and nested interactive controls | R2 product polish | M |
| A2-18 | Medium | VERIFIED | Menus and dialogs lack keyboard and focus behaviour | R2 product polish | M |
| A2-19 | Medium | VERIFIED | Global CSS removes focus outlines on form controls | R2 product polish | S |
| A2-20 | Medium | VERIFIED | Image handling: optimization off, no sizes, raw img tags, weak alt text | R2 product polish | M |
| A2-21 | Medium | VERIFIED | Portal data states conflate loading, empty, and error, and can crash on error payloads | R2 product polish | M |
| A2-22 | Medium | VERIFIED | Checkout wording and validation mislead, and shipping-zone failure is a dead end | R2 product polish | M |
| A2-23 | Medium | VERIFIED | Cart keeps stale prices and stock, and add-to-cart does not cap new items | R2 product polish | M |
| A2-24 | Medium | VERIFIED | Product page folds shipping into the headline price and has tab and gallery gaps | R2 product polish | S |
| A2-25 | Medium | VERIFIED | Reviews fail silently and the average includes pending reviews | R2 product polish | S |
| A2-26 | Medium | VERIFIED | NexBot feedback is decorative and message links are unsanitized | R2 product polish | M |
| A2-27 | Medium | VERIFIED | Support chat bubble is guest-invisible and shows fake presence | R2 product polish | S |
| A2-28 | Medium | VERIFIED | Registration governorate values cannot match checkout zones, and consent and cross-links are missing | R2 product polish | M |
| A2-29 | Medium | VERIFIED | Contact, tech-support, and managed-IT forms have silent or missing pieces | R2 product polish | M |
| A2-30 | Medium | VERIFIED | RTL still relies on physical positioning in many places | R2 product polish | M |
| A2-31 | Medium | SUSPECTED | Home metrics and testimonials are hardcoded claims needing owner evidence | R2 product polish | S |
| A2-32 | Low | VERIFIED | Mobile navigation has no account or cart entry, and toggle labels are ambiguous | R3 data/platform | S |
| A2-33 | Low | VERIFIED | Nested main landmarks and no skip link | R3 data/platform | S |
| A2-34 | Low | VERIFIED | Reduced-motion is respected by the hero but not by smooth scroll or marquees | R3 data/platform | S |
| A2-35 | Low | VERIFIED | Portal invoice print prints the whole page and shows a wrong-domain email | R3 data/platform | S |
| A2-36 | Low | VERIFIED | Dead code and duplicated frontend constants will drift | R3 data/platform | S |
| B2-01 | Critical | VERIFIED | Critical, VERIFIED versions: Next.js 15.1.7 and React 19.2.0 are in the React2Shell RCE range | R0 urgent | - |
| B2-02 | High | SUSPECTED | middleware sends the internal log secret to a Host-derived origin | R0 urgent | - |
| B2-03 | High | VERIFIED | guest Managed IT submission squats an unverified email as a company account | R0 urgent | - |
| B2-05 | High | VERIFIED | unpaid PENDING orders hold stock indefinitely, with no cap or expiry | R0 urgent | - |
| B2-06 | High | VERIFIED | checkout idempotency and payment reference uniqueness are check-then-create races | R0 urgent | - |
| B2-07 | High | VERIFIED | AI chat cost is bounded by request count, not by tokens, and has no timeout | R0 urgent | - |
| B2-08 | Medium | VERIFIED | Gemini API key travels in the URL, and history roles are client-forged | R2 product polish | - |
| B2-09 | High | SUSPECTED | owner list routes trust `session.user.id` without checking it exists | R0 urgent | - |
| B2-10 | Medium | VERIFIED | change-password has no length policy, no throttling, and no validation | R2 product polish | - |
| B2-11 | Medium | VERIFIED | public product endpoints disclose per-product revenue and sales volume | R2 product polish | - |
| B2-12 | Medium | VERIFIED | rate limiting and body-size limits cover public forms only | R2 product polish | - |
| B2-13 | Medium | VERIFIED | residual validation gaps on untouched customer routes (B-24 remainder) | R2 product polish | - |
| B2-14 | Medium | VERIFIED | non-admin lists are unbounded, and numbering scans whole tables | R3 data/platform | - |
| B2-16 | Medium | VERIFIED | product stats endpoint is public, unthrottled, and leaks a stack trace | R2 product polish | - |
| B2-17 | Medium | VERIFIED | quotation request emails an arbitrary address with attacker text | R2 product polish | - |
| B2-18 | Medium | VERIFIED | internal activity ingest is weakly protected and unvalidated | R2 product polish | - |
| B2-19 | Medium | VERIFIED | one admin GET has no inline gate, shipping GET exposes inactive zones, and no security headers are set | R2 product polish | - |
| B2-20 | Medium | VERIFIED | framer-motion is imported 91 times but is not a direct dependency | R2 product polish | - |
| B2-21 | Medium | VERIFIED | build ignores TypeScript errors and lint cannot run | R2 product polish | - |
| B2-22 | Medium | VERIFIED | SQLite remnants contradict the MariaDB runtime, and the env template is stale | R3 data/platform | - |
| B2-23 | Medium | VERIFIED | no cron, queue, or scheduled job exists for time-based work | R3 data/platform | - |
| B2-24 | Low | VERIFIED | review integrity rests on moderation alone | R3 data/platform | - |
| B2-25 | Low | VERIFIED | mail transport ignores configured port and retries ambiguously | R3 data/platform | - |
| B2-26 | Low | SUSPECTED | login enumeration, case sensitivity, and no admin MFA | R3 data/platform | - |
| B2-27 | Low | VERIFIED | product write validation allows inconsistent catalog data | R3 data/platform | - |
| B2-28 | Low | VERIFIED | cart state is unvalidated local storage with a stock-cap bypass | R3 data/platform | - |
| B2-29 | Low | VERIFIED | health endpoint does not check the database | R3 data/platform | - |
| C2-01 | High | VERIFIED | subscription renewal records no payment, and amount edits rewrite revenue history | R1 correctness | - |
| C2-02 | Medium | VERIFIED | collected revenue can double count an unlinked paid invoice for an order sale | R3 data/platform | - |
| C2-03 | Medium | VERIFIED | status vocabulary drift between transition table, schema comments, admin labels and UI | R3 data/platform | - |
| C2-04 | Medium | VERIFIED | invoice PDF and email show no paid or remaining split for unlinked invoices | R3 data/platform | - |
| C2-07 | Medium | VERIFIED | schema integrity load still rests on application guards; counts unchanged | R3 data/platform | - |
| C2-09 | Low | SUSPECTED | seed-on-read can resurrect subscription services an admin deleted on purpose | R3 data/platform | - |
| C2-10 | Low | VERIFIED | retention and orphan risks are unchanged and now enumerable | R3 data/platform | - |

## Checked and found OK

- Admin gating, mass-assignment posture, password hashing and safe user selection, ownership checks on touched routes, Pusher private channel auth, server-side checkout money recomputation with atomic stock decrement, public form validation and throttling, no hardcoded secret fallbacks.
- Locale parity and service-ordering CTAs, quotation request form preselection, checkout idempotency presence, auth error handling, RTL structure and accessibility positives already in place.
- All prior dashboard fixes listed in the regression check above; 40 partial/deferred items unchanged in status, two recommended down one severity notch because their harmful halves are gone.
- Absent by design or confirmed missing and reported as findings where relevant: password reset, email verification, MFA, file uploads, newsletter system, cron or queue, raw SQL, eval.

## Honest limits

Static code evidence plus GET-only runtime probing. No authenticated browser session, no real email send, no payment, no database writes, no load test. SUSPECTED items need the confirmation named in the child audits. Public asset presence was checked against the text copy, which excludes images, so A2-08 needs Windows verification. Local DB credential staleness and SMTP delivery remain owner-side checks from before.

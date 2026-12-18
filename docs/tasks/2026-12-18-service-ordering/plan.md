# Service Ordering, Plan

Date: 2026-12-18. Owner request: fix the problems and make
services actually orderable by customers, with requests reaching
admin correctly. No commit, no push, no schema change, no
migration, no build.

## Problem

There was no /services index, no order call to action on any of
the 6 category pages or 31 detail pages, three it-accelerators
cards linked to routes that do not exist, three accelerator
titles rendered as raw locale keys, the hosting plan button did
nothing, the digital design page was orphaned, two mobile menu
links returned 404, the contact form anchor did not exist, and
the footer newsletter button was dead. The quotation request
form had five generic English options, no phone input, and no
preselection.

## Approach

1. One service catalog (`lib/shared/service-catalog.ts`) listing
   all 6 categories and 31 detail services with slug, href,
   locale label key, and English label. The index page, page
   calls to action, the request form, the sitemap, and the API
   all read from it.
2. New /services index with category cards, detail links, and a
   request call to action per category and per detail service.
3. PageHero request call to action on every category and detail
   page, plus a card-level request link on category pages.
   Managed IT keeps its embedded form and gains consistency
   links only. Hosting plan buttons link to the request form
   with the plan preselected.
4. Quotation request form: searchParams preselection with a
   Suspense boundary, grouped service select for all categories
   and details with localized labels, phone input, optional
   company, budget, and timeline, honeypot, logged-in prefill,
   client validation, error surfacing, double-submit guard, and
   a success screen showing the reference id.
5. API: schema extended with serviceSlug, plan, budget,
   timeline, and honeypot. The server composes the stored
   service label (prefix "Service order:", slug, plan, at most
   191 characters) and a structured message block. Rate limit
   unchanged, admin notification carries the service, email
   stays best effort, identical resubmission inside two minutes
   returns the existing lead.
6. Admin leads already list, search, and convert with the
   service text; verified, not rewritten.
7. Broken links fixed, missing locale keys added in English
   and Arabic, footer newsletter wired to the existing contact
   endpoint with subject Newsletter.

## Verification

Runtime checks on the local database with disposable marker
records only, cleaned up and confirmed zero. Page and link
crawl checks, TypeScript against the 3-error baseline,
verify-project, UI controls scan, em dash scan, locale parity.

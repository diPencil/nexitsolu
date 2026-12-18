# Service Ordering, Report

Date: 2026-12-18. Status: implemented on Windows, left
uncommitted for owner review. No commit, no push, no schema
change, no migration, no build. HEAD remains 2a7be37.

## What a customer can do now

1. Open /services and see all 6 categories with their detail
   services. Every category and every detail service has a
   request link, and every card links to its category page.
2. Open any category or detail page and use the Request This
   Service button in the hero, or the request link under any
   category card. Hosting plan buttons open the request form
   with that plan preselected. Managed IT keeps its embedded
   multi-step form and also links to the general request form.
3. The request form at /quotation/request preselects the
   service (and plan) from the link, offers all 6 categories
   and 31 detail services in a grouped localized select, and
   collects name, email, optional phone, optional company,
   optional budget, optional timeline, and project details.
   Logged-in customers get name, email, and phone prefilled.
   A honeypot field and a double-submit guard protect the
   form. Success shows the request reference id.
4. The lead reaches admin quotation requests with the service
   in the service column, for example "Service order: Graphic
   Design and Visual Identity (digital/graphic-design)", a
   structured message block starting with
   "[service-order:digital/graphic-design]" plus Service,
   Plan, Budget, and Timeline lines, an admin notification
   naming the service, and the sidebar PENDING badge counting
   it. Admin search finds service orders by that text, and
   converting a lead carries the service into the quotation
   line. A guest lead still needs an existing customer account
   chosen by admin before conversion, by design.

## Also fixed

- Three it-accelerators cards pointed at nonexistent routes;
  they now use business_intelligence, managed_it, and
  cloud_transformation.
- Missing accelerator title keys (automation, analytics, bi)
  added in English and Arabic; no raw keys render.
- Mobile menu case studies and tech insights links corrected.
- Contact form now has id="contact-form" for the hero anchor.
- Orphan digital design page linked from the digital category
  page and the services index.
- Footer newsletter wired to the existing contact endpoint
  with subject Newsletter, with success and error feedback, so
  subscriptions land in admin contact messages. This is a
  contact-message capture, not a mailing list provider.
- All Services entries added to navbar, mobile menu, and
  footer; sitemap includes /services, every category and
  detail page, and the request page.

## Verification (executed on Windows, local dev server)

Evidence: [evidence/runtime-tests.txt](evidence/runtime-tests.txt)
and [evidence/static-checks.txt](evidence/static-checks.txt).

- Runtime suite 57/57 PASS with disposable marker records
  (service-order-test-<timestamp>@example.invalid): 22 page
  checks at 200 including /services, all 6 categories, sample
  details, and preselected request URLs; 127 internal links
  crawled from service surfaces, all 200.
- Two guest service orders (digital graphic design with
  budget and timeline, hosting-vps with Professional plan)
  stored with composed service text and structured message,
  phone and company stored; identical resubmission
  deduplicated to the same lead; honeypot and unknown slug
  rejected 400; generic legacy quote still accepted;
  newsletter contact message created.
- Temporary admin listed and searched the leads, opened the
  detail, saw the notification naming the service, and the
  PENDING badge count moved 0 to 3. Converting the first lead
  with a marker customer and an admin price created a
  quotation whose line carries the service text.
- Cleanup confirmed zero leftovers across users, leads,
  quotations, notifications, contact messages, and activity
  logs. The temporary test harness route was removed after
  the run.
- TypeScript: the same 3 baseline errors, 0 new (stale
  generated types from the removed test harness were cleaned
  before the final run). verify-project PASS 0 failures,
  0 warnings. UI controls 43 total, down from 49, 0 in admin.
  Locale parity EN 1171, AR 1171, identical key sets. Em dash
  scan of changed files: 0.

## Honest gaps

- Email delivery is unverified: admin and customer email
  remains best effort after the lead is saved, and marker
  addresses skip SMTP by design. The owner still needs to
  verify SMTP.
- Converting a guest lead requires an existing customer
  account; no account is invented.
- The newsletter captures contact messages; there is no
  mailing list, unsubscribe, or campaign sending.
- Arabic rendering was checked through locale parity and the
  shared RTL layout, not through an authenticated Arabic
  screenshot pass in this task.
- Company prefill is not available because the profile has no
  company field; name, email, and phone prefill only.

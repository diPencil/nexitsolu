# NexBot local-first redesign: plan

Owner request 2026-12-18: the chatbot should have very many ready replies
and suggestions so it does not consume API tokens, and should learn from
the questions it receives.

## Design

1. Local knowledge base from real content only: the 6 service categories
   and 31 subservices from lib/shared/service-catalog.ts, subscription
   services and plans and store categories from the database, and FAQs
   for ordering, quotations, invoices, subscriptions, support, and
   contact from actual site facts. English and Arabic answers. No
   invented prices or claims.
2. Matcher without AI: Arabic and English normalization, keyword and
   fuzzy scoring with confidence. High confidence answers instantly
   with zero tokens. Suggestion chips initially and after answers.
3. Gemini fallback only below the confidence threshold, respecting the
   rate limit, input cap, timeout, and header key handling from the
   parallel re-review fixes. AI answers are cached by normalized
   question so repeats cost zero tokens. Unknown questions with no AI
   available get suggestions and contact or service-order links.
4. Supervised learning: fallback and low-confidence questions are
   logged admin-only with PII stripped. An admin reviews, edits, and
   approves an answer; approved answers are then served locally.
   Storage reuses the existing ActivityLog table, no schema change.
5. Stats: local, cache, approved, AI, and unknown counters with the
   local ratio, visible in the admin NexBot learning page.

## Coordination

The re-review fixes agent owns NexBot caps. New files first, shared
route and chat UI integrated last after re-checking the Windows diff,
preserving the caps work. No commit or push before joint owner review.

# NexBot knowledge base expansion, report

## Result

Intents grew from 81 to 430, all answered locally with zero
Gemini tokens on a confident match:

- 44 original manual FAQs, 31 service details, 6 categories.
- 139 new hand written customer FAQs: greetings and contact,
  pricing and payment, ordering and account, store and delivery,
  complaints and escalation, subscriptions and hosting, managed
  IT and support, software, digital, hardware, company trust,
  objections and ownership, careers and partnerships, technical
  terms explained simply, Egyptian dialect phrasing throughout.
- 186 deep per-service intents (31 services x 6 question types:
  includes and deliverables from real locale overview and
  features, who needs it, process, timeline factors, pricing
  process, after delivery support and revisions).
- 24 per-category intents (6 categories x process, timeline,
  pricing, audience).

Total keywords: 3,809 English and Arabic phrases.

## Honesty rules applied

No invented prices, timeline guarantees, client names, statistics
or policies. Scope-dependent answers explain the process and route
to a free quotation request. Unknown policy items (VAT treatment,
installments, deposit, quotation validity, delivery areas and
times, returns and warranty conditions) route to the admin team.

## Matcher performance

An inverted token index plus prefix buckets means only candidate
intents are scored. Measured locally at about 4.6 ms per question
over the full 430 intent base. Extra approved intents keep their
priority bonus, admin learning and stats are unchanged.

## Verification

See evidence/runtime-tests.txt. Keyword sweep: every one of the
3,809 keywords matches its own intent, every suggestion chip
matches an intent, 191 of 191 customer-style paraphrases (dialect,
polite forms, misspellings, mixed language) match locally, and
gibberish still falls back with suggestions.

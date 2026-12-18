# NexBot knowledge base expansion, plan

Owner request 2026-12-18: the bot should have very large data,
every question that could cross a customer mind, answered locally
with zero API tokens where possible.

Scope: expand lib/ai knowledge from 81 intents to comprehensive
coverage. Deep per-service intents for all 31 catalog details
(includes, audience, process, timeline, pricing, after delivery),
per-category intents, and hand written customer FAQs (pricing,
payment, account, store, subscriptions, hosting, managed IT,
software, digital, hardware, trust, objections, careers, terms
explained, dialect phrasing). Real site facts only, no invented
prices, timelines, stats or policies. Matcher optimized with an
inverted token index so hundreds of intents stay fast.
No schema, migration, build, commit or push.

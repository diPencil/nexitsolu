# NexBot local learning and customer questions

Owner prioritized matching quality and using reviewed answers, then requested more likely customer questions. No admin redesign, migration, pricing change or external provider request.

## Changes

- lib/ai/nexbot-customer.ts adds twelve bilingual customer situations with separate needs, price factors, timeline factors and getting-started replies. Examples include a courier app, booking, online retail, sales leads, stock and billing, payment integration and office networks. No invented price or deadline.
- lib/ai/nexbot-kb.ts and nexbot-kb-expanded.ts register these and add four FAQs covering outages, performance, CRM versus ERP and scoping a new idea. Two overlapping small-talk phrases were replaced with distinct variants. The current catalog has 484 intents, including 52 new in this task.
- lib/ai/nexbot-context.ts resolves short follow-ups against recent user messages. Only a catalog intent can be selected. It skips successive qualifiers and stops at a topic change. Service chips send complete questions and exclude the current answer.
- lib/ai/nexbot-matcher.ts indexes exact phrases and restricts approved aliases. A generic word cannot win on its own. Equally supported approved aliases defer to the catalog. Exact reviewed questions are still checked first by the engine.
- lib/ai/nexbot-engine.ts reads current published answers without a per-worker 60-second cache. Similarity checks stay bounded to the latest 500 entries. Older exact questions remain available by resource key with normalized text verification. The extra database read cost has not been load tested. Approval claims a pending item and publishes in a transaction. Guarded updates protect reviewed status against stale dismissals and repeated logging.
- app/api/ai/chat/route.ts passes validated user turns only to local matching and avoids storing history-dependent AI replies as shared answers. Current local knowledge precedes old AI cache entries. app/nexbot/NexBotClient.tsx budgets up to 750 characters per history turn to leave room for the current 2000-character question.

## Verification

Node used the project TypeScript transpiler and executed the matcher and engine code. See evidence/before.txt and after-final.txt for customer prompts. The initial sweep found six overlaps. The first related chip check caught timing terms overriding some after-delivery questions. See sweep-initial.txt, related.txt and related-final.txt. The final all-intents.txt checks 4,126 keyword mappings and 3,366 chip occurrences, including 2,004 service-specific occurrences (346 distinct prompts). All mapped. This measures catalog consistency, not real-world accuracy.

evidence/routing.txt covers 16 route examples using the actual POST handler with in-memory Prisma fixtures and outbound fetch disabled. Additional assertions covered approvals, stale dismissals, alias conflicts, cache precedence, deletion and old exact answers. This does not prove live MySQL concurrency or provider behavior. No customer data or live learning records were used. No deployment or build.

tsc --noEmit --pretty false reports only the existing profile TS2367 (types.txt). check-ui-controls.py passes with one existing input in components/chat/nexbot-ai.tsx (controls.txt). Governance verification uses process-only Git safe.directory entries for the five pinned repositories (governance.txt).

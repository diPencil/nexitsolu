# NexBot local-first redesign: report

Owner request 2026-12-18: very many ready replies and suggestions so
the chatbot does not consume API tokens, and supervised learning from
the questions it receives.

## What was built

- lib/ai/nexbot-kb.ts: 81 intents with English and Arabic answers,
  keywords, suggestion chips, and links. 44 manual FAQs, 31 generated
  detail services, and 6 generated categories from the shared service
  catalog and locale labels. Real content only, no invented prices.
- lib/ai/nexbot-matcher.ts: Arabic and English normalization
  (diacritics, letter unification, leading article, light stemming),
  phrase, token, and fuzzy scoring with confidence and a 0.45
  threshold. Pure and database free.
- lib/ai/nexbot-engine.ts: approved answers first, cached AI answers,
  dynamic database answers for subscription services and plans and
  store categories with real names and amounts only when present,
  then the static matcher. Learning log, stats, cache, approve,
  dismiss, and delete, all stored in the existing ActivityLog table
  under nexbot-learning, nexbot-kb, nexbot-cache, and nexbot-stats
  categories. No schema change. Logged questions have emails and
  phones stripped and are capped in length. Database steps have
  timeouts so a slow pool never blocks a local answer.
- app/api/ai/chat/route.ts: local-first integration preserving the
  re-review caps (input budget, daily budget consumed only by real
  provider calls, timeout, key in header, untrusted history). Gemini
  is fallback only. AI answers are cached, fallback and unknown
  questions are logged for learning, and unknown answers return
  suggestions plus service-order and contact links, never a dead end.
- app/nexbot/NexBotClient.tsx and components/chat/nexbot-ai.tsx:
  8 initial suggestion chips in each language and follow-up chips
  under the latest bot answer.
- app/admin/nexbot/page.tsx plus app/api/admin/nexbot/route.ts:
  admin-only stats (local, cache, approved, AI, unknown, answered
  without AI percentage), pending questions with editable English
  and Arabic answers and keywords, approve and dismiss, approved
  list with delete. Nav item added to the admin System group.
  40 new admin.nexbot locale keys in both languages.

## Verification

Runtime on the local database and dev server, disposable marker data
cleaned up with zero leftovers and the temporary admin deleted:

- 16 known English and Arabic questions (greetings, services, logo,
  hosting price, order service, subscription renew, ERP, CCTV,
  hosting plans, subscription plans, support, store, payment,
  invoice PDF): all answered source=local with at least 3 chips.
  Measured local ratio on known questions: 16/16, zero Gemini calls.
- Unknown gibberish question: helpful fallback with chips, logged
  as pending, approved by a temporary admin through the real API,
  and the repeat question answered source=approved.
- Admin API unauthenticated 401, admin page and NexBot page 200.
- Matcher sweeps: all 787 keywords match their own intent, all 95
  unique chip messages match an intent, 81 unique ids.

The Gemini provider currently returns an error in this environment,
so the AI fallback path was verified through its honest unknown
fallback, logging, and chips, not through a successful provider
answer. Cache behavior was verified in the engine logic tests.

## Limits

- Approved-entry cache is per server process with a 60 second TTL.
- Stats and learning reuse ActivityLog; a dedicated table remains a
  Phase 4 schema decision.
- Heavy typos in short words fall through to fallback by design.
- Left uncommitted for joint owner review. No push, no schema, no
  migration, no build.

# Project Guide

System overview, stack, running, and deployment notes for NexIT Solutions
(Nexitweb). Laws: [constitution.md](constitution.md). Entry point:
[AGENTS.md](../AGENTS.md). Modules: [architecture/modules.md](architecture/modules.md).
Data model: [ERD.md](ERD.md). Risks: [workflow.md](workflow.md).

## What the system is

A hybrid platform for an Egyptian IT company, in one Next.js application:

- **B2B marketing site** — services (IT accelerators, digital, software,
  hardware, hosting/VPS, managed IT), resources, case studies, tools pages.
- **B2C store** — hardware catalog in EGP, cart, checkout with manual payment
  (cash on delivery, e-wallets, InstaPay with self-reported transaction ID;
  no payment gateway).
- **Customer/company portal** — orders, tracking, support messages,
  favorites/wishlist, and for company accounts: invoices, subscriptions,
  managed-IT contracts.
- **Admin dashboard** — products/categories/shipping zones, orders,
  invoices, quotations, customers, companies, subscriptions and catalogs,
  managed-IT and tech-support inboxes, suppliers, purchases, internal
  expenses, reviews, messages, activity log (mini-ERP).
- **NexBot** — AI chat backed by Google Gemini with a static knowledge base.

Scale at audit (2026-12-17): 81 public pages, 21 admin pages, 64 API
routes, 26 Prisma models. Bilingual English/Arabic with RTL, dark theme by
default. Content is database-backed; marketing articles/case studies are
hardcoded in code.

## Stack

| Area | Technology | Notes |
| --- | --- | --- |
| Framework | Next.js 15.1.7, App Router, standalone output, trailingSlash | React 19.2 |
| Language | TypeScript strict | `ignoreBuildErrors: true` is legacy debt; tsc baseline recorded in [workflow.md](workflow.md) |
| Database | Prisma 7, schema provider MySQL, MariaDB runtime adapter | SQLite/LibSQL remnants remain in scripts/config; no migrations yet (critical risk) |
| Auth | NextAuth v4, credentials only, JWT sessions, bcryptjs | Roles: ADMIN, CUSTOMER, COMPANY |
| Realtime | Pusher (server + client) | Public channels today: critical risk |
| AI | Google Gemini REST API | NexBot; key must move out of URL query |
| Mail | nodemailer SMTP | Invoice/quotation/quotation-request emails |
| PDF | pdf-lib + fontkit + arabic-reshaper | Invoice/quotation PDFs, EN/AR |
| UI | Tailwind CSS v4, shadcn/ui (58 primitives, 17 used), lucide icons | See [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) |
| i18n | Custom context + `locales/en.json`, `locales/ar.json` | Plus many inline language ternaries (debt) |
| Validation | zod is a dependency but unused | Hand-rolled checks today (debt) |
| Tests / CI | None | Recorded risk; add with first feature tasks |

`framer-motion` is imported widely but is not a direct dependency (works via
transitive hoisting; `motion` is the declared dependency) — recorded debt.

## Running locally

Prerequisites: Node.js 20+ (developed on 24), npm, MySQL/MariaDB.

```bash
npm install
npm run dev
```

Environment variable **names** (values never committed; `.env.example` is
incomplete and still documents a SQLite URL — known debt):

- `DATABASE_URL`
- `NEXTAUTH_URL`, `NEXTAUTH_SECRET`
- `PUSHER_APP_ID`, `PUSHER_KEY`, `PUSHER_SECRET`, `PUSHER_CLUSTER`,
  `NEXT_PUBLIC_PUSHER_KEY`, `NEXT_PUBLIC_PUSHER_CLUSTER`
- `GOOGLE_GENERATIVE_AI_API_KEY`
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`,
  `SMTP_FROM`

## Build and deployment — read the warning

- `npm run build` = `prisma generate && prisma db push --accept-data-loss &&
  next build`. **The db push step can drop data.** Never run the build
  script against a real database. Replacing it with migrations is a
  priority task ([workflow.md](workflow.md) risk register).
- Output is `standalone`. Production host, domain, and process manager are
  **unknown** in this repository (metadata references two different domains;
  recorded inconsistency). Confirm with the owner before any deployment
  work; do not invent deployment facts.
- Before any public production exposure, the critical security risks in
  [workflow.md](workflow.md) must be closed and credentials rotated.

## Route and API overview

- Public: `/`, `/about/*`, `/services/*`, `/resources/*`, `/tools/*`,
  `/store`, `/store/[id]`, `/store/cart`, `/store/checkout`, `/login`,
  `/register`, `/register/corporate`, `/profile/*`, `/quotation/request`,
  `/nexbot`, `/contact`, `/privacy`, `/terms`.
- Admin: `/admin/*` (dashboard, products, orders, invoices, quotations,
  customers, companies, subscriptions, subscription-plans,
  subscription-services, managed-it, tech-support, suppliers, purchases,
  internal-expenses, messages, contact-messages, reviews, activity,
  settings).
- API: `/api/*` grouped by domain (products, orders, invoices, quotations,
  subscriptions, messages, reviews, favorites, wishlist, profile, auth,
  ai, contact, tech-support, managed-it, corporate, categories, health)
  and `/api/admin/*` for admin operations. Authorization is per-route
  server-side; middleware only logs activity. Ownership map:
  [architecture/modules.md](architecture/modules.md).

## Governance verification

```bash
python docs/scripts/verify-project.py
python docs/scripts/check-ui-controls.py
```

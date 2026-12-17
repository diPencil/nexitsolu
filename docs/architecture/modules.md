# Module Map and Boundaries

Ownership map for every functional module. Laws:
[../constitution.md](../constitution.md). Entry point:
[../../AGENTS.md](../../AGENTS.md). Design contract:
[../DESIGN_SYSTEM.md](../DESIGN_SYSTEM.md).

## Import and boundary rules

1. A module imports another module only through its public surface: route
   handlers call `lib/<domain>` entry files; pages compose `components/*`;
   shared primitives come from `components/ui/*` and `lib/shared/*`.
2. Never reach into another module's internal files to bypass its public
   surface. If a shared need appears, promote it to `lib/shared` or
   `components/ui` in the same task and record it.
3. Dependency direction: `app` -> `components` -> `components/ui`;
   `app/api` -> `lib/<domain>` -> `lib/db`. `components/ui` depends on
   nothing above it. `lib` never imports from `app`.
4. Client components never import server-only lib domains (db, auth config,
   mail). The Pusher client/server split is legacy debt to fix, not copy.
5. No loose files in `lib/`, `components/`, or `components/ui/` roots;
   every file belongs to a domain/category folder.

## Public site modules (`app/`)

| Module | Routes | Owns |
| --- | --- | --- |
| Home | `/` | Hero, service cards, live featured store, testimonials, partners |
| About | `/about/nexit-land`, `/about/partners`, `/about/team`, `/about/tech-support` | Company story, partners, team, support ticket form |
| Services | `/services/it-accelerators/*`, `/services/digital/*`, `/services/software/*`, `/services/hardware/*`, `/services/hosting-vps/*`, `/services/managed-it` | Service detail template pages; managed-IT contract request form |
| Resources | `/resources/industries-solutions`, `/resources/it-infrastructure/*`, `/resources/advanced-infrastructure`, `/resources/case-studies/*`, `/resources/tech-insights/*` | Hardcoded articles/case studies data |
| Tools | `/tools/api-integrations`, `/tools/cms-plugins`, `/tools/payment-gateways` | Marketing pages only |
| Store | `/store`, `/store/[id]`, `/store/cart`, `/store/checkout` | Catalog, product detail, cart, manual-payment checkout |
| Auth | `/login`, `/register`, `/register/corporate` | Credentials sign-in, customer/company registration |
| Profile | `/profile`, `/profile/[username]/*` | Customer/company dashboard sections |
| Quotation | `/quotation/request` | Public quotation request form |
| NexBot | `/nexbot` | Full-page AI chat |
| Legal/contact | `/privacy`, `/terms`, `/contact` | Static legal pages, contact form |

## Admin modules (`app/admin/`)

Dashboard, products (with categories and shipping zones), orders, invoices,
quotations, customers, companies, subscriptions, subscription-plans,
subscription-services, managed-it, tech-support, suppliers, purchases,
internal-expenses, messages, contact-messages, reviews, activity, settings.
Admin pages are client components; every data call goes through
`/api/admin/*` with server-side ADMIN checks.

## API domains (`app/api/`)

Public catalog (products, categories), intake forms (register, corporate
register, contact, tech-support, quotations/request, managed-it, ai/chat),
customer-scoped (orders, invoices, subscriptions, favorites, wishlist,
messages, profile, reviews), admin (`/api/admin/*`), internal activity
logging, health. Known dangerous legacy endpoints are listed in the
[../workflow.md](../workflow.md) risk register and must not be copied as
patterns.

## Lib domains (`lib/`)

| Domain | Owns |
| --- | --- |
| `lib/auth` | NextAuth options, admin bootstrap (legacy risk) |
| `lib/db` | Prisma client singleton and legacy DB helpers |
| `lib/i18n` | Language context (EN/AR, RTL direction) |
| `lib/cart` | Cart context with localStorage persistence |
| `lib/activity` | Activity/audit logging |
| `lib/messaging` | Mail (SMTP), notifications, Pusher |
| `lib/subscriptions` | Subscription service catalog, seed, key helpers |
| `lib/ai` | NexBot knowledge base |
| `lib/shared` | Shared utilities (`cn`, formatting) — the public shared boundary |

## Component categories (`components/`)

| Category | Owns |
| --- | --- |
| `components/layout` | Navbar, topbar, footer, mobile menu, dropdowns |
| `components/sections` | Page hero/section templates, reviews section, tools section |
| `components/cart` | Cart modal |
| `components/chat` | Support chat bubble, NexBot ask box |
| `components/providers` | App providers, theme provider/toggle, smooth scroll |
| `components/feedback` | Confirm dialog, scroll-to-top |
| `components/profile` | Profile dashboard client and mobile nav |
| `components/types` | Ambient type declarations |
| `components/ui/*` | shadcn/ui primitives: actions, forms, overlays, navigation, data-display, feedback, layout, hooks |

## Cross-cutting boundaries

- Money figures are computed server-side from the database
  ([../constitution.md](../constitution.md) section 4).
- Schema changes follow the database gate and update
  [../ERD.md](../ERD.md) in the same task.
- External agent skills are references only; see
  [../tooling/skills.md](../tooling/skills.md).

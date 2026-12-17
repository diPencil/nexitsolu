# NexIT Solutions (Nexitweb)

Hybrid platform for an Egyptian IT company: B2B IT-services marketing site,
B2C hardware store (EGP, manual payment), customer/company portal, and an
admin dashboard with mini-ERP features (suppliers, purchases, internal
expenses), in one Next.js application. Bilingual English/Arabic with RTL,
dark theme by default.

## Governance — read first

- [AGENTS.md](AGENTS.md) — mandatory entry point for agents and developers.
- [Constitution](docs/constitution.md) — engineering laws and gates.
- [Project guide](docs/project-guide.md) — stack, running, deployment.
- [Workflow and risk register](docs/workflow.md) — task lifecycle and the
  current open risks. Read the risk register before deploying anything.

## Stack (summary)

Next.js 15.1.7 (App Router) + React 19 + TypeScript, Prisma 7 on MySQL,
NextAuth v4 credentials with JWT sessions, Pusher realtime, Google Gemini
(NexBot), nodemailer SMTP, pdf-lib documents, Tailwind CSS v4 + shadcn/ui.
Full table in the [project guide](docs/project-guide.md).

## Prerequisites

- Node.js 20+ (developed on Node 24) and npm.
- A MySQL/MariaDB database reachable via `DATABASE_URL`.
- Environment variables: copy `.env.example` to `.env` and fill values.
  Required names are listed in the [project guide](docs/project-guide.md);
  never commit real values.

## Start (development)

```bash
npm install
npm run dev
```

## Warning — build script

`npm run build` currently runs `prisma db push --accept-data-loss` before
`next build`. That can drop database data. Do not run it against any real
database until migrations replace it. This is tracked as a critical risk in
[docs/workflow.md](docs/workflow.md).

## Verify governance docs

```bash
python docs/scripts/verify-project.py
```

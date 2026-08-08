# CLAUDE.md

This file provides guidance for AI assistants (Claude and others) working in this repository.

## Repository Overview

**Repository:** burimshkreta-cloud/Testing
**Project:** ROIS — Restaurant Operations Intelligence System. A restaurant
management platform (McDonald's-style fast-food operations) covering
inventory, digital operations, hygiene/compliance, staffing, and maintenance,
plus an internal "OpsAI" assistant that generates plain-language
summaries/briefings/alerts from deterministic risk heuristics. See
`README.md` for the full feature/pillar breakdown and setup instructions.

---

## Tech Stack

- **Framework:** Next.js 16 (App Router, Turbopack, React 19, TypeScript)
- **Database:** PostgreSQL via Prisma 6 (`prisma/schema.prisma`)
- **Auth:** NextAuth v5, credentials provider, JWT sessions, role-based
  access (`MANAGER`, `SHIFT_LEADER`, `AREA_MANAGER`)
- **UI:** Tailwind CSS v4 + hand-built shadcn/ui-style components on Radix
  primitives (no external shadcn registry dependency — components live in
  `src/components/ui`)
- **Charts:** Recharts
- **AI layer:** Deterministic, explainable heuristics in `src/lib/ai/*` —
  no external LLM call required for the app to function

---

## Repository Structure

```
Testing/
├── prisma/
│   ├── schema.prisma       # all data models (User, Task, InventoryItem, ...)
│   └── seed.ts              # realistic demo data + generates initial alerts/insights
├── src/
│   ├── app/
│   │   ├── (app)/            # authenticated route group: dashboard, inventory, operations,
│   │   │                      # hygiene, staffing, maintenance, shifts, alerts, opsai
│   │   ├── api/                # route handlers for mutations (task/alert/ticket status, OpsAI generation)
│   │   ├── login/
│   │   └── layout.tsx
│   ├── components/
│   │   ├── ui/                  # button, card, badge, table, select, tabs, etc.
│   │   ├── layout/                # sidebar, topbar, theme provider/toggle, app shell
│   │   └── dashboard/               # KPI cards, risk badges, charts, action buttons
│   ├── lib/
│   │   ├── ai/                       # AI simulation engine — one file per pillar + alert-engine.ts + opsai.ts
│   │   ├── auth.ts                    # NextAuth config
│   │   ├── prisma.ts                   # Prisma client singleton
│   │   ├── rbac.ts                      # role permission helpers
│   │   ├── session.ts                    # session + active-restaurant resolution
│   │   ├── ops-context.ts                 # shared data-fetch for AI/alert engine inputs
│   │   └── utils.ts
│   ├── middleware.ts / proxy.ts (Next 16 renamed this convention — see below)
│   └── types/next-auth.d.ts
├── .env.example
├── README.md
└── CLAUDE.md
```

---

## Development Workflow

### Branching Convention

- **Main branch:** `main`
- **Feature branches:** `feature/<short-description>`
- **Bug fixes:** `fix/<short-description>`
- **Claude-generated branches:** `claude/<description>-<session-id>`

Always branch from `main` and open a pull request to merge back. Never push directly to `main`.

### Commit Messages

Use clear, imperative-style commit messages:

```
Add user authentication module
Fix null pointer in payment handler
Update CLAUDE.md with project conventions
```

- Keep the subject line under 72 characters.
- Add a blank line followed by a body if more context is needed.
- Reference issue numbers where applicable: `Fixes #42`.

### Git Workflow

```bash
git checkout main
git pull origin main
git checkout -b feature/my-feature

git add <files>
git commit -m "Add my feature"

git push -u origin feature/my-feature
```

---

## Code Conventions

### General

- Prefer readability over cleverness; keep functions small and single-purpose.
- Server components fetch data directly via Prisma (`src/lib/prisma.ts`);
  API routes under `src/app/api` exist only for client-triggered mutations
  (status updates, alert resolution, OpsAI generation).
- Every "AI" feature is implemented as deterministic logic in
  `src/lib/ai/*.ts` — thresholds, trend comparisons, weighted scoring. Keep
  new predictive logic there, not inline in pages, so it stays swappable for
  a real LLM call later.
- Delete dead code rather than commenting it out; write comments only where
  intent is non-obvious.

### Naming

| Construct | Convention |
|-----------|------------|
| Files (components/pages) | `kebab-case.tsx` |
| React components | `PascalCase` |
| Variables / functions | `camelCase` |
| Prisma models / enums | `PascalCase` |
| Env vars | `UPPER_SNAKE_CASE` |

### Testing

- No automated test suite exists yet. If adding tests, colocate as
  `*.test.ts` next to the source file.
- Before committing, run `npm run build` and `npx tsc --noEmit` — this
  repo's `next build` runs TypeScript checks and static generation, which
  has caught real bugs (e.g. `useSearchParams` needing a Suspense boundary).

### Error Handling

- Never silently swallow errors.
- Validate inputs at system boundaries (API route bodies); trust internal
  Prisma-typed data.
- API routes use `requireApiSession` / `requireWriteAccess`
  (`src/lib/api-auth.ts`) to enforce auth + read-only Area Manager access.

---

## Environment & Configuration

- Copy `.env.example` to `.env` and set `DATABASE_URL` (PostgreSQL) and
  `AUTH_SECRET` (`openssl rand -base64 32`).
- `.env` is gitignored; `.env.example` is intentionally allowlisted in
  `.gitignore` so it stays committed.

## Getting Started

```bash
npm install
cp .env.example .env       # then fill in DATABASE_URL / AUTH_SECRET
npm run db:migrate
npm run db:seed
npm run dev
```

Demo accounts (password `demo1234`): `manager@rois.dev`,
`shiftleader@rois.dev`, `area@rois.dev`. See `README.md` for the full list
of scripts and page-by-pillar breakdown.

---

## AI Assistant Instructions

When working in this repository:

1. **Read before writing.** Always read a file before editing it.
2. **Minimal changes.** Only modify what is directly required by the task. Avoid refactoring unrelated code.
3. **No unnecessary files.** Do not create files unless they are essential to the task.
4. **Security first.** Never introduce vulnerabilities (XSS, SQL injection, command injection, etc.). Fix any noticed immediately.
5. **Branch discipline.** All development goes on the branch specified in the task or conversation. Never push to `main` directly.
6. **Commit and push.** After completing a task, commit with a descriptive message and push to the correct branch.
7. **Update this file.** When the stack, structure, or conventions change materially, update `CLAUDE.md` to match.
8. **Prisma version note.** This repo pins `prisma`/`@prisma/client` to 6.x
   deliberately (classic `prisma-client-js` generator, `@prisma/client`
   import path). Do not upgrade to Prisma 7 without updating every
   `import { PrismaClient } from "@prisma/client"` call site and the
   generator block in `schema.prisma` — Prisma 7 changes the default
   generator output path and requires a `prisma.config.ts`.

---

## Links & Resources

- **Remote:** `burimshkreta-cloud/Testing` (hosted via local proxy)

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

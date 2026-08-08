# ROIS — Restaurant Operations Intelligence System

An advanced restaurant management platform for fast-food operations that tracks,
analyzes, and predicts issues across five operational pillars, backed by an
internal AI assistant ("OpsAI").

## Tech Stack

- **Frontend / Backend:** Next.js 16 (App Router, React 19, API routes)
- **Database:** PostgreSQL
- **ORM:** Prisma 6
- **Auth:** NextAuth v5 (credentials + JWT sessions, role-based access)
- **UI:** Tailwind CSS v4 + hand-built shadcn/ui-style components (Radix primitives)
- **Charts:** Recharts
- **AI layer:** Deterministic simulation engine (`src/lib/ai`) — rule-based
  risk scoring and plain-language insight generation. No external API key
  required. The engine is isolated behind a small interface so it can be
  swapped for a real LLM call later without touching the pages that consume it.

## The 5 Pillars + AI Intelligence Layer

| Pillar | Page | Key AI logic |
|---|---|---|
| Inventory Intelligence | `/inventory` | Stockout risk (24–72h), supplier delay risk, expiry risk |
| Digital Operations | `/operations` | System health score, inefficiency pattern detection |
| Hygiene & Compliance | `/hygiene` | Audit readiness score (0–100), audit failure risk, temperature trend |
| Staffing & Performance | `/staffing` | Reliability/performance scoring, understaffed shift risk |
| Maintenance & Predictive Repairs | `/maintenance` | Machine failure risk, preventive maintenance suggestions |
| **OpsAI Assistant** | `/opsai` | Daily summaries, shift briefings, post-shift analysis, bottleneck detection |

Plus a cross-pillar **Intelligence Dashboard** (`/dashboard`), **Shift
Intelligence View** (`/shifts`), and **Alerts Center** (`/alerts`) driven by a
central predictive alert engine (`src/lib/ai/alert-engine.ts`).

## Roles

- **Manager** — full access, approves tasks, resolves alerts, sees all AI insights.
- **Shift Leader** — same operational access, scoped to their restaurant.
- **Area Manager** — read-only, can switch between restaurants for
  cross-restaurant analytics (no write actions).

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
```

Set `DATABASE_URL` to a PostgreSQL connection string and generate an
`AUTH_SECRET`:

```bash
openssl rand -base64 32
```

### 3. Set up the database

```bash
npm run db:migrate   # creates tables from prisma/schema.prisma
npm run db:seed      # loads realistic demo data for one restaurant group
```

### 4. Run the app

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). You'll be redirected to
`/login`.

### Demo accounts

All demo accounts use the password `demo1234`:

| Role | Email |
|---|---|
| Manager | `manager@rois.dev` |
| Shift Leader | `shiftleader@rois.dev` |
| Area Manager | `area@rois.dev` |

## Other scripts

```bash
npm run build       # production build
npm run lint         # eslint
npm run db:studio    # Prisma Studio (browse/edit data)
```

## Project Structure

```
src/
├── app/
│   ├── (app)/            # authenticated app shell + pages (dashboard, inventory, ...)
│   ├── api/               # route handlers (task/alert/ticket updates, OpsAI generation)
│   ├── login/
│   └── layout.tsx
├── components/
│   ├── ui/                 # shadcn/ui-style primitives (button, card, table, ...)
│   ├── layout/              # sidebar, topbar, theme provider
│   └── dashboard/            # KPI cards, risk badges, charts, action buttons
├── lib/
│   ├── ai/                    # deterministic AI simulation engine (per pillar + alert engine + OpsAI)
│   ├── auth.ts                 # NextAuth config
│   ├── prisma.ts
│   ├── rbac.ts
│   └── session.ts
prisma/
├── schema.prisma
└── seed.ts
```

## How the AI layer works

Every "AI" feature in this MVP is implemented as deterministic, explainable
logic in `src/lib/ai/*.ts` — thresholds, trend comparisons, and weighted
scoring, exactly as specified (e.g. `stock < reorder_level → risk = HIGH`,
`task overdue > 24h → alert severity increases`). This keeps the app fully
functional without any external API key, while keeping the AI logic isolated
enough to later swap in a real LLM (e.g. via the OpenAI API) behind the same
function signatures.

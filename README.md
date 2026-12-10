# ROAM Budget

**Every Expense. One Place.** From your first visa payment to your last taxi ride.

A travel budget app built with Next.js. It keeps a whole trip in one ledger: budgets by category, several currencies, cash and card, pending payments, refunds, bookings, statement imports and printable reports.

It also previews the **ROAM Card**, a planned travel credit card: 5% cash back on flights and hotels, 10,000 welcome points, and three levels (ROAM Lite, Plus and Pro) whose offers improve as the card is used. The card does not exist yet. The site says so, and the in-app **Add card** button only adds a sample card to the browser.

It runs in **demo mode** with no accounts, keys or environment variables. Demo data is fictional and stays in the browser.

## Run it locally

Needs Node.js 20.9 or later.

```bash
npm ci
npm run dev
```

Open http://localhost:3000.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build`, `npm start` | Production build and server |
| `npm run lint` | ESLint, no warnings allowed |
| `npm run typecheck` | Route types and strict TypeScript |
| `npm run test` | Unit, database and server tests (Vitest) |
| `npm run test:e2e` | Browser tests on desktop and mobile (Playwright). Run `npm run build` and `npx playwright install chromium` first |

## Deploy

Import the repository in Vercel and press Deploy. No settings are needed. See [docs/deployment.md](docs/deployment.md).

## Documentation

- [Architecture](docs/architecture.md): structure, data flow, financial rules, security
- [Setup](docs/setup.md): accounts and cloud storage with Supabase
- [Integrations](docs/integrations.md): Google sign-in, Gmail and bank connections
- [Deployment](docs/deployment.md): Vercel
- [Project status](docs/status.md): what is tested, what is not, known limits

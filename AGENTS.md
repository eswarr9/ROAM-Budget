# ROAM Budget: guide for coding agents

Read `docs/architecture.md` first.

- Money is integer minor units, rates are decimal strings. Use `lib/finance/money.ts`; never do arithmetic on decimal amounts.
- Change data only through a `Mutation` and `applyMutation`. Put rules there so browser and server share them, and mirror ownership or integrity rules in a new SQL migration.
- Never edit an applied migration. If the stored shape changes, also raise `STORAGE_VERSION` and add a step in `lib/repositories/local.ts`.
- Demo mode must keep working with no environment variables.
- Dashboard figures come from transactions. Never hardcode totals.
- Label sample data as sample. Never show an integration as connected unless it is.
- Server-only code imports `server-only`. Secrets never get a `NEXT_PUBLIC_` prefix.
- Before committing, run `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` and `npm run test:e2e`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

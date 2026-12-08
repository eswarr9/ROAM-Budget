# Architecture

## Layout

| Path | Holds |
| --- | --- |
| `app/(site)` | Landing, pricing, privacy and account pages |
| `app/app` | The application: trips, settings and six sections per trip |
| `app/api` | `ledger` (cloud storage) and `integrations` (Gmail, bank) |
| `components` | UI by feature. `components/ui` is shadcn/ui |
| `lib/finance` | Money, currencies, schemas, calculations and ledger rules |
| `lib/imports` | CSV, email and bank parsing, duplicate detection |
| `lib/repositories` | Browser storage and cloud storage behind one interface |
| `lib/auth`, `lib/db`, `lib/integrations` | Server-only code |
| `fixtures` | Fictional demo trips, emails and bank feed |
| `supabase/migrations` | Database schema and access rules |

## How a change is saved

Every change is one `Mutation` (`lib/finance/schemas.ts`). `applyMutation` in `lib/finance/ledger.ts` is a pure function that checks the rules and returns the new ledger.

- **Demo mode**: the browser validates the mutation, applies it and writes a versioned envelope to `localStorage`. Data that cannot be read is moved to a recovery key, never discarded.
- **Cloud mode**: the browser posts the mutation to `/api/ledger`. The server verifies the user, validates the mutation, runs the same `applyMutation` against that user's stored rows, then writes it as a single statement. PostgreSQL enforces ownership and the refund limit again.

A signed-in user gets cloud mode. Everyone else gets demo mode.

## Financial rules

- Money is an integer count of minor units (fils, satang). Rates are decimal strings. Conversion uses BigInt and rounds half away from zero.
- **Spent** is settled expenses minus settled refunds. **Remaining** is budget minus spent.
- **Pending** payments and refunds are shown separately and never count as spent.
- Each transaction keeps its own exchange rate, is converted once, and is then summed.
- Spending is before, during or after the trip by its date. The first and last day are part of the trip.
- A refund linked to an expense reduces that expense's category and phase, whatever day it arrives. Linked refunds use the same currency and cannot exceed the expense.
- A trip's home currency is fixed once it has transactions.
- A booking is not spending. Payments linked to it are.

Dashboard figures are always computed from transactions. `tests/finance.test.ts` pins the demo trip to AED 5,000 budget, 4,000 spent, 2,900 before and 1,100 during.

## Duplicate detection

Two records match when they are the same kind, have the same amount and are up to three days apart.

| Level | Meaning | Default on import |
| --- | --- | --- |
| Exact | Same source, reference and amount | Skip |
| Likely | Same amount and a similar name | Skip |
| Possible | Same amount within a day but another name, or a similar name and converted value | Import |

The user can skip, keep both, or update the saved record, which keeps its category, notes and links.

## Security

- Row level security on every table. Composite foreign keys include `user_id`, so rows cannot point at another user's data.
- Server routes verify the user with Supabase, require a same-origin request for changes, cap body size and validate with Zod.
- Gmail and bank tokens are encrypted with AES-256-GCM, bound to the user, and stored in a table that user sessions cannot read.
- The browser talks only to this site. The Content Security Policy allows no other origin. It does allow inline scripts, which Next.js needs on static pages.
- Email and statement text is untrusted: markup and control characters are stripped, amounts are read with fixed patterns, and React renders the rest as text.
- CSV exports prefix cells that a spreadsheet could run as a formula.

# Project status

Last updated: 8 December 2026.

## Working and tested

Covered by unit tests and by browser tests on desktop and mobile:

- Trips, expenses, refunds, pending payments, category budgets, bookings
- Multi-currency conversion, cash and card tracking, dashboards
- CSV import with column mapping, duplicate detection and resolution
- Sample Gmail and bank imports, clearly labelled as fictional
- Reports, CSV export, print view, browser storage, demo reset
- Light and dark mode, automated WCAG A and AA checks on every main page

The database migration runs in an in-process PostgreSQL during `npm run test`. Those tests check that users cannot read or write each other's rows.

## ROAM Card (preview only)

The website's Card page, the card levels on the pricing page, and the app's Card page (`/app/card`) are a preview of a card that does not exist yet.

- **Add card** stores a flag in the browser (`roam-card-preview`), even when signed in. No card details are asked for and nothing goes to a bank or the database.
- Cash back is worked out from settled card payments on flights and accommodation in trips kept in AED. The app cannot yet tell whether a booking was made through ROAM, so every such card payment counts.
- Points are the 10,000 welcome points only. There is no way to earn or spend more yet.
- Rates, level thresholds (AED 5,000 for Plus, AED 15,000 for Pro) and offers are examples in `lib/card/rewards.ts`. The offers use fictional partner names.
- The issuing bank is not named. Set `CARD_ISSUER` in `lib/card/rewards.ts` only once the bank has agreed in writing to be named.
- A real card needs the bank's agreement, its application page, its approved wording for the terms, and a way to record bookings made through ROAM.

## Written but not run against a live service

No credentials were available, so these need a check before real use:

- Supabase sign-up, sign-in, password reset and cloud storage over the network
- Google sign-in
- Gmail receipts
- Plaid bank connection

Their parsing, encryption and configuration checks have unit tests.

## Known limits

- Exchange rates are not live. Suggested rates are fixed approximations that the user corrects.
- Demo data lives in one browser. There is no import for the JSON backup and no move from demo to account.
- Cloud mode loads the whole ledger at once, and checks it on every save. That suits personal use, not very large ledgers.
- If one account edits the same record on two devices, the last save wins. Reload to see changes from another device.
- No offline mode, shared trips or receipt photos.
- The app does not add its own rate limiting. Supabase limits its sign-in endpoints.
- Account deletion has no button. Deleting the user in Supabase removes all their data.
- The software has not had an independent security review.

## Specification

This was built from the 15-section brief. The brief refers to a longer 30-section specification that was not supplied, so requirements found only there have not been considered.

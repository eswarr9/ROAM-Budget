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

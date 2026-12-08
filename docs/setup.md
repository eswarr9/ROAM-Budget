# Setup

Demo mode needs nothing. This page adds accounts and cloud storage.

## Supabase

1. Create a project at https://supabase.com.
2. Apply the schema. Either paste `supabase/migrations/20261208000000_initial_schema.sql` into the SQL Editor and run it, or use the CLI:

   ```bash
   npx supabase login
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase db push
   ```

3. Copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from Project Settings.
4. In Authentication > URL Configuration, set the Site URL to your address and add these redirect URLs:
   - `http://localhost:3000/auth/callback**`
   - `https://YOUR_DOMAIN/auth/callback**`
5. Keep email confirmation on. For real use, set up your own SMTP server, because Supabase's built-in email is heavily limited.
6. Restart `npm run dev`. "Sign in" now appears in the header.

New accounts start empty. Demo trips stay in the browser and are not copied to the account.

## Environment variables

| Variable | Needed for | Secret |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Sign-in emails and redirects on a custom domain | No |
| `NEXT_PUBLIC_SUPABASE_URL` | Accounts | No |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Accounts | No |
| `NEXT_PUBLIC_GOOGLE_SIGN_IN` | Google sign-in button | No |
| `SUPABASE_SECRET_KEY` | Gmail and bank | **Yes** |
| `INTEGRATION_ENCRYPTION_KEY` | Gmail and bank | **Yes** |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Gmail | Secret: **yes** |
| `PLAID_CLIENT_ID`, `PLAID_SECRET`, `PLAID_ENV`, `PLAID_COUNTRY_CODES` | Bank | Secret: **yes** |

`NEXT_PUBLIC_` values are built into the app, so rebuild after changing them.

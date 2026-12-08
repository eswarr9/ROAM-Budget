# Optional integrations

Each one stays off until its variables are set, and the app says so. They all need [Supabase](setup.md) first. None has been run against a live provider yet; see [status](status.md).

## Google sign-in

1. In Google Cloud, create an OAuth client of type "Web application" with the redirect URI shown in Supabase under Authentication > Providers > Google.
2. Paste its ID and secret into that Supabase page and enable the provider.
3. Set `NEXT_PUBLIC_GOOGLE_SIGN_IN=true`.

## Gmail and bank: shared settings

Set `SUPABASE_SECRET_KEY` (Supabase > Project Settings > API Keys) and `INTEGRATION_ENCRYPTION_KEY`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Keep the encryption key safe. If it is lost or changed, users must connect again.

## Gmail receipts

1. In Google Cloud, enable the Gmail API.
2. Add the scope `https://www.googleapis.com/auth/gmail.readonly` to the consent screen.
3. Create a "Web application" OAuth client with the redirect URI `https://YOUR_DOMAIN/api/integrations/gmail/callback`.
4. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.

`gmail.readonly` is a restricted scope. While the consent screen is in testing, only listed test users can connect. A public launch needs Google's verification, which can include a paid security assessment.

The app reads up to 25 messages that look like receipts, when the user asks. Message text is not stored.

## Bank connection (Plaid)

1. Create a Plaid account and copy the client ID and the secret for your environment.
2. Set `PLAID_CLIENT_ID`, `PLAID_SECRET`, `PLAID_ENV` (`sandbox` or `production`) and `PLAID_COUNTRY_CODES` (for example `US,GB`).
3. If Plaid rejects the redirect, add `https://YOUR_DOMAIN/api/integrations/bank/callback` to the allowed redirect URIs in its dashboard.

The app uses Hosted Link, so users type bank credentials on Plaid's page only. One bank connection per user is supported. Plaid does not cover UAE banks; import a CSV statement for those. To use another provider, return the `BankTransaction` shape from `lib/imports/bank.ts`.

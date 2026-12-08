# Deploying to Vercel

1. Sign in at https://vercel.com with the GitHub account that owns the repository.
2. Choose **Add New > Project**. If `ROAM-Budget` is not listed, choose **Adjust GitHub App Permissions** and give Vercel access to it.
3. Press **Import**. Vercel detects Next.js. Leave the build settings and environment variables as they are.
4. Press **Deploy**. The site opens in demo mode.

Later pushes to `main` deploy automatically.

## Adding accounts later

1. Follow [setup.md](setup.md).
2. Add the variables in Vercel under Settings > Environment Variables. Mark the secret ones as sensitive.
3. Redeploy, because `NEXT_PUBLIC_` values are fixed at build time.

Without `NEXT_PUBLIC_SITE_URL`, the app uses Vercel's production address for sign-in and provider redirects. Set it if you add a custom domain. Sign-in links from preview deployments lead to the production site.

# Store backend hosting

The public GitHub Pages storefront uses https://flipkart-demo-api.ayushkumar0498.workers.dev as its API origin. This Worker and its D1 database are hosted in the store owner's Cloudflare account.

- `cloudflare-worker.mjs` is the deployed, self-contained Worker ES module.
- `cloudflare-wrangler.jsonc` binds the existing D1 database as DB.
- `cloudflare-schema.sql` is the empty schema for disaster recovery or development. Do not apply it to the populated production database.
- `build-pages.mjs` creates the GitHub Pages frontend. The compiled entry is `storefront.js`.

To redeploy this Worker with an authenticated Wrangler installation:

```sh
npx wrangler deploy --config cloudflare-wrangler.jsonc
```

Production records (including customer addresses, payment details and password hashes) belong solely in D1. Never commit database exports, access tokens, or secrets to this repository. Existing admin credentials are checked server-side. The admin interface manages manual UPI payment verification, and customer checkout is guest-only.

GitHub Pages deploys the static frontend separately from the Worker. The previous ChatGPT Sites deployment is a separate historical data copy; use GitHub Pages for current transactions.

# GM Coffee Buyer

The Next.js storefront runs on port 3000. Copy `.env.local.example` to `.env.local`, then run `npm ci` and `npm run dev`. The shared FastAPI service defaults to port 8001. Only use a Stripe Sandbox publishable key.

Verify with `npm run typecheck`, `npm test`, and `npm run build`.

The catalog, checkout, receipt and transaction history use the migrated payment APIs and existing checkout-session cookie. Buyer registration and login use the new account API. Order ownership has yet to be linked to accounts. Legacy admin routes are retained during transition.

# GM Coffee Buyer

The Next.js storefront runs on port 3000. Copy `.env.local.example` to `.env.local`, then run `npm ci` and `npm run dev`. The shared FastAPI service defaults to port 8001. Only use a Stripe Sandbox publishable key.

Verify with `npm run typecheck`, `npm test`, and `npm run build`.

The catalog, checkout, receipt and transaction history use the migrated payment APIs. Buyer accounts own new orders, saved methods, and receipts. Existing anonymous orders retain their checkout-session links. Buyers can view their orders and fulfillment history, edit their display name, cancel eligible orders, and request eligible Stripe Sandbox refunds.

The standalone Admin console is the V2 entry point for staff. Legacy admin routes remain available for transition testing if explicitly configured with local credentials.

# GM Coffee UI redesign review

The review preserves the existing 38-requirement course matrix, payment APIs, provider separation and historical data. The deployed baseline is `f7a0e1b`. The redesign started from `ui-ux-refresh`, which supplied an initial dark palette and early theme script. The review copy also incorporates existing local drafts of the homepage, navigation and catalog.

## Design

- Light mode uses cream #F7F5EF, white, and forest green #173D32; dark mode uses #121A16, #1C2721, and sage #B0D8B9. Both use the existing Inter, Kantumruy Pro and Geist Mono fonts. QR images keep a white surround, and printed receipts use a light palette.
- The homepage uses existing WebP photography and fetches actual product data from FastAPI. Catalog and detail pages use the existing payment eligibility rules. Adding across currencies requires explicit cart replacement consent.
- The storefront shares a sticky navigation bar with a real cart count and persistent Light/Dark/System selector. Admin navigation is separated from customer navigation and provides a desktop sidebar for signed-in administrators. History adds reference search and provider filters. Stripe Elements updates its Appearance theme in place.

## Release gate

The existing deployed application stays in service while this branch is reviewed. Before deployment, run browser checks at 320, 375, 390, 430, 768, 1024, 1280, 1440 and 1920 px, including keyboard navigation, color contrast, system theme changes, persistence, mock/sandbox payment paths and receipt printing. Capture desktop and mobile screenshots in both themes. Verify HTTPS, available EC2 resources and Docker health on the existing host. The local workspace could not bind the dev server or reach the public hostname; browser and payment-provider visual verification therefore remain pending. The branch has no infrastructure changes.

Deploy the exact reviewed SHA from `ui-ux-refresh` only after the browser gate. On the existing host, record the running frontend image ID and checkout SHA, and retain them for rollback. Back up database and uploads securely before any operation touching their volumes. Preserve the existing Compose environment and Caddy data. Build the frontend separately, with the existing Stripe **publishable test key** if configured, and replace only the frontend service using `docker compose ... up -d --wait --no-deps frontend` with the existing production Compose project and environment. Verify public smoke flows before removing rollback artifacts. Restore the previous frontend image and release on failure.

# Avidezuri website

The customer storefront is maintained in `next-app/` (Next.js 16, React 19 and TypeScript).

## Current application layout

- `next-app/` — Next.js storefront, product assets, order submission and order tracking.
- `public/admin/` — existing secure admin interface (static HTML/CSS/JS). It is intentionally retained while the admin migration into Next.js is pending.
- `src/index.js` — existing Cloudflare Worker API, including admin authentication, permissions and order-management endpoints. Keep this backend until the replacement admin and API migration is complete.
- `migrations/` — D1 schema and migration history. Do not delete or rewrite these as part of frontend cleanup.
- `next-app/public/images/` — canonical Next.js product image assets.

## Legacy storefront cleanup

The former root-level static storefront has been removed from `public/`. Its duplicated product images, static HTML, CSS and browser scripts were already present in `next-app/` or are no longer needed by the Next.js storefront.

The following are deliberately preserved:
- `public/admin/` and its admin modules.
- `public/_headers`.
- The root Worker, Wrangler configuration, API code, database migrations and tests.
- The Next.js application, its product data and its images.

## Local development

From `next-app/`:

```bash
npm install
npm run dev
```

Type-check and build:

```bash
npm run typecheck
npm run build
```

## Deployment and data safety

The Next.js deployment workflows are manual. Review the selected Wrangler configuration and its D1 binding before running a deployment. The production Next.js workflow is checkout-gated and must not be used as part of this cleanup PR.

The existing root Worker is still used for the retained admin and order APIs. Do not remove its D1 binding, secrets, migrations, or deployment workflow until a separately tested replacement is live.

Never delete the production `avidezuri-orders` database or genuine customer orders during repository cleanup. Preview data and production data must remain isolated.

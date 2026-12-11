# Shopify-style store management roadmap

## Existing foundation

- Customer storefront: Next.js app in `next-app/`.
- Existing production API and order service: legacy Worker `website` in `src/index.js`.
- Existing production database: D1 `avidezuri-orders`.
- Existing admin UI: `public/admin/`, served on `admin.avidezuri.com`.
- Existing admin security: signed eight-hour HttpOnly session, CSRF checks, password hashing, login throttling, role permissions and audit trail.
- Existing functionality: COD orders, delivery zones, order status history, order-item editing, sales analytics and administrator management.

## Target modules

1. Overview and sales analytics.
2. Product catalogue, variants/sizes, media, pricing and collections.
3. Inventory by product and bottle size, with movement history and low-stock alerts.
4. Orders, fulfilment, cancellations and customer communication.
5. Customer profiles, saved addresses and purchase history.
6. Discount codes and automatic bundle promotions.
7. Homepage content, hero banners and navigation.
8. Delivery zones and fees.
9. Staff accounts, role permissions, audit history and store settings.

## Data foundation (migration 0006)

The migration is additive. It adds product metadata, size-specific inventory, inventory movements, customer profiles and addresses, discount definitions/redemptions, and editable storefront content. Existing product and price rows remain intact. Inventory tracking is disabled by default and all initial inventory quantities are zero, so this migration does not silently alter checkout or imply stock availability.

## Delivery and safety

- Build and validate against the isolated preview Worker and `avidezuri-preview` database first.
- Keep production `website` Worker, `avidezuri-orders`, admin domain and existing orders untouched during development.
- Do not enable inventory enforcement, new discounts or content publishing until their complete admin workflows and tests are ready.
- Production database migrations, secrets, domain changes, Worker deployments and checkout changes require a separately approved release step.


## Product and inventory admin (next implementation stage)

The product/inventory admin stage adds authenticated catalogue read/create/update endpoints, editable name/category/description/image/SKU/featured/active fields, PKR prices for 30 ml / 50 ml / 100 ml, size-specific stock counts, low-stock thresholds and an immutable movement ledger.

Important release boundary:
- Inventory counts are currently administrative records only. Customer checkout does not reserve or reject stock in this stage.
- Product edits are stored in D1. Public storefront catalogue synchronization and image upload/storage workflows are separate follow-up work.
- The migration runner is manual and targets only `avidezuri-preview`; it requires the explicit `APPLY-PREVIEW` confirmation. It must never be pointed at production during this stage.

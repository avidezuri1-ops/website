-- Register DE SUMMER OUD in the production catalogue.
-- Safe to re-run: preserves an existing product row and upserts only its three prices.
-- Apply this migration to avidezuri-orders (production D1) after review.

INSERT INTO products (slug, name, category, active, sort_order)
SELECT
  'de-summer-oud',
  'DE SUMMER OUD',
  'exclusive',
  1,
  COALESCE((SELECT MAX(sort_order) + 1 FROM products), 1)
WHERE NOT EXISTS (
  SELECT 1 FROM products WHERE slug = 'de-summer-oud'
);

INSERT INTO product_prices (product_id, size_ml, price_pkr)
SELECT id, 30, 1750 FROM products WHERE slug = 'de-summer-oud'
ON CONFLICT(product_id, size_ml) DO UPDATE SET price_pkr = excluded.price_pkr;

INSERT INTO product_prices (product_id, size_ml, price_pkr)
SELECT id, 50, 2550 FROM products WHERE slug = 'de-summer-oud'
ON CONFLICT(product_id, size_ml) DO UPDATE SET price_pkr = excluded.price_pkr;

INSERT INTO product_prices (product_id, size_ml, price_pkr)
SELECT id, 100, 4500 FROM products WHERE slug = 'de-summer-oud'
ON CONFLICT(product_id, size_ml) DO UPDATE SET price_pkr = excluded.price_pkr;

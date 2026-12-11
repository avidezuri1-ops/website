import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(new URL("../migrations/0006_store_management_foundation.sql", import.meta.url), "utf8");

test("store management migration extends products without replacing catalogue or prices", () => {
  for (const column of ["description", "image_url", "sku", "is_featured", "track_inventory"]) {
    assert.match(migration, new RegExp("ADD COLUMN " + column));
  }
  assert.match(migration, /CREATE TABLE IF NOT EXISTS inventory_levels/);
  assert.match(migration, /FROM product_prices/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS inventory_movements/);
  assert.doesNotMatch(migration, /DROP TABLE|DELETE FROM products|DELETE FROM orders|DROP COLUMN/i);
});

test("inventory is tracked independently by product size and starts with safe zero stock", () => {
  assert.match(migration, /PRIMARY KEY \(product_id, size_ml\)/);
  assert.match(migration, /available_quantity INTEGER NOT NULL DEFAULT 0/);
  assert.match(migration, /track_inventory INTEGER NOT NULL DEFAULT 0/);
  assert.match(migration, /INSERT OR IGNORE INTO inventory_levels/);
});

test("customer records preserve normalized phone uniqueness and separate addresses", () => {
  assert.match(migration, /phone_normalized TEXT NOT NULL UNIQUE/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS customer_addresses/);
  assert.match(migration, /REFERENCES customers\(id\) ON DELETE CASCADE/);
});

test("discounts support percentage, fixed amount and bundle configuration with redemption records", () => {
  assert.match(migration, /'percentage','fixed_amount','bundle'/);
  assert.match(migration, /configuration_json TEXT NOT NULL DEFAULT '\{\}'/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS discount_redemptions/);
  assert.match(migration, /UNIQUE\(discount_id, order_id\)/);
});

test("storefront content is editable through a key-value content model", () => {
  assert.match(migration, /CREATE TABLE IF NOT EXISTS storefront_content/);
  assert.match(migration, /updated_by_admin_id INTEGER REFERENCES admin_users\(id\)/);
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const worker = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
const admin = await readFile(new URL("../public/admin/products.js", import.meta.url), "utf8");
const html = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");

test("product management endpoints require the matching product permissions", () => {
  assert.match(worker, /\/api\/admin\/products/);
  assert.match(worker, /hasPermission\(admin,"products\.read"\)/);
  assert.match(worker, /hasPermission\(admin,"products\.manage"\)/);
  assert.match(worker, /INSERT INTO product_prices/);
});

test("inventory adjustments validate quantities and record movement history", () => {
  assert.match(worker, /\/api\/admin\/inventory/);
  assert.match(worker, /hasPermission\(admin,"inventory\.manage"\)/);
  assert.match(worker, /INSERT INTO inventory_movements/);
  assert.match(worker, /quantity<reserved/);
});

test("admin UI exposes opt-in product stock tracking and low-stock alerts", () => {
  assert.match(html, /id="productsPanel"/);
  assert.match(html, /id="inventoryPanel"/);
  assert.match(admin, /\/api\/admin\/products/);
  assert.match(admin, /\/api\/admin\/inventory/);
  assert.match(html, /id="productTrackInventory"/);
  assert.match(html, /id="inventoryAlerts"/);
  assert.match(html, /Tracking is opt-in per product/);
  assert.match(admin, /track_inventory:\$\("productTrackInventory"\)\.checked/);
  assert.match(worker, /active order reservations/);
});

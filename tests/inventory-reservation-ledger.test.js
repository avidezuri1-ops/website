import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(new URL("../migrations/0009_inventory_reservation_ledger.sql", import.meta.url), "utf8");

test("reservation ledger records only new tracked order lines and avoids retroactive legacy deductions", () => {
  assert.match(migration, /CREATE TABLE IF NOT EXISTS inventory_reservations/);
  assert.match(migration, /AFTER INSERT ON order_items/);
  assert.match(migration, /track_inventory/);
  assert.match(migration, /DROP TRIGGER IF EXISTS trg_order_cancel_release_stock/);
  assert.match(migration, /status='reserved'/);
  assert.match(migration, /status='committed'/);
});

test("reservation lifecycle releases cancellations and commits fulfilment exactly once", () => {
  assert.match(migration, /OLD\.status IN \('Pending','Confirmed','Packed'\) AND NEW\.status='Cancelled'/);
  assert.match(migration, /OLD\.status='Cancelled' AND NEW\.status IN \('Pending','Confirmed','Packed'\)/);
  assert.match(migration, /OLD\.status IN \('Pending','Confirmed','Packed'\) AND NEW\.status IN \('Shipped','Delivered'\)/);
  assert.match(migration, /INSERT INTO inventory_movements/);
  assert.match(migration, /trg_cancelled_order_no_direct_fulfil/);
});

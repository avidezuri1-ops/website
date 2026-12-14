-- Reservation ledger prevents historical orders from being mistaken for reserved stock.
-- Only order lines inserted after this migration create reservation records.
CREATE TABLE IF NOT EXISTS inventory_reservations (
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id),
  size_ml INTEGER NOT NULL CHECK (size_ml IN (30,50,100)),
  quantity INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  status TEXT NOT NULL CHECK (status IN ('reserved','released','committed')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (order_id, product_id, size_ml)
);
CREATE INDEX IF NOT EXISTS idx_inventory_reservations_status
  ON inventory_reservations(status, order_id);

DROP TRIGGER IF EXISTS trg_order_items_reserve_stock;
DROP TRIGGER IF EXISTS trg_order_items_release_stock;
DROP TRIGGER IF EXISTS trg_order_reopen_stock_check;
DROP TRIGGER IF EXISTS trg_order_reopen_stock_reserve;
DROP TRIGGER IF EXISTS trg_order_cancel_release_stock;
DROP TRIGGER IF EXISTS trg_order_fulfil_stock;

-- New order lines reserve stock only when tracking is enabled at insertion time.
CREATE TRIGGER trg_order_items_reserve_stock
AFTER INSERT ON order_items
WHEN COALESCE((SELECT track_inventory FROM products WHERE id=NEW.product_id),0)=1
 AND COALESCE((SELECT status FROM orders WHERE id=NEW.order_id),'') IN ('Pending','Confirmed','Packed')
BEGIN
  UPDATE inventory_levels
  SET reserved_quantity=reserved_quantity+NEW.quantity, updated_at=CURRENT_TIMESTAMP
  WHERE product_id=NEW.product_id AND size_ml=NEW.size_ml;

  INSERT INTO inventory_reservations(order_id,product_id,size_ml,quantity,status)
  VALUES(NEW.order_id,NEW.product_id,NEW.size_ml,NEW.quantity,'reserved')
  ON CONFLICT(order_id,product_id,size_ml)
  DO UPDATE SET quantity=inventory_reservations.quantity+excluded.quantity,
                status='reserved',updated_at=CURRENT_TIMESTAMP;
END;

-- Editing active order lines releases only quantities that have an actual reservation.
CREATE TRIGGER trg_order_items_release_stock
AFTER DELETE ON order_items
WHEN EXISTS (
  SELECT 1 FROM inventory_reservations
  WHERE order_id=OLD.order_id AND product_id=OLD.product_id
    AND size_ml=OLD.size_ml AND status='reserved' AND quantity>=OLD.quantity
)
BEGIN
  UPDATE inventory_levels
  SET reserved_quantity=reserved_quantity-OLD.quantity, updated_at=CURRENT_TIMESTAMP
  WHERE product_id=OLD.product_id AND size_ml=OLD.size_ml;

  UPDATE inventory_reservations
  SET quantity=quantity-OLD.quantity,
      status=CASE WHEN quantity-OLD.quantity=0 THEN 'released' ELSE 'reserved' END,
      updated_at=CURRENT_TIMESTAMP
  WHERE order_id=OLD.order_id AND product_id=OLD.product_id
    AND size_ml=OLD.size_ml AND status='reserved';
END;

-- Reopening is allowed only for orders that actually had reservations before cancellation.
CREATE TRIGGER trg_order_reopen_stock_check
BEFORE UPDATE OF status ON orders
WHEN OLD.status='Cancelled' AND NEW.status IN ('Pending','Confirmed','Packed')
BEGIN
  SELECT CASE WHEN EXISTS (
    SELECT 1 FROM inventory_reservations r
    LEFT JOIN inventory_levels il ON il.product_id=r.product_id AND il.size_ml=r.size_ml
    WHERE r.order_id=NEW.id AND r.status='released' AND r.quantity>0
      AND COALESCE(il.available_quantity-il.reserved_quantity,0)<r.quantity
  ) THEN RAISE(ABORT,'Insufficient stock to reopen this cancelled order.') END;
END;

CREATE TRIGGER trg_order_reopen_stock_reserve
AFTER UPDATE OF status ON orders
WHEN OLD.status='Cancelled' AND NEW.status IN ('Pending','Confirmed','Packed')
BEGIN
  UPDATE inventory_levels
  SET reserved_quantity=reserved_quantity+(
    SELECT r.quantity FROM inventory_reservations r
    WHERE r.order_id=NEW.id AND r.product_id=inventory_levels.product_id
      AND r.size_ml=inventory_levels.size_ml AND r.status='released'
  ), updated_at=CURRENT_TIMESTAMP
  WHERE EXISTS (
    SELECT 1 FROM inventory_reservations r
    WHERE r.order_id=NEW.id AND r.product_id=inventory_levels.product_id
      AND r.size_ml=inventory_levels.size_ml AND r.status='released' AND r.quantity>0
  );

  UPDATE inventory_reservations SET status='reserved',updated_at=CURRENT_TIMESTAMP
  WHERE order_id=NEW.id AND status='released' AND quantity>0;
END;

-- Cancellation releases reserved quantities; legacy orders without ledger rows are untouched.
CREATE TRIGGER trg_order_cancel_release_stock
AFTER UPDATE OF status ON orders
WHEN OLD.status IN ('Pending','Confirmed','Packed') AND NEW.status='Cancelled'
BEGIN
  UPDATE inventory_levels
  SET reserved_quantity=reserved_quantity-(
    SELECT r.quantity FROM inventory_reservations r
    WHERE r.order_id=NEW.id AND r.product_id=inventory_levels.product_id
      AND r.size_ml=inventory_levels.size_ml AND r.status='reserved'
  ), updated_at=CURRENT_TIMESTAMP
  WHERE EXISTS (
    SELECT 1 FROM inventory_reservations r
    WHERE r.order_id=NEW.id AND r.product_id=inventory_levels.product_id
      AND r.size_ml=inventory_levels.size_ml AND r.status='reserved'
  );

  UPDATE inventory_reservations SET status='released',updated_at=CURRENT_TIMESTAMP
  WHERE order_id=NEW.id AND status='reserved';
END;

-- Shipment/delivery commits only recorded reservations. Repeated status changes cannot deduct twice.
CREATE TRIGGER trg_order_fulfil_stock
AFTER UPDATE OF status ON orders
WHEN OLD.status IN ('Pending','Confirmed','Packed') AND NEW.status IN ('Shipped','Delivered')
BEGIN
  UPDATE inventory_levels
  SET available_quantity=available_quantity-(
    SELECT r.quantity FROM inventory_reservations r
    WHERE r.order_id=NEW.id AND r.product_id=inventory_levels.product_id
      AND r.size_ml=inventory_levels.size_ml AND r.status='reserved'
  ),
  reserved_quantity=reserved_quantity-(
    SELECT r.quantity FROM inventory_reservations r
    WHERE r.order_id=NEW.id AND r.product_id=inventory_levels.product_id
      AND r.size_ml=inventory_levels.size_ml AND r.status='reserved'
  ), updated_at=CURRENT_TIMESTAMP
  WHERE EXISTS (
    SELECT 1 FROM inventory_reservations r
    WHERE r.order_id=NEW.id AND r.product_id=inventory_levels.product_id
      AND r.size_ml=inventory_levels.size_ml AND r.status='reserved'
  );

  INSERT INTO inventory_movements(product_id,size_ml,quantity_change,reason,reference,changed_by_admin_id)
  SELECT r.product_id,r.size_ml,-r.quantity,'sale',NEW.order_number,NULL
  FROM inventory_reservations r
  WHERE r.order_id=NEW.id AND r.status='reserved' AND r.quantity>0;

  UPDATE inventory_reservations SET status='committed',updated_at=CURRENT_TIMESTAMP
  WHERE order_id=NEW.id AND status='reserved';
END;

-- A cancelled order must be explicitly reopened before it can enter fulfilment.
CREATE TRIGGER IF NOT EXISTS trg_cancelled_order_no_direct_fulfil
BEFORE UPDATE OF status ON orders
WHEN OLD.status='Cancelled' AND NEW.status IN ('Shipped','Delivered')
BEGIN
  SELECT RAISE(ABORT,'Reopen the cancelled order before shipping or delivery.');
END;

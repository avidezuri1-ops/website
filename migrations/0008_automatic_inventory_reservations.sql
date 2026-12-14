-- Automatic inventory reservation and fulfilment lifecycle.
-- Additive trigger-based implementation: existing orders are not backfilled or deducted.
-- Inventory is enforced only for products with track_inventory=1.
-- available_quantity means physical on-hand stock; reserved_quantity is the portion
-- committed to active orders. Sellable stock is available_quantity-reserved_quantity.

CREATE TRIGGER IF NOT EXISTS trg_order_items_stock_check
BEFORE INSERT ON order_items
WHEN COALESCE((SELECT track_inventory FROM products WHERE id=NEW.product_id),0)=1
 AND COALESCE((SELECT status FROM orders WHERE id=NEW.order_id),'') IN ('Pending','Confirmed','Packed')
BEGIN
  SELECT CASE
    WHEN NOT EXISTS (
      SELECT 1 FROM inventory_levels
      WHERE product_id=NEW.product_id AND size_ml=NEW.size_ml
    ) THEN RAISE(ABORT,'Inventory is not configured for this product size.')
    WHEN (
      SELECT available_quantity-reserved_quantity
      FROM inventory_levels
      WHERE product_id=NEW.product_id AND size_ml=NEW.size_ml
    ) < NEW.quantity THEN RAISE(ABORT,'Insufficient stock for this product size.')
  END;
END;

CREATE TRIGGER IF NOT EXISTS trg_order_items_reserve_stock
AFTER INSERT ON order_items
WHEN COALESCE((SELECT track_inventory FROM products WHERE id=NEW.product_id),0)=1
 AND COALESCE((SELECT status FROM orders WHERE id=NEW.order_id),'') IN ('Pending','Confirmed','Packed')
BEGIN
  UPDATE inventory_levels
  SET reserved_quantity=reserved_quantity+NEW.quantity,
      updated_at=CURRENT_TIMESTAMP
  WHERE product_id=NEW.product_id AND size_ml=NEW.size_ml;
END;

CREATE TRIGGER IF NOT EXISTS trg_order_items_release_stock
AFTER DELETE ON order_items
WHEN COALESCE((SELECT track_inventory FROM products WHERE id=OLD.product_id),0)=1
 AND COALESCE((SELECT status FROM orders WHERE id=OLD.order_id),'') IN ('Pending','Confirmed','Packed')
BEGIN
  UPDATE inventory_levels
  SET reserved_quantity=reserved_quantity-OLD.quantity,
      updated_at=CURRENT_TIMESTAMP
  WHERE product_id=OLD.product_id AND size_ml=OLD.size_ml;
END;

-- Re-opening a cancelled order must re-reserve stock, and must fail safely if unavailable.
CREATE TRIGGER IF NOT EXISTS trg_order_reopen_stock_check
BEFORE UPDATE OF status ON orders
WHEN OLD.status='Cancelled' AND NEW.status IN ('Pending','Confirmed','Packed')
BEGIN
  SELECT CASE WHEN EXISTS (
    SELECT 1
    FROM order_items oi
    JOIN products p ON p.id=oi.product_id AND p.track_inventory=1
    LEFT JOIN inventory_levels il ON il.product_id=oi.product_id AND il.size_ml=oi.size_ml
    WHERE oi.order_id=NEW.id
    GROUP BY oi.product_id,oi.size_ml
    HAVING COALESCE(MAX(il.available_quantity-il.reserved_quantity),0) < SUM(oi.quantity)
  ) THEN RAISE(ABORT,'Insufficient stock to reopen this cancelled order.') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_order_reopen_stock_reserve
AFTER UPDATE OF status ON orders
WHEN OLD.status='Cancelled' AND NEW.status IN ('Pending','Confirmed','Packed')
BEGIN
  UPDATE inventory_levels
  SET reserved_quantity=reserved_quantity+(
    SELECT COALESCE(SUM(oi.quantity),0)
    FROM order_items oi
    JOIN products p ON p.id=oi.product_id AND p.track_inventory=1
    WHERE oi.order_id=NEW.id
      AND oi.product_id=inventory_levels.product_id
      AND oi.size_ml=inventory_levels.size_ml
  ),
  updated_at=CURRENT_TIMESTAMP
  WHERE EXISTS (
    SELECT 1 FROM order_items oi
    JOIN products p ON p.id=oi.product_id AND p.track_inventory=1
    WHERE oi.order_id=NEW.id
      AND oi.product_id=inventory_levels.product_id
      AND oi.size_ml=inventory_levels.size_ml
  );
END;

-- Cancellation releases reservations back to sellable stock without changing on-hand quantity.
CREATE TRIGGER IF NOT EXISTS trg_order_cancel_release_stock
AFTER UPDATE OF status ON orders
WHEN OLD.status IN ('Pending','Confirmed','Packed') AND NEW.status='Cancelled'
BEGIN
  UPDATE inventory_levels
  SET reserved_quantity=reserved_quantity-(
    SELECT COALESCE(SUM(oi.quantity),0)
    FROM order_items oi
    JOIN products p ON p.id=oi.product_id AND p.track_inventory=1
    WHERE oi.order_id=NEW.id
      AND oi.product_id=inventory_levels.product_id
      AND oi.size_ml=inventory_levels.size_ml
  ),
  updated_at=CURRENT_TIMESTAMP
  WHERE EXISTS (
    SELECT 1 FROM order_items oi
    JOIN products p ON p.id=oi.product_id AND p.track_inventory=1
    WHERE oi.order_id=NEW.id
      AND oi.product_id=inventory_levels.product_id
      AND oi.size_ml=inventory_levels.size_ml
  );
END;

-- Shipment/delivery commits the reservation: reduce both on-hand and reserved quantities.
-- OLD.status guard prevents double deduction on Shipped -> Delivered.
CREATE TRIGGER IF NOT EXISTS trg_order_fulfil_stock
AFTER UPDATE OF status ON orders
WHEN OLD.status IN ('Pending','Confirmed','Packed')
 AND NEW.status IN ('Shipped','Delivered')
BEGIN
  UPDATE inventory_levels
  SET available_quantity=available_quantity-(
    SELECT COALESCE(SUM(oi.quantity),0)
    FROM order_items oi
    JOIN products p ON p.id=oi.product_id AND p.track_inventory=1
    WHERE oi.order_id=NEW.id
      AND oi.product_id=inventory_levels.product_id
      AND oi.size_ml=inventory_levels.size_ml
  ),
  reserved_quantity=reserved_quantity-(
    SELECT COALESCE(SUM(oi.quantity),0)
    FROM order_items oi
    JOIN products p ON p.id=oi.product_id AND p.track_inventory=1
    WHERE oi.order_id=NEW.id
      AND oi.product_id=inventory_levels.product_id
      AND oi.size_ml=inventory_levels.size_ml
  ),
  updated_at=CURRENT_TIMESTAMP
  WHERE EXISTS (
    SELECT 1 FROM order_items oi
    JOIN products p ON p.id=oi.product_id AND p.track_inventory=1
    WHERE oi.order_id=NEW.id
      AND oi.product_id=inventory_levels.product_id
      AND oi.size_ml=inventory_levels.size_ml
  );

  INSERT INTO inventory_movements
    (product_id,size_ml,quantity_change,reason,reference,changed_by_admin_id)
  SELECT oi.product_id,oi.size_ml,-SUM(oi.quantity),'sale',NEW.order_number,NULL
  FROM order_items oi
  JOIN products p ON p.id=oi.product_id AND p.track_inventory=1
  WHERE oi.order_id=NEW.id
  GROUP BY oi.product_id,oi.size_ml;
END;

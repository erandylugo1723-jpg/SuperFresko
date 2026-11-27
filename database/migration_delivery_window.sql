USE superfresko_db;

SET @delivery_window_exists = (
    SELECT COUNT(*)
    FROM information_schema.columns
    WHERE table_schema = DATABASE()
      AND table_name = 'orders'
      AND column_name = 'delivery_window'
);

SET @delivery_window_ddl = IF(
    @delivery_window_exists = 0,
    'ALTER TABLE orders ADD COLUMN delivery_window VARCHAR(80) NULL AFTER fulfillment_type',
    'SELECT ''La columna orders.delivery_window ya existe'''
);

PREPARE delivery_window_stmt FROM @delivery_window_ddl;
EXECUTE delivery_window_stmt;
DEALLOCATE PREPARE delivery_window_stmt;

CREATE OR REPLACE VIEW v_orders_full AS
SELECT
    o.id,
    o.order_number,
    o.user_id,
    u.full_name AS customer_name,
    u.email AS customer_email,
    COALESCE(a.phone, u.phone, 'Sin teléfono') AS customer_phone,
    o.fulfillment_type,
    o.delivery_window,
    CASE
        WHEN o.fulfillment_type = 'pickup' THEN CONCAT('Sucursal: ', pb.name, ' — ', pb.street, ', ', pb.neighborhood)
        ELSE CONCAT(a.street, ', Col. ', a.neighborhood, ', C.P. ', a.postal_code, ', ', a.city)
    END AS delivery_address,
    COALESCE(a.references_text, 'Recoger en sucursal') AS delivery_references,
    o.status,
    o.subtotal,
    o.discount_total,
    o.club_discount,
    o.shipping_cost,
    o.total,
    o.total_cost,
    (o.total - o.total_cost) AS profit,
    o.club_member_at_purchase,
    o.club_savings,
    o.points_earned,
    p.payment_method,
    p.status AS payment_status,
    p.transaction_reference,
    d.status AS delivery_status,
    d.courier_user_id,
    courier.full_name AS courier_name,
    o.placed_at,
    o.updated_at
FROM orders o
INNER JOIN users u ON u.id = o.user_id
LEFT JOIN addresses a ON a.id = o.address_id
LEFT JOIN pickup_branches pb ON pb.id = o.pickup_branch_id
LEFT JOIN payments p ON p.order_id = o.id
LEFT JOIN deliveries d ON d.order_id = o.id
LEFT JOIN users courier ON courier.id = d.courier_user_id;

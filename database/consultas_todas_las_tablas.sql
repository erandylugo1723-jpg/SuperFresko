-- =============================================================================
-- SÚPERFRESKO - CONSULTAS DE LECTURA PARA MYSQL WORKBENCH
-- Todas son SELECT: no modifican ni eliminan información.
-- LIMIT 200 evita cargar demasiados resultados; quítalo si necesitas todo.
-- =============================================================================

USE superfresko_db;

-- 1. Roles
SELECT * FROM roles ORDER BY id LIMIT 200;

-- 2. Usuarios (se omite password_hash por seguridad)
SELECT id, role_id, full_name, email, phone, avatar_url, is_active, created_at, updated_at
FROM users
ORDER BY id
LIMIT 200;

-- 3. Direcciones
SELECT * FROM addresses ORDER BY id DESC LIMIT 200;

-- 4. Sucursales
SELECT * FROM pickup_branches ORDER BY id LIMIT 200;

-- 5. Categorías
SELECT * FROM categories ORDER BY id LIMIT 200;

-- 6. Proveedores
SELECT * FROM suppliers ORDER BY id LIMIT 200;

-- 7. Productos
SELECT * FROM products ORDER BY id LIMIT 200;

-- 8. Movimientos de inventario
SELECT * FROM stock_movements ORDER BY created_at DESC LIMIT 200;

-- 9. Órdenes a proveedores
SELECT * FROM supplier_orders ORDER BY created_at DESC LIMIT 200;

-- 10. Productos incluidos en órdenes a proveedores
SELECT * FROM supplier_order_items ORDER BY supplier_order_id DESC LIMIT 200;

-- 11. Membresías del Club
SELECT * FROM club_memberships ORDER BY id DESC LIMIT 200;

-- 12. Cupones
SELECT * FROM coupons ORDER BY id DESC LIMIT 200;

-- 13. Pedidos
SELECT * FROM orders ORDER BY placed_at DESC LIMIT 200;

-- 14. Productos incluidos en pedidos
SELECT * FROM order_items ORDER BY order_id DESC LIMIT 200;

-- 15. Pagos (no contiene números de tarjeta ni CVV)
SELECT * FROM payments ORDER BY created_at DESC LIMIT 200;

-- 16. Entregas
SELECT * FROM deliveries ORDER BY updated_at DESC LIMIT 200;

-- 17. Quejas
SELECT * FROM complaints ORDER BY created_at DESC LIMIT 200;

-- 18. Favoritos
SELECT * FROM favorites ORDER BY created_at DESC LIMIT 200;

-- 19. Carritos
SELECT * FROM carts ORDER BY updated_at DESC LIMIT 200;

-- 20. Productos dentro de carritos
SELECT * FROM cart_items ORDER BY updated_at DESC LIMIT 200;

-- 21. Vista completa de pedidos con cliente, dirección, pago y entrega
SELECT * FROM v_orders_full ORDER BY placed_at DESC LIMIT 200;

-- 22. Vista completa de quejas con datos del cliente y respuesta
SELECT * FROM v_complaints_full ORDER BY created_at DESC LIMIT 200;

-- =============================================================================
-- CONSULTAS RELACIONADAS (INFORMACIÓN MÁS FÁCIL DE LEER)
-- =============================================================================

-- Productos con categoría y proveedor
SELECT
    p.id AS producto_id,
    p.product_code AS codigo,
    p.name AS producto,
    c.name AS categoria,
    COALESCE(s.name, 'Sin proveedor') AS proveedor,
    p.unit_of_measure AS unidad,
    p.selling_price AS precio_venta,
    p.cost_price AS costo,
    p.stock AS stock_actual,
    p.minimum_stock AS stock_minimo,
    p.status AS estado,
    p.image_path AS imagen
FROM products p
LEFT JOIN categories c ON c.id = p.category_id
LEFT JOIN suppliers s ON s.id = p.supplier_id
ORDER BY c.name, p.name
LIMIT 200;

-- Pedidos con datos del cliente, pago y entrega
SELECT
    o.order_number AS folio,
    u.full_name AS cliente,
    u.email AS correo,
    o.fulfillment_type AS modalidad,
    o.status AS estado_pedido,
    o.subtotal,
    o.discount_total,
    o.shipping_cost,
    o.total,
    pay.payment_method AS metodo_pago,
    pay.status AS estado_pago,
    d.status AS estado_entrega,
    o.placed_at AS fecha
FROM orders o
JOIN users u ON u.id = o.user_id
LEFT JOIN payments pay ON pay.order_id = o.id
LEFT JOIN deliveries d ON d.order_id = o.id
ORDER BY o.placed_at DESC
LIMIT 200;

-- Detalle de productos vendidos por pedido
SELECT
    o.order_number AS folio,
    p.product_code AS codigo_producto,
    p.name AS producto,
    oi.quantity AS cantidad,
    oi.unit_of_measure AS unidad,
    oi.unit_price AS precio_unitario,
    oi.line_total AS total_linea
FROM order_items oi
JOIN orders o ON o.id = oi.order_id
JOIN products p ON p.id = oi.product_id
ORDER BY o.placed_at DESC, oi.id
LIMIT 200;

-- Kardex con nombre del producto y usuario que realizó el movimiento
SELECT
    sm.id AS movimiento_id,
    p.product_code AS codigo_producto,
    p.name AS producto,
    u.full_name AS realizado_por,
    sm.movement_type AS tipo,
    sm.quantity_change AS cambio,
    sm.quantity_before AS stock_anterior,
    sm.quantity_after AS stock_nuevo,
    sm.notes AS motivo,
    sm.created_at AS fecha
FROM stock_movements sm
JOIN products p ON p.id = sm.product_id
LEFT JOIN users u ON u.id = sm.changed_by
ORDER BY sm.created_at DESC
LIMIT 200;

-- Carritos con usuario y nombre del producto
SELECT
    u.email,
    u.full_name AS cliente,
    p.product_code AS codigo_producto,
    p.name AS producto,
    ci.quantity AS cantidad,
    ci.updated_at AS actualizado
FROM cart_items ci
JOIN carts c ON c.id = ci.cart_id
JOIN users u ON u.id = c.user_id
JOIN products p ON p.id = ci.product_id
ORDER BY ci.updated_at DESC
LIMIT 200;

-- Favoritos con cliente y producto
SELECT
    u.email,
    u.full_name AS cliente,
    p.product_code AS codigo_producto,
    p.name AS producto,
    f.created_at AS agregado
FROM favorites f
JOIN users u ON u.id = f.user_id
JOIN products p ON p.id = f.product_id
ORDER BY f.created_at DESC
LIMIT 200;

-- Órdenes a proveedores con nombre del proveedor
SELECT
    so.order_number AS folio,
    s.name AS proveedor,
    so.expected_delivery_date AS fecha_estimada,
    so.status AS estado,
    so.notes AS notas,
    so.created_at AS fecha_creacion
FROM supplier_orders so
JOIN suppliers s ON s.id = so.supplier_id
ORDER BY so.created_at DESC
LIMIT 200;

-- =============================================================================
-- FILTROS DE EJEMPLO: cambia el valor 1 por el ID que quieras consultar.
-- =============================================================================

-- Direcciones de un usuario
SELECT * FROM addresses WHERE user_id = 1 ORDER BY is_default DESC, id DESC;

-- Pedidos de un usuario
SELECT * FROM v_orders_full WHERE user_id = 1 ORDER BY placed_at DESC;

-- Membresía de un usuario
SELECT * FROM club_memberships WHERE user_id = 1;

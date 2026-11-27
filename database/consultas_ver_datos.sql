-- =============================================================================
-- SÚPERFRESKO - CONSULTAS SQL EXACTAS PARA MYSQL WORKBENCH (SCHEMA 3FN)
-- =============================================================================

USE superfresko_db;

-- =============================================================================
-- 1. CONSULTA DE PRODUCTOS, PROVEEDORES, PRECIOS, STOCK E IMÁGENES
-- =============================================================================
SELECT 
    p.id AS producto_id,
    p.product_code AS codigo,
    p.name AS producto,
    p.unit_of_measure AS unidad_venta,
    c.name AS categoria,
    COALESCE(s.name, 'Sin Proveedor') AS proveedor,
    CONCAT('$', FORMAT(p.selling_price, 2), ' / ', p.unit_of_measure) AS precio_venta,
    CONCAT('$', FORMAT(p.cost_price, 2), ' / ', p.unit_of_measure) AS costo,
    p.stock AS stock_actual,
    p.minimum_stock AS stock_minimo,
    p.status AS estado_stock,
    IF(p.image_path IS NOT NULL AND p.image_path != '', 'Sí tiene imagen', 'Sin imagen') AS imagen_guardada,
    IF(p.previous_price > p.selling_price, 'En Promoción', 'Precio Regular') AS estado_promo
FROM products p
LEFT JOIN categories c ON p.category_id = c.id
LEFT JOIN suppliers s ON p.supplier_id = s.id
ORDER BY c.id ASC, p.name ASC;

-- =============================================================================
-- 2. CONSULTA DE PEDIDOS CON CLIENTES Y PAGOS
-- =============================================================================
SELECT 
    o.id AS orden_id,
    o.order_number AS folio_pedido,
    u.full_name AS cliente,
    u.email AS correo_cliente,
    IF(o.fulfillment_type = 'home', 'Entrega a Domicilio', 'Recoger en Sucursal') AS modalidad_entrega,
    o.status AS estado_pedido,
    CONCAT('$', FORMAT(o.subtotal, 2)) AS subtotal,
    CONCAT('$', FORMAT(o.club_discount, 2)) AS descuento_club,
    CONCAT('$', FORMAT(o.shipping_cost, 2)) AS costo_envio,
    CONCAT('$', FORMAT(o.total, 2), ' MXN') AS total_cobrado,
    p.payment_method AS metodo_pago,
    p.status AS estado_pago,
    d.status AS estado_logistica,
    o.placed_at AS fecha_compra
FROM orders o
INNER JOIN users u ON u.id = o.user_id
LEFT JOIN payments p ON p.order_id = o.id
LEFT JOIN deliveries d ON d.order_id = o.id
ORDER BY o.placed_at DESC;

-- =============================================================================
-- 3. DETALLE DE ARTÍCULOS VENDIDOS EN CADA ORDEN
-- =============================================================================
SELECT 
    o.order_number AS folio_pedido,
    p.name AS producto,
    oi.quantity AS cantidad,
    oi.unit_of_measure AS unidad,
    CONCAT('$', FORMAT(oi.unit_price, 2)) AS precio_unitario,
    CONCAT('$', FORMAT(oi.line_total, 2)) AS total_linea
FROM order_items oi
INNER JOIN orders o ON oi.order_id = o.id
INNER JOIN products p ON oi.product_id = p.id
ORDER BY o.id DESC, oi.id ASC;

-- =============================================================================
-- 4. KARDEX Y MOVIMIENTOS DE INVENTARIO
-- =============================================================================
SELECT 
    sm.id AS folio_movimiento,
    sm.created_at AS fecha_hora,
    p.name AS producto,
    sm.movement_type AS tipo_movimiento,
    sm.quantity_change AS cambio_piezas,
    sm.quantity_before AS stock_antes,
    sm.quantity_after AS stock_despues,
    COALESCE(sm.notes, 'Venta en tienda') AS motivo
FROM stock_movements sm
INNER JOIN products p ON sm.product_id = p.id
ORDER BY sm.id DESC;

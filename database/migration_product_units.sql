-- Ejecutar una sola vez en una base existente para habilitar venta por unidad
-- y cantidades fraccionarias de hasta dos decimales.
USE superfresko_db;

ALTER TABLE products
    ADD COLUMN unit_of_measure ENUM('pieza', 'kg', 'g', 'L', 'paquete') NOT NULL DEFAULT 'pieza' AFTER short_name,
    MODIFY COLUMN stock DECIMAL(12,2) UNSIGNED NOT NULL DEFAULT 0,
    MODIFY COLUMN minimum_stock DECIMAL(12,2) UNSIGNED NOT NULL DEFAULT 5;

ALTER TABLE stock_movements
    MODIFY COLUMN quantity_change DECIMAL(12,2) NOT NULL,
    MODIFY COLUMN quantity_before DECIMAL(12,2) UNSIGNED NOT NULL,
    MODIFY COLUMN quantity_after DECIMAL(12,2) UNSIGNED NOT NULL;

ALTER TABLE cart_items
    MODIFY COLUMN quantity DECIMAL(12,2) UNSIGNED NOT NULL DEFAULT 1;

ALTER TABLE order_items
    ADD COLUMN unit_of_measure ENUM('pieza', 'kg', 'g', 'L', 'paquete') NOT NULL DEFAULT 'pieza' AFTER product_id,
    MODIFY COLUMN quantity DECIMAL(12,2) UNSIGNED NOT NULL;

-- Asignar las unidades conocidas del catálogo demostrativo existente.
UPDATE products
SET unit_of_measure = CASE sku
    WHEN 'SF-FRU-001' THEN 'kg'
    WHEN 'SF-LAC-001' THEN 'L'
    WHEN 'SF-FRU-002' THEN 'kg'
    WHEN 'SF-FRU-003' THEN 'kg'
    WHEN 'SF-CAR-002' THEN 'kg'
    WHEN 'SF-PAN-001' THEN 'paquete'
    WHEN 'SF-ABA-001' THEN 'paquete'
    WHEN 'SF-CAR-001' THEN 'paquete'
    WHEN 'SF-LAC-002' THEN 'paquete'
    WHEN 'SF-LAC-003' THEN 'paquete'
    WHEN 'SF-PAN-002' THEN 'paquete'
    WHEN 'SF-LAC-004' THEN 'paquete'
    ELSE unit_of_measure
END
WHERE sku IN (
    'SF-FRU-001', 'SF-LAC-001', 'SF-FRU-002', 'SF-FRU-003', 'SF-CAR-002',
    'SF-PAN-001', 'SF-ABA-001', 'SF-CAR-001', 'SF-LAC-002', 'SF-LAC-003',
    'SF-PAN-002', 'SF-LAC-004'
);

UPDATE order_items oi
JOIN products p ON p.id = oi.product_id
SET oi.unit_of_measure = p.unit_of_measure
WHERE oi.id > 0
  AND oi.unit_of_measure <> p.unit_of_measure;

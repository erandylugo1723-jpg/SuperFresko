-- =============================================================================
-- SúperFresko - Script para limpiar todos los productos de la base de datos MySQL
-- Ejecútalo en MySQL Workbench para dejar la base de datos lista para tus productos
-- =============================================================================

USE superfresko_db;

-- Desactivar temporalmente revisión de llaves foráneas para permitir el vaciado seguro
SET FOREIGN_KEY_CHECKS = 0;

-- 1. Limpiar tablas secundarias que hacen referencia a productos
TRUNCATE TABLE stock_movements;
TRUNCATE TABLE order_items;
TRUNCATE TABLE supplier_order_items;
TRUNCATE TABLE favorites;

-- 2. Limpiar tabla principal de productos
TRUNCATE TABLE products;

-- Reactivar revisión de llaves foráneas
SET FOREIGN_KEY_CHECKS = 1;

-- Verificar que la tabla de productos quedó completamente limpia (0 registros)
SELECT COUNT(*) AS total_productos_restantes FROM products;

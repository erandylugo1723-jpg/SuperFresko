-- =============================================================================
-- SÚPERFRESKO - ACTUALIZACIÓN DE PRODUCTOS, IMÁGENES Y RESOLUCIÓN DE ERROR 1062
-- Base de datos: superfresko_db (MySQL en Tercera Forma Normal - 3FN)
-- =============================================================================

USE superfresko_db;

-- -----------------------------------------------------------------------------
-- 1. ASEGURAR QUE LA COLUMNA DE IMAGEN SOPORTE RUTAS LARGAS, URLs O BASE64
-- -----------------------------------------------------------------------------
ALTER TABLE products 
MODIFY COLUMN image_path LONGTEXT NULL;

-- -----------------------------------------------------------------------------
-- 2. SOLUCIÓN AL ERROR: "Error Code: 1062. Duplicate entry for key 'products.uq_products_code'"
--
-- Causa: 'product_code' es un campo ÚNICO (UNIQUE). Si ya se insertó 'prod-gala-01',
-- intentar un 'INSERT INTO' normal con la misma clave provoca el error 1062.
--
-- OPCIÓN A (Recomendada): Usar "INSERT ... ON DUPLICATE KEY UPDATE".
-- Si el código no existe lo crea; si ya existe, actualiza sus datos e imagen sin error.
-- -----------------------------------------------------------------------------
INSERT INTO products
    (product_code, sku, category_id, supplier_id, name, short_name, 
     selling_price, previous_price, cost_price, stock, minimum_stock, 
     rating, review_count, guarantee_text, image_path, status)
VALUES
    ('prod-gala-01', 'SF-FRU-099', 1, 1, 'Manzana Gala Orgánica', 'Manzana Gala', 
     39.90, 45.00, 24.50, 100, 15, 
     4.9, 18, 'Garantía 100% Frescura', 'img/productos/prod-1.jpg', 'available')
ON DUPLICATE KEY UPDATE
    name = VALUES(name),
    short_name = VALUES(short_name),
    sku = VALUES(sku),
    category_id = VALUES(category_id),
    supplier_id = VALUES(supplier_id),
    selling_price = VALUES(selling_price),
    previous_price = VALUES(previous_price),
    cost_price = VALUES(cost_price),
    stock = VALUES(stock),
    minimum_stock = VALUES(minimum_stock),
    guarantee_text = VALUES(guarantee_text),
    image_path = VALUES(image_path),
    status = VALUES(status);

-- OPCIÓN B: Si deseas registrar un NUEVO producto diferente, usa un product_code y sku únicos:
INSERT INTO products
    (product_code, sku, category_id, supplier_id, name, short_name, 
     selling_price, previous_price, cost_price, stock, minimum_stock, 
     rating, review_count, guarantee_text, image_path, status)
VALUES
    ('prod-gala-02', 'SF-FRU-100', 1, 1, 'Manzana Gala Roja Fresca', 'Manzana Roja', 
     42.00, 49.00, 26.00, 85, 12, 
     4.9, 25, '100% Frescura del Campo', 'img/productos/prod-1.jpg', 'available')
ON DUPLICATE KEY UPDATE
    name = VALUES(name),
    selling_price = VALUES(selling_price),
    image_path = VALUES(image_path);

-- -----------------------------------------------------------------------------
-- 3. GESTIÓN DE QUEJAS: ACTUALIZAR Y ATENDER QUEJAS PENDIENTES
-- -----------------------------------------------------------------------------
-- Ver quejas pendientes de atender:
SELECT id, ticket_number, complaint_type, description, status, created_at 
FROM complaints 
WHERE status IN ('recibida', 'en_revision');

-- Atender y resolver una queja específica (Ejemplo ticket TK-90412 o por ID):
UPDATE complaints
SET 
    status = 'resuelta',
    response = 'Se revisó la solicitud con el departamento de calidad y se autorizó el reembolso o reemplazo del producto.',
    responded_by = 1, -- ID del usuario administrador
    responded_at = NOW()
WHERE status = 'recibida';

-- -----------------------------------------------------------------------------
-- 4. CONSULTA PARA VERIFICAR PRODUCTOS Y CATEGORÍAS DISPONIBLES EN EL FRONTEND
-- -----------------------------------------------------------------------------
SELECT 
    p.id,
    p.product_code,
    p.sku,
    c.name AS categoria,
    c.code AS categoria_codigo,
    p.name AS producto,
    p.selling_price AS precio,
    p.stock,
    p.image_path,
    p.status
FROM products p
INNER JOIN categories c ON c.id = p.category_id
ORDER BY c.id ASC, p.id DESC;

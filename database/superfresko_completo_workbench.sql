-- =============================================================================
-- SÚPERFRESKO - SCRIPT COMPLETO UNIFICADO PARA MYSQL WORKBENCH
-- Modelo Relacional Normalizado en Tercera Forma Normal (3FN)
-- Incluye: Eliminación de BD previa, Creación de Tablas, Vistas y Datos Iniciales
-- =============================================================================

-- 1. ELIMINACIÓN Y CREACIÓN LIMPIA DE LA BASE DE DATOS
DROP DATABASE IF EXISTS superfresko_db;

CREATE DATABASE superfresko_db
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_0900_ai_ci;

USE superfresko_db;

-- =============================================================================
-- SECCIÓN I: ESTRUCTURA DE TABLAS EN 3RA FORMA NORMAL (3FN)
-- =============================================================================

-- 1. ROLES
CREATE TABLE roles (
    id TINYINT UNSIGNED NOT NULL AUTO_INCREMENT,
    name VARCHAR(50) NOT NULL,
    description VARCHAR(150) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_roles_name (name)
) ENGINE=InnoDB;

-- 2. USUARIOS
CREATE TABLE users (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    role_id TINYINT UNSIGNED NOT NULL DEFAULT 1,
    full_name VARCHAR(150) NOT NULL,
    email VARCHAR(254) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    phone VARCHAR(30) NULL,
    avatar_url LONGTEXT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_users_email (email),
    KEY idx_users_role (role_id),
    CONSTRAINT fk_users_role
        FOREIGN KEY (role_id) REFERENCES roles (id)
        ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 3. DOMICILIOS DE ENTREGA (Normalizado vinculado a users para evitar dependencias transitivas)
CREATE TABLE addresses (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id BIGINT UNSIGNED NOT NULL,
    recipient_name VARCHAR(150) NOT NULL,
    phone VARCHAR(30) NOT NULL,
    street VARCHAR(180) NOT NULL,
    neighborhood VARCHAR(120) NOT NULL,
    postal_code VARCHAR(12) NOT NULL,
    city VARCHAR(120) NOT NULL DEFAULT 'Toluca',
    state VARCHAR(120) NOT NULL DEFAULT 'Estado de México',
    references_text VARCHAR(500) NULL,
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_addresses_user_default (user_id, is_default),
    CONSTRAINT fk_addresses_user
        FOREIGN KEY (user_id) REFERENCES users (id)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 4. SUCURSALES FÍSICAS (PICKUP)
CREATE TABLE pickup_branches (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    code VARCHAR(30) NOT NULL,
    name VARCHAR(150) NOT NULL,
    street VARCHAR(180) NOT NULL,
    neighborhood VARCHAR(120) NOT NULL,
    postal_code VARCHAR(12) NOT NULL,
    city VARCHAR(120) NOT NULL DEFAULT 'Toluca',
    state VARCHAR(120) NOT NULL DEFAULT 'Estado de México',
    phone VARCHAR(30) NULL,
    avatar_url LONGTEXT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_pickup_branches_code (code)
) ENGINE=InnoDB;

-- 5. CATEGORÍAS
CREATE TABLE categories (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    code VARCHAR(40) NOT NULL,
    name VARCHAR(120) NOT NULL,
    description VARCHAR(500) NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_categories_code (code),
    UNIQUE KEY uq_categories_name (name)
) ENGINE=InnoDB;

-- 6. PROVEEDORES
CREATE TABLE suppliers (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    name VARCHAR(180) NOT NULL,
    contact_name VARCHAR(150) NOT NULL,
    business_category VARCHAR(120) NOT NULL,
    phone VARCHAR(30) NOT NULL,
    email VARCHAR(254) NOT NULL,
    payment_terms VARCHAR(100) NULL DEFAULT 'Crédito 15 días',
    status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_suppliers_name (name),
    UNIQUE KEY uq_suppliers_email (email),
    KEY idx_suppliers_status (status)
) ENGINE=InnoDB;

-- 7. PRODUCTOS (Catálogo)
CREATE TABLE products (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    product_code VARCHAR(40) NOT NULL,
    sku VARCHAR(80) NOT NULL,
    category_id BIGINT UNSIGNED NOT NULL,
    supplier_id BIGINT UNSIGNED NULL,
    name VARCHAR(180) NOT NULL,
    short_name VARCHAR(120) NULL,
    description TEXT NULL,
    image_path LONGTEXT NULL,
    selling_price DECIMAL(10,2) NOT NULL,
    previous_price DECIMAL(10,2) NULL,
    cost_price DECIMAL(10,2) NOT NULL,
    stock INT UNSIGNED NOT NULL DEFAULT 0,
    minimum_stock INT UNSIGNED NOT NULL DEFAULT 5,
    rating DECIMAL(2,1) NULL DEFAULT 4.8,
    review_count INT UNSIGNED NOT NULL DEFAULT 0,
    guarantee_text VARCHAR(180) NULL,
    status ENUM('available', 'low_stock', 'out_of_stock', 'inactive') NOT NULL DEFAULT 'available',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_products_code (product_code),
    UNIQUE KEY uq_products_sku (sku),
    KEY idx_products_category (category_id),
    KEY idx_products_supplier (supplier_id),
    KEY idx_products_status (status),
    CONSTRAINT fk_products_category
        FOREIGN KEY (category_id) REFERENCES categories (id)
        ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT fk_products_supplier
        FOREIGN KEY (supplier_id) REFERENCES suppliers (id)
        ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT chk_products_selling_price CHECK (selling_price >= 0),
    CONSTRAINT chk_products_cost_price CHECK (cost_price >= 0),
    CONSTRAINT chk_products_rating CHECK (rating IS NULL OR rating BETWEEN 0 AND 5)
) ENGINE=InnoDB;

-- 8. KARDEX / MOVIMIENTOS DE INVENTARIO
CREATE TABLE stock_movements (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    product_id BIGINT UNSIGNED NOT NULL,
    changed_by BIGINT UNSIGNED NULL,
    movement_type ENUM('restock', 'sale', 'adjustment', 'return', 'correction') NOT NULL,
    quantity_change INT NOT NULL,
    quantity_before INT UNSIGNED NOT NULL,
    quantity_after INT UNSIGNED NOT NULL,
    notes VARCHAR(500) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_stock_movements_product (product_id),
    KEY idx_stock_movements_date (created_at),
    CONSTRAINT fk_stock_movements_product
        FOREIGN KEY (product_id) REFERENCES products (id)
        ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT fk_stock_movements_user
        FOREIGN KEY (changed_by) REFERENCES users (id)
        ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 9. MEMBRESÍAS CLUB
CREATE TABLE club_memberships (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id BIGINT UNSIGNED NOT NULL,
    membership_code VARCHAR(40) NOT NULL,
    plan ENUM('trial', 'paid') NOT NULL DEFAULT 'trial',
    status ENUM('active', 'expired', 'cancelled') NOT NULL DEFAULT 'active',
    points INT UNSIGNED NOT NULL DEFAULT 0,
    accumulated_savings DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    trial_used BOOLEAN NOT NULL DEFAULT FALSE,
    started_at DATETIME NOT NULL,
    expires_at DATETIME NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_club_memberships_user (user_id),
    UNIQUE KEY uq_club_memberships_code (membership_code),
    CONSTRAINT fk_club_memberships_user
        FOREIGN KEY (user_id) REFERENCES users (id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT chk_club_dates CHECK (expires_at >= started_at)
) ENGINE=InnoDB;

-- 10. TABLA LEGADA: CUPONES (se conserva por compatibilidad de órdenes anteriores)
CREATE TABLE coupons (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    code VARCHAR(40) NOT NULL,
    discount_type ENUM('fixed', 'percentage') NOT NULL DEFAULT 'fixed',
    discount_value DECIMAL(10,2) NOT NULL,
    requires_membership BOOLEAN NOT NULL DEFAULT TRUE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    starts_at DATETIME NULL,
    expires_at DATETIME NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_coupons_code (code)
) ENGINE=InnoDB;

-- 11. PEDIDOS (ORDERS) - Cumple 3FN: Referencia users, addresses y pickup_branches
CREATE TABLE orders (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    order_number VARCHAR(50) NOT NULL,
    user_id BIGINT UNSIGNED NOT NULL,
    coupon_id BIGINT UNSIGNED NULL,
    fulfillment_type ENUM('home', 'pickup') NOT NULL DEFAULT 'home',
    address_id BIGINT UNSIGNED NULL,
    pickup_branch_id INT UNSIGNED NULL,
    status ENUM('pendiente', 'preparando', 'en_camino', 'en_reparto', 'entregado', 'cancelado')
        NOT NULL DEFAULT 'pendiente',
    subtotal DECIMAL(10,2) NOT NULL,
    discount_total DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    club_discount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    shipping_cost DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    total DECIMAL(10,2) NOT NULL,
    total_cost DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    club_member_at_purchase BOOLEAN NOT NULL DEFAULT FALSE,
    club_savings DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    points_earned INT UNSIGNED NOT NULL DEFAULT 0,
    notes VARCHAR(500) NULL,
    placed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_orders_number (order_number),
    KEY idx_orders_user (user_id),
    KEY idx_orders_status_date (status, placed_at),
    CONSTRAINT fk_orders_user
        FOREIGN KEY (user_id) REFERENCES users (id)
        ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT fk_orders_coupon
        FOREIGN KEY (coupon_id) REFERENCES coupons (id)
        ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT fk_orders_address
        FOREIGN KEY (address_id) REFERENCES addresses (id)
        ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT fk_orders_branch
        FOREIGN KEY (pickup_branch_id) REFERENCES pickup_branches (id)
        ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT chk_orders_totals CHECK (
        subtotal >= 0 AND discount_total >= 0 AND shipping_cost >= 0 AND total >= 0
    )
) ENGINE=InnoDB;

-- 12. DETALLE DE PEDIDOS (ORDER_ITEMS) - Cumple 3FN: Líneas de venta
CREATE TABLE order_items (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    order_id BIGINT UNSIGNED NOT NULL,
    product_id BIGINT UNSIGNED NOT NULL,
    quantity INT UNSIGNED NOT NULL,
    unit_price DECIMAL(10,2) NOT NULL,
    unit_cost DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    discount_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    line_total DECIMAL(10,2) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_order_product (order_id, product_id),
    KEY idx_order_items_product (product_id),
    CONSTRAINT fk_order_items_order
        FOREIGN KEY (order_id) REFERENCES orders (id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_order_items_product
        FOREIGN KEY (product_id) REFERENCES products (id)
        ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT chk_order_items_qty CHECK (quantity > 0)
) ENGINE=InnoDB;

-- 13. PAGOS Y TRANSACCIONES
CREATE TABLE payments (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    order_id BIGINT UNSIGNED NOT NULL,
    payment_method ENUM('card', 'paypal', 'cash_on_delivery') NOT NULL,
    status ENUM('pending', 'authorized', 'paid', 'failed', 'refunded') NOT NULL DEFAULT 'pending',
    amount DECIMAL(10,2) NOT NULL,
    transaction_reference VARCHAR(150) NULL,
    paid_at DATETIME NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_payments_order (order_id),
    KEY idx_payments_status (status),
    CONSTRAINT fk_payments_order
        FOREIGN KEY (order_id) REFERENCES orders (id)
        ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT chk_payments_amount CHECK (amount >= 0)
) ENGINE=InnoDB;

-- 14. LOGÍSTICA Y ENTREGAS (DELIVERIES)
CREATE TABLE deliveries (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    order_id BIGINT UNSIGNED NOT NULL,
    courier_user_id BIGINT UNSIGNED NULL,
    status ENUM('waiting', 'assigned', 'picked_up', 'in_transit', 'delivered', 'cancelled')
        NOT NULL DEFAULT 'waiting',
    latitude DECIMAL(10,7) NULL,
    longitude DECIMAL(10,7) NULL,
    estimated_arrival DATETIME NULL,
    picked_up_at DATETIME NULL,
    delivered_at DATETIME NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_deliveries_order (order_id),
    KEY idx_deliveries_courier (courier_user_id),
    CONSTRAINT fk_deliveries_order
        FOREIGN KEY (order_id) REFERENCES orders (id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_deliveries_courier
        FOREIGN KEY (courier_user_id) REFERENCES users (id)
        ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 15. QUEJAS Y RECLAMACIONES (COMPLAINTS)
CREATE TABLE complaints (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    ticket_number VARCHAR(40) NOT NULL,
    user_id BIGINT UNSIGNED NOT NULL,
    order_id BIGINT UNSIGNED NULL,
    complaint_type VARCHAR(120) NOT NULL,
    description TEXT NOT NULL,
    status ENUM('recibida', 'en_revision', 'resuelta', 'cerrada') NOT NULL DEFAULT 'recibida',
    response TEXT NULL,
    responded_by BIGINT UNSIGNED NULL,
    responded_at DATETIME NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_complaints_ticket (ticket_number),
    KEY idx_complaints_user (user_id),
    KEY idx_complaints_order (order_id),
    KEY idx_complaints_status (status),
    CONSTRAINT fk_complaints_user
        FOREIGN KEY (user_id) REFERENCES users (id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_complaints_order
        FOREIGN KEY (order_id) REFERENCES orders (id)
        ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT fk_complaints_admin
        FOREIGN KEY (responded_by) REFERENCES users (id)
        ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 16. FAVORITOS
CREATE TABLE favorites (
    user_id BIGINT UNSIGNED NOT NULL,
    product_id BIGINT UNSIGNED NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, product_id),
    CONSTRAINT fk_favorites_user
        FOREIGN KEY (user_id) REFERENCES users (id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_favorites_product
        FOREIGN KEY (product_id) REFERENCES products (id)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 17. CARRITO DE COMPRAS PERSISTENTE
CREATE TABLE carts (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id BIGINT UNSIGNED NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_carts_user (user_id),
    CONSTRAINT fk_carts_user
        FOREIGN KEY (user_id) REFERENCES users (id)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE cart_items (
    cart_id BIGINT UNSIGNED NOT NULL,
    product_id BIGINT UNSIGNED NOT NULL,
    quantity INT UNSIGNED NOT NULL DEFAULT 1,
    added_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (cart_id, product_id),
    CONSTRAINT fk_cart_items_cart
        FOREIGN KEY (cart_id) REFERENCES carts (id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_cart_items_product
        FOREIGN KEY (product_id) REFERENCES products (id)
        ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT chk_cart_items_qty CHECK (quantity > 0)
) ENGINE=InnoDB;

-- =============================================================================
-- SECCIÓN II: VISTAS CONSOLIDADAS PARA REPORTES
-- =============================================================================

CREATE OR REPLACE VIEW v_orders_full AS
SELECT 
    o.id,
    o.order_number,
    o.user_id,
    u.full_name AS customer_name,
    u.email AS customer_email,
    COALESCE(a.phone, u.phone, 'Sin teléfono') AS customer_phone,
    o.fulfillment_type,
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

CREATE OR REPLACE VIEW v_complaints_full AS
SELECT
    c.id,
    c.ticket_number,
    c.user_id,
    u.full_name AS customer_name,
    u.email AS customer_email,
    c.order_id,
    o.order_number,
    c.complaint_type,
    c.description,
    c.status,
    c.response,
    c.responded_by,
    admin.full_name AS responded_by_name,
    c.responded_at,
    c.created_at,
    c.updated_at
FROM complaints c
INNER JOIN users u ON u.id = c.user_id
LEFT JOIN orders o ON o.id = c.order_id
LEFT JOIN users admin ON admin.id = c.responded_by;

-- =============================================================================
-- SECCIÓN III: CARGA DE DATOS INICIALES (DEMOSTRACIÓN COMPLETA)
-- =============================================================================

-- 1. ROLES
INSERT IGNORE INTO roles (id, name, description) VALUES
    (1, 'cliente', 'Cliente final que realiza compras y pedidos en la tienda'),
    (2, 'admin', 'Administrador con acceso total al inventario, ventas y quejas'),
    (3, 'repartidor', 'Personal de entrega y logística de pedidos a domicilio');

-- 2. USUARIOS
INSERT IGNORE INTO users (id, role_id, full_name, email, password_hash, phone) VALUES
    (1, 2, 'Administrador General', 'admin@superfresko.com', 'Admin123*', '7225550100'),
    (2, 1, 'Juan Pérez González', 'cliente@superfresko.com', '12345678', '7225550192'),
    (3, 3, 'Carlos Mendoza (Repartidor)', 'repartidor@superfresko.com', '12345678', '7225550193');

-- 3. DOMICILIOS DE ENTREGA
INSERT IGNORE INTO addresses (id, user_id, recipient_name, phone, street, neighborhood, postal_code, city, state, references_text, is_default) VALUES
    (1, 2, 'Juan Pérez González', '7225550192', 'Av. Benito Juárez 405', 'San Sebastián', '50170', 'Toluca', 'Estado de México', 'Casa blanca de 2 pisos frente a la farmacia', TRUE);

-- 4. SUCURSAL DE RECOLECCIÓN (PICKUP)
INSERT IGNORE INTO pickup_branches (id, code, name, street, neighborhood, postal_code, city, state, phone) VALUES
    (1, 'SUC-TOL-01', 'Sucursal Toluca Centro', 'Av. Independencia 302', 'Centro', '50000', 'Toluca', 'Estado de México', '7221234567');

-- 5. CATEGORÍAS
INSERT IGNORE INTO categories (id, code, name, description) VALUES
    (1, 'frutas', 'Frutas y Verduras', 'Productos frescos del campo cosechados diariamente'),
    (2, 'lacteos', 'Lácteos y Huevos', 'Leche, quesos artesanales, crema y huevo de rancho'),
    (3, 'panaderia', 'Panadería', 'Pan artesanal horneado del día con ingredientes selectos'),
    (4, 'carnes', 'Carnes y Pollo', 'Cortes selectos e inspección TIF garantizada'),
    (5, 'abarrotes', 'Abarrotes y Despensa', 'Despensa básica, conservas, café y granos');

-- 6. PROVEEDORES
INSERT IGNORE INTO suppliers (id, name, contact_name, business_category, phone, email, payment_terms, status) VALUES
    (1, 'Distribuidora Agrícola del Valle', 'Ing. Roberto Garza', 'Frutas y Verduras', '7224441122', 'proveedor.agricola@valle.mx', 'Crédito 15 días', 'active'),
    (2, 'Lácteos Santa Clara del Centro', 'Lic. Mariana Ruiz', 'Lácteos y Huevos', '7223338899', 'contacto@santaclaracentro.mx', 'Contado', 'active'),
    (3, 'Panificadora La Tradición', 'Don Alberto Cruz', 'Panadería Artesanal', '7227772233', 'ventas@latradicion.mx', 'Semanal', 'active'),
    (4, 'Carnes Selectas San Juan', 'MVZ Héctor Salazar', 'Carnes y Aves', '7228883344', 'pedidos@carnesanuan.mx', 'Crédito 30 días', 'active'),
    (5, 'Abarrotera Nacional Toluca', 'Sra. Patricia Lugo', 'Abarrotes en General', '7229995566', 'distribucion@abarroteranacional.mx', 'Crédito 15 días', 'active');

-- 7. PRODUCTOS EN CATÁLOGO
INSERT IGNORE INTO products
    (id, product_code, sku, category_id, supplier_id, name, short_name, selling_price, previous_price,
     cost_price, stock, minimum_stock, rating, review_count, guarantee_text, status)
VALUES
    (1, 'prod-1', 'SF-FRU-001', 1, 1, 'Manzana Gala Seleccionada (1 kg)', 'Manzana Gala', 38.50, 48.00, 23.87, 45, 5, 4.9, 142, '100% Frescura Garantizada', 'available'),
    (2, 'prod-2', 'SF-LAC-001', 2, 2, 'Leche Entera Ultrapasteurizada 1L', 'Leche Entera', 26.00, 30.50, 16.12, 60, 5, 4.9, 230, '100% Pura de Vaca', 'available'),
    (3, 'prod-3', 'SF-PAN-001', 3, 3, 'Pan Integral Artesanal 680g', 'Pan Integral', 45.00, NULL, 27.90, 35, 5, 4.8, 88, 'Horneado del día', 'available'),
    (4, 'prod-4', 'SF-ABA-001', 5, 5, 'Café Soluble Gourmet Clásico 200g', 'Café Gourmet', 89.00, 127.00, 55.18, 30, 5, 4.9, 310, 'Grano Selecto Arábica', 'available'),
    (5, 'prod-5', 'SF-FRU-002', 1, 1, 'Aguacate Hass Extra (1 kg)', 'Aguacate Hass', 58.00, 72.00, 35.96, 40, 5, 4.9, 195, 'Punto exacto de maduración', 'available'),
    (6, 'prod-6', 'SF-CAR-001', 4, 4, 'Pechuga de Pollo Fresca sin Hueso (800g)', 'Pechuga de Pollo', 89.00, 115.00, 55.18, 28, 5, 4.9, 160, 'Inspección TIF Garantizada', 'available'),
    (7, 'prod-7', 'SF-LAC-002', 2, 2, 'Huevo Blanco de Rancho (12 pzas)', 'Huevo Blanco', 42.00, 48.00, 26.04, 30, 5, 4.8, 112, 'Seleccionado a mano', 'available'),
    (8, 'prod-8', 'SF-FRU-003', 1, 1, 'Plátano Tabasco Premium (1 kg)', 'Plátano Tabasco', 22.00, 26.00, 13.64, 75, 5, 4.8, 94, 'Maduración natural', 'available'),
    (9, 'prod-9', 'SF-LAC-003', 2, 2, 'Queso Oaxaca Tradicional (400g)', 'Queso Oaxaca', 65.00, 78.00, 40.30, 32, 5, 4.9, 175, 'Hebra suave y cremosa', 'available'),
    (10, 'prod-10', 'SF-PAN-002', 3, 3, 'Cuernitos de Mantequilla (4 pzas)', 'Cuernitos Mantequilla', 36.00, 42.00, 22.32, 25, 5, 4.9, 85, '100% Mantequilla Pura', 'available'),
    (11, 'prod-11', 'SF-CAR-002', 4, 4, 'Carne Molida de Res 90/10 (1 kg)', 'Carne Molida 90/10', 138.00, 165.00, 85.56, 18, 5, 4.8, 72, '90% Carne Magra', 'available'),
    (12, 'prod-12', 'SF-LAC-004', 2, 2, 'Yogurt Griego Natural 900g', 'Yogurt Griego', 49.00, NULL, 30.38, 30, 5, 4.8, 64, 'Sin Azúcar Añadida', 'available');

-- 8. MEMBRESÍA CLUB
INSERT IGNORE INTO club_memberships (id, user_id, membership_code, plan, status, points, accumulated_savings, trial_used, started_at, expires_at) VALUES
    (1, 2, 'CLUB-SF-9921', 'trial', 'active', 120, 85.50, TRUE, NOW(), DATE_ADD(NOW(), INTERVAL 30 DAY));

-- 9. PEDIDO DEMOSTRATIVO CON DETALLES NORMALIZADOS (3FN)
INSERT IGNORE INTO orders 
    (id, order_number, user_id, coupon_id, fulfillment_type, address_id, pickup_branch_id, status, subtotal, discount_total, club_discount, shipping_cost, total, total_cost, club_member_at_purchase, club_savings, points_earned, notes, placed_at)
VALUES
    (1, 'SF-84920', 2, NULL, 'home', 1, NULL, 'en_camino', 256.50, 0.00, 25.65, 0.00, 230.85, 154.20, TRUE, 25.65, 46, 'Entregar antes de las 6pm', NOW());

INSERT IGNORE INTO order_items (id, order_id, product_id, quantity, unit_price, unit_cost, discount_amount, line_total) VALUES
    (1, 1, 1, 2, 38.50, 23.87, 0.00, 77.00),
    (2, 1, 2, 3, 26.00, 16.12, 0.00, 78.00),
    (3, 1, 5, 1, 58.00, 35.96, 0.00, 58.00),
    (4, 1, 3, 1, 45.00, 27.90, 0.00, 45.00);

INSERT IGNORE INTO payments (id, order_id, payment_method, status, amount, transaction_reference, paid_at) VALUES
    (1, 1, 'card', 'paid', 230.85, 'PAY-AUTH-99238', NOW());

INSERT IGNORE INTO deliveries (id, order_id, courier_user_id, status, latitude, longitude, estimated_arrival) VALUES
    (1, 1, 3, 'in_transit', 19.2925, -99.6569, DATE_ADD(NOW(), INTERVAL 25 MINUTE));

-- 10. QUEJA DEMOSTRATIVA
INSERT IGNORE INTO complaints (id, ticket_number, user_id, order_id, complaint_type, description, status) VALUES
    (1, 'TKT-1001', 2, 1, 'Retraso en entrega', 'El pedido tardó 15 minutos más de lo estipulado en la app.', 'en_revision');

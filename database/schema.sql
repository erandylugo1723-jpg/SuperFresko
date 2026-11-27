-- =============================================================================
-- BASE DE DATOS SÚPERFRESKO - ESQUEMA EN TERCERA FORMA NORMAL (3FN)
-- Proyecto: Supermercado en Línea SúperFresko
-- Motor: MySQL 8.0+ / InnoDB / UTF8MB4
-- =============================================================================
-- CUMPLIMIENTO DE FORMAS NORMALES:
-- 1FN: Todos los campos son atómicos, sin listas, arrays ni grupos repetitivos.
--      Toda tabla posee una clave primaria bien identificada.
-- 2FN: Cumple 1FN y cada atributo no clave depende funcionalmente de la totalidad
--      de la clave primaria (sin dependencias parciales).
-- 3FN: Cumple 2FN y no existen dependencias transitivas (ningún atributo no clave
--      depende de otro atributo no clave; todas las relaciones entre entidades
--      se resuelven a través de claves foráneas directas).
-- =============================================================================

DROP DATABASE IF EXISTS superfresko_db;

CREATE DATABASE superfresko_db
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_0900_ai_ci;

USE superfresko_db;

-- -----------------------------------------------------------------------------
-- 1. TABLA: roles
-- Catálogo normalizado de roles de sistema para evitar redundancia y anomalías.
-- -----------------------------------------------------------------------------
CREATE TABLE roles (
    id TINYINT UNSIGNED NOT NULL AUTO_INCREMENT,
    name VARCHAR(50) NOT NULL,
    description VARCHAR(150) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_roles_name (name)
) ENGINE=InnoDB;

-- -----------------------------------------------------------------------------
-- 2. TABLA: users
-- Usuarios del sistema (clientes, administradores, repartidores).
-- Depende de roles(id).
-- -----------------------------------------------------------------------------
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

-- -----------------------------------------------------------------------------
-- 3. TABLA: addresses
-- Domicilios de los usuarios (entrega a domicilio).
-- Relación 1:N con users. Evita dependencias transitivas en orders.
-- -----------------------------------------------------------------------------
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

-- -----------------------------------------------------------------------------
-- 4. TABLA: pickup_branches
-- Sucursales físicas disponibles para la modalidad "Recoger en Tienda".
-- -----------------------------------------------------------------------------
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

-- -----------------------------------------------------------------------------
-- 5. TABLA: categories
-- Categorías de los productos en catálogo.
-- -----------------------------------------------------------------------------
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

-- -----------------------------------------------------------------------------
-- 6. TABLA: suppliers
-- Proveedores oficiales de productos e insumos.
-- -----------------------------------------------------------------------------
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

-- -----------------------------------------------------------------------------
-- 7. TABLA: products
-- Catálogo de productos en venta.
-- Llaves foráneas a categories y suppliers (3FN).
-- -----------------------------------------------------------------------------
CREATE TABLE products (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    product_code VARCHAR(40) NOT NULL,
    sku VARCHAR(80) NOT NULL,
    category_id BIGINT UNSIGNED NOT NULL,
    supplier_id BIGINT UNSIGNED NULL,
    name VARCHAR(180) NOT NULL,
    short_name VARCHAR(120) NULL,
    unit_of_measure ENUM('pieza', 'kg', 'g', 'L', 'paquete') NOT NULL DEFAULT 'pieza',
    description TEXT NULL,
    image_path LONGTEXT NULL,
    selling_price DECIMAL(10,2) NOT NULL,
    previous_price DECIMAL(10,2) NULL,
    cost_price DECIMAL(10,2) NOT NULL,
    stock DECIMAL(12,2) UNSIGNED NOT NULL DEFAULT 0,
    minimum_stock DECIMAL(12,2) UNSIGNED NOT NULL DEFAULT 5,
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

-- -----------------------------------------------------------------------------
-- 8. TABLA: stock_movements (Kardex de Inventario)
-- Auditoría de entradas, salidas y correcciones de existencias.
-- -----------------------------------------------------------------------------
CREATE TABLE stock_movements (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    product_id BIGINT UNSIGNED NOT NULL,
    changed_by BIGINT UNSIGNED NULL,
    movement_type ENUM('restock', 'sale', 'adjustment', 'return', 'correction') NOT NULL,
    quantity_change DECIMAL(12,2) NOT NULL,
    quantity_before DECIMAL(12,2) UNSIGNED NOT NULL,
    quantity_after DECIMAL(12,2) UNSIGNED NOT NULL,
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

-- -----------------------------------------------------------------------------
-- 9. TABLAS: supplier_orders y supplier_order_items
-- Solicitudes de abastecimiento y sus productos/cantidades.
-- El inventario se actualiza únicamente al marcar la solicitud como recibida.
-- -----------------------------------------------------------------------------
CREATE TABLE supplier_orders (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    order_number VARCHAR(50) NOT NULL,
    supplier_id BIGINT UNSIGNED NOT NULL,
    expected_delivery_date DATE NOT NULL,
    status ENUM('requested', 'received', 'cancelled') NOT NULL DEFAULT 'requested',
    notes VARCHAR(500) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_supplier_orders_number (order_number),
    KEY idx_supplier_orders_supplier (supplier_id),
    KEY idx_supplier_orders_status_date (status, created_at),
    CONSTRAINT fk_supplier_orders_supplier
        FOREIGN KEY (supplier_id) REFERENCES suppliers (id)
        ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE supplier_order_items (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    supplier_order_id BIGINT UNSIGNED NOT NULL,
    product_id BIGINT UNSIGNED NOT NULL,
    quantity INT UNSIGNED NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_supplier_order_product (supplier_order_id, product_id),
    KEY idx_supplier_order_items_product (product_id),
    CONSTRAINT fk_supplier_order_items_order
        FOREIGN KEY (supplier_order_id) REFERENCES supplier_orders (id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_supplier_order_items_product
        FOREIGN KEY (product_id) REFERENCES products (id)
        ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT chk_supplier_order_items_quantity CHECK (quantity > 0)
) ENGINE=InnoDB;

-- -----------------------------------------------------------------------------
-- 10. TABLA: club_memberships
-- Membresías del Club SúperFresko asociadas a cada cliente.
-- -----------------------------------------------------------------------------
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

-- -----------------------------------------------------------------------------
-- 11. TABLA LEGADA: coupons (se conserva por compatibilidad de órdenes anteriores).
-- -----------------------------------------------------------------------------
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

-- -----------------------------------------------------------------------------
-- 12. TABLA: orders
-- Pedidos realizados.
-- En 3FN: NO almacena redundantemente nombre/correo del usuario ni textos de
-- dirección repetidos; se referencia a users(id), addresses(id), pickup_branches(id).
-- -----------------------------------------------------------------------------
CREATE TABLE orders (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    order_number VARCHAR(50) NOT NULL,
    user_id BIGINT UNSIGNED NOT NULL,
    coupon_id BIGINT UNSIGNED NULL,
    fulfillment_type ENUM('home', 'pickup') NOT NULL DEFAULT 'home',
    delivery_window VARCHAR(80) NULL,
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

-- -----------------------------------------------------------------------------
-- 13. TABLA: order_items
-- Líneas de detalle de cada pedido.
-- 3FN: Los atributos no clave (quantity, unit_price, unit_cost, line_total)
-- dependen exclusivamente de esta línea de pedido. Los datos del producto
-- se consultan por product_id.
-- -----------------------------------------------------------------------------
CREATE TABLE order_items (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    order_id BIGINT UNSIGNED NOT NULL,
    product_id BIGINT UNSIGNED NOT NULL,
    unit_of_measure ENUM('pieza', 'kg', 'g', 'L', 'paquete') NOT NULL DEFAULT 'pieza',
    quantity DECIMAL(12,2) UNSIGNED NOT NULL,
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

-- -----------------------------------------------------------------------------
-- 14. TABLA: payments
-- Registro de pagos y transacciones financieras asociadas al pedido.
-- -----------------------------------------------------------------------------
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

-- -----------------------------------------------------------------------------
-- 15. TABLA: deliveries
-- Gestión de logística y entrega por parte del repartidor.
-- -----------------------------------------------------------------------------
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

-- -----------------------------------------------------------------------------
-- 16. TABLA: complaints
-- Sistema de quejas, reclamaciones y tickets de soporte.
-- 3FN: Asocia user_id y order_id directamente a las tablas de origen.
-- -----------------------------------------------------------------------------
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

-- -----------------------------------------------------------------------------
-- 17. TABLA: favorites
-- Lista de productos favoritos por usuario.
-- Clave primaria compuesta (user_id, product_id).
-- -----------------------------------------------------------------------------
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

-- -----------------------------------------------------------------------------
-- 18. TABLAS: carts y cart_items
-- Carrito de compras persistente en base de datos.
-- -----------------------------------------------------------------------------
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
    quantity DECIMAL(12,2) UNSIGNED NOT NULL DEFAULT 1,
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

-- -----------------------------------------------------------------------------
-- VISTAS CONSOLIDADAS PARA REPORTES Y CONSULTAS RÁPIDAS
-- -----------------------------------------------------------------------------

-- Vista completa de pedidos con datos de cliente, entrega y pago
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

-- Vista completa de quejas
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

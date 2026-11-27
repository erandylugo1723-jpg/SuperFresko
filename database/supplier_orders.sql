-- Ejecutar despues de crear suppliers y products en la base de datos existente.
CREATE TABLE IF NOT EXISTS supplier_orders (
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

CREATE TABLE IF NOT EXISTS supplier_order_items (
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

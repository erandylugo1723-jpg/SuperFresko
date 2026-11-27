-- =============================================================================
-- SÚPERFRESKO - CARGA DE DATOS INICIALES (SEED DEMOSTRATIVO)
-- Compatible con el esquema en 3FN de superfresko_db
-- =============================================================================

USE superfresko_db;

-- 1. ROLES
INSERT IGNORE INTO roles (id, name, description) VALUES
    (1, 'cliente', 'Cliente final que realiza compras y pedidos en la tienda'),
    (2, 'admin', 'Administrador con acceso total al inventario, ventas y quejas'),
    (3, 'repartidor', 'Personal de entrega y logística de pedidos a domicilio');

-- 2. USUARIOS INICIALES (Contraseñas demostrativas: Admin123*, 123456)
-- password_hash almacena el hash sha256 o texto demostrativo aceptado por el backend
INSERT IGNORE INTO users (id, role_id, full_name, email, password_hash, phone) VALUES
    (1, 2, 'Administrador General', 'admin@superfresko.com', 'Admin123*', '7225550100'),
    (2, 1, 'Juan Pérez González', 'cliente@superfresko.com', '12345678', '7225550192'),
    (3, 3, 'Carlos Mendoza (Repartidor)', 'repartidor@superfresko.com', '12345678', '7225550193');

-- 3. DOMICILIOS DE ENTREGA
INSERT IGNORE INTO addresses (id, user_id, recipient_name, phone, street, neighborhood, postal_code, city, state, references_text, is_default) VALUES
    (1, 2, 'Juan Pérez González', '7225550192', 'Av. Benito Juárez 405', 'San Sebastián', '50170', 'Toluca', 'Estado de México', 'Casa blanca de 2 pisos frente a la farmacia', TRUE);

-- 4. SUCURSALES DE RECOLECCIÓN (PICKUP)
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
    (id, product_code, sku, category_id, supplier_id, name, short_name, unit_of_measure, selling_price, previous_price,
     cost_price, stock, minimum_stock, rating, review_count, guarantee_text, status)
VALUES
    (1, 'prod-1', 'SF-FRU-001', 1, 1, 'Manzana Gala Seleccionada (1 kg)', 'Manzana Gala', 'kg', 38.50, 48.00, 23.87, 45, 5, 4.9, 142, '100% Frescura Garantizada', 'available'),
    (2, 'prod-2', 'SF-LAC-001', 2, 2, 'Leche Entera Ultrapasteurizada 1L', 'Leche Entera', 'L', 26.00, 30.50, 16.12, 60, 5, 4.9, 230, '100% Pura de Vaca', 'available'),
    (3, 'prod-3', 'SF-PAN-001', 3, 3, 'Pan Integral Artesanal 680g', 'Pan Integral', 'paquete', 45.00, NULL, 27.90, 35, 5, 4.8, 88, 'Horneado del día', 'available'),
    (4, 'prod-4', 'SF-ABA-001', 5, 5, 'Café Soluble Gourmet Clásico 200g', 'Café Gourmet', 'paquete', 89.00, 127.00, 55.18, 30, 5, 4.9, 310, 'Grano Selecto Arábica', 'available'),
    (5, 'prod-5', 'SF-FRU-002', 1, 1, 'Aguacate Hass Extra (1 kg)', 'Aguacate Hass', 'kg', 58.00, 72.00, 35.96, 40, 5, 4.9, 195, 'Punto exacto de maduración', 'available'),
    (6, 'prod-6', 'SF-CAR-001', 4, 4, 'Pechuga de Pollo Fresca sin Hueso (800g)', 'Pechuga de Pollo', 'paquete', 89.00, 115.00, 55.18, 28, 5, 4.9, 160, 'Inspección TIF Garantizada', 'available'),
    (7, 'prod-7', 'SF-LAC-002', 2, 2, 'Huevo Blanco de Rancho (12 pzas)', 'Huevo Blanco', 'paquete', 42.00, 48.00, 26.04, 30, 5, 4.8, 112, 'Seleccionado a mano', 'available'),
    (8, 'prod-8', 'SF-FRU-003', 1, 1, 'Plátano Tabasco Premium (1 kg)', 'Plátano Tabasco', 'kg', 22.00, 26.00, 13.64, 75, 5, 4.8, 94, 'Maduración natural', 'available'),
    (9, 'prod-9', 'SF-LAC-003', 2, 2, 'Queso Oaxaca Tradicional (400g)', 'Queso Oaxaca', 'paquete', 65.00, 78.00, 40.30, 32, 5, 4.9, 175, 'Hebra suave y cremosa', 'available'),
    (10, 'prod-10', 'SF-PAN-002', 3, 3, 'Cuernitos de Mantequilla (4 pzas)', 'Cuernitos Mantequilla', 'paquete', 36.00, 42.00, 22.32, 25, 5, 4.9, 85, '100% Mantequilla Pura', 'available'),
    (11, 'prod-11', 'SF-CAR-002', 4, 4, 'Carne Molida de Res 90/10 (1 kg)', 'Carne Molida 90/10', 'kg', 138.00, 165.00, 85.56, 18, 5, 4.8, 72, '90% Carne Magra', 'available'),
    (12, 'prod-12', 'SF-LAC-004', 2, 2, 'Yogurt Griego Natural 900g', 'Yogurt Griego', 'paquete', 49.00, NULL, 30.38, 30, 5, 4.8, 64, 'Sin Azúcar Añadida', 'available');

-- 8. MEMBRESÍA CLUB INICIAL
INSERT IGNORE INTO club_memberships (id, user_id, membership_code, plan, status, points, accumulated_savings, trial_used, started_at, expires_at) VALUES
    (1, 2, 'CLUB-SF-9921', 'trial', 'active', 120, 85.50, TRUE, NOW(), DATE_ADD(NOW(), INTERVAL 30 DAY));

-- 9. PEDIDO DEMOSTRATIVO CON DETALLES NORMALIZADOS (3FN)
INSERT IGNORE INTO orders 
    (id, order_number, user_id, coupon_id, fulfillment_type, address_id, pickup_branch_id, status, subtotal, discount_total, club_discount, shipping_cost, total, total_cost, club_member_at_purchase, club_savings, points_earned, notes, placed_at)
VALUES
    (1, 'SF-84920', 2, NULL, 'home', 1, NULL, 'en_camino', 256.50, 0.00, 25.65, 0.00, 230.85, 154.20, TRUE, 25.65, 46, 'Entregar antes de las 6pm', NOW());

INSERT IGNORE INTO order_items (id, order_id, product_id, unit_of_measure, quantity, unit_price, unit_cost, discount_amount, line_total) VALUES
    (1, 1, 1, 'kg', 2, 38.50, 23.87, 0.00, 77.00),
    (2, 1, 2, 'L', 3, 26.00, 16.12, 0.00, 78.00),
    (3, 1, 5, 'kg', 1, 58.00, 35.96, 0.00, 58.00),
    (4, 1, 3, 'paquete', 1, 45.00, 27.90, 0.00, 45.00);

INSERT IGNORE INTO payments (id, order_id, payment_method, status, amount, transaction_reference, paid_at) VALUES
    (1, 1, 'card', 'paid', 230.85, 'PAY-AUTH-99238', NOW());

INSERT IGNORE INTO deliveries (id, order_id, courier_user_id, status, latitude, longitude, estimated_arrival) VALUES
    (1, 1, 3, 'in_transit', 19.2925, -99.6569, DATE_ADD(NOW(), INTERVAL 25 MINUTE));

-- 10. QUEJA DEMOSTRATIVA
INSERT IGNORE INTO complaints (id, ticket_number, user_id, order_id, complaint_type, description, status) VALUES
    (1, 'TKT-1001', 2, 1, 'Retraso en entrega', 'El pedido tardó 15 minutos más de lo estipulado en la app.', 'en_revision');

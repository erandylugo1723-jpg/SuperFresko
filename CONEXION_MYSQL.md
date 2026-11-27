# Conexión SúperFresko con MySQL (Arquitectura 3FN)

Este proyecto conecta la tienda **SúperFresko** a una base de datos relacional MySQL normalizada estrictamente en **Tercera Forma Normal (3FN)** a través de una API REST construida en Node.js y Express.

Los módulos del sistema (usuarios, direcciones, catálogo, inventario, pedidos, pagos, entregas, proveedores, quejas y Club) persisten en MySQL. Cada producto guarda su unidad de venta (pieza, kg, g, L o paquete), precio por esa unidad y existencias con hasta dos decimales para kg, g y L. El carrito, los favoritos y el horario de entrega también se guardan por cliente. El navegador mantiene caché de interfaz y sesión; no se almacenan números de tarjeta ni códigos CVV.

---

## Estructura de la Base de Datos (3FN)

El archivo `database/schema.sql` realiza el borrado completo de la base de datos anterior (`DROP DATABASE IF EXISTS superfresko_db;`) y la recrea con el siguiente modelo normalizado:

1. **`roles`**: Catálogo de roles de usuario (`cliente`, `admin`, `repartidor`).
2. **`users`**: Cuentas de usuario registradas con autenticación, teléfonos y rol asociado.
3. **`addresses`**: Direcciones de entrega normalizadas y vinculadas al usuario (evita dependencias transitivas en pedidos).
4. **`pickup_branches`**: Sucursales físicas oficiales para recolección en tienda.
5. **`categories`**: Categorías de productos (frutas, lácteos, panadería, carnes, abarrotes).
6. **`suppliers`**: Proveedores oficiales de la tienda.
7. **`products`**: Catálogo de productos con unidad de venta, precio por unidad, existencias, stock mínimo, categoría y proveedor.
8. **`stock_movements`**: Kardex y auditoría de entradas, salidas (ventas) y ajustes de stock.
9. **`club_memberships`**: Membresías del Club SúperFresko, puntos acumulados y ahorros por cliente.
10. **`coupons`**: Tabla heredada de compatibilidad; la tienda ya no ofrece ni genera cupones.
11. **`orders`**: Registro maestro de pedidos con referencias directas a `users`, `addresses` y `pickup_branches` (sin duplicidad de datos).
12. **`order_items`**: Detalle línea por línea de productos, cantidades y precios por pedido.
13. **`payments`**: Transacciones y métodos de pago (tarjeta, efectivo, PayPal).
14. **`deliveries`**: Estado logístico de envío, repartidor asignado y coordenadas GPS.
15. **`complaints`**: Sistema de quejas y tickets de atención al cliente vinculados al usuario y pedido.
16. **`favorites`**: Lista de productos favoritos por usuario (PK compuesta).
17. **`carts` y `cart_items`**: Carrito de compras persistente por cliente.
18. **`delivery_window`**: Horario elegido para la entrega, guardado en cada pedido.
19. **Vistas SQL**:
    - `v_orders_full`: Vista consolidada de pedidos para el panel de administración.
    - `v_complaints_full`: Vista detallada de quejas y respuestas.

---

## Instrucciones para Inicializar la Base de Datos en MySQL

### Opción A: Desde MySQL Workbench

1. Abre **MySQL Workbench** y conéctate a tu servidor local.
2. Abre y ejecuta el archivo:
   ```
   login_web_frontend (5)/login_web_frontend/database/schema.sql
   ```
   *(Esto eliminará la versión anterior y creará todas las tablas en 3FN).*
3. Abre y ejecuta el archivo:
   ```
   login_web_frontend (5)/login_web_frontend/database/seed_catalog.sql
   ```
   *(Esto cargará los roles, usuarios de prueba, catálogo completo, proveedores, membresía Club y un pedido demostrativo, sin cupones.)*

Para una base ya creada, ejecuta `database/migration_delivery_window.sql` y `database/migration_product_units.sql` antes de iniciar el servidor. Si al comprar aparece `Unknown column 'delivery_window' in 'field list'`, ejecuta `migration_delivery_window.sql` en MySQL Workbench conectado a `superfresko_db`; el script agrega esa columna a `orders` y actualiza la vista de pedidos, y puede volver a ejecutarse sin duplicar la columna. `migration_product_units.sql` agrega las unidades de venta y habilita cantidades fraccionarias para kg, g y L, tanto en el inventario como en el carrito y los pedidos. Si inicializaste la base desde cero con `schema.sql` y `seed_catalog.sql`, no ejecutes estas migraciones: el esquema y los datos de ejemplo ya incluyen esos cambios.

### Opción B: Desde la Terminal (PowerShell o CMD)

Ejecuta con la ruta de tu binario de MySQL:
```powershell
& "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe" -u root -p -e "source login_web_frontend (5)/login_web_frontend/database/schema.sql;"
& "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe" -u root -p -e "source login_web_frontend (5)/login_web_frontend/database/seed_catalog.sql;"
```

---

## Configuración y Arranque del Servidor

1. Verifica el archivo `.env` en `login_web_frontend (5)/login_web_frontend/.env`:
   ```env
   PORT=5001
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_NAME=superfresko_db
   DB_USER=root
   DB_PASSWORD=tu_contraseña_aqui
   SESSION_SECRET=pega_aqui_un_valor_aleatorio_de_64_caracteres_o_mas
   ```
   Genera `SESSION_SECRET` con `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` y conserva el mismo valor entre reinicios. El servidor no iniciará si falta esta clave o tiene menos de 64 caracteres. Se usa para firmar las sesiones de 12 horas que autorizan el acceso a carritos, favoritos, perfiles, pedidos y membresías.

2. Abre una terminal en la carpeta del proyecto e inicia el servidor:
   ```powershell
   cd "login_web_frontend (5)/login_web_frontend"
   npm install
   npm start
   ```

3. Abre el navegador en:
   - Portal Principal / Tienda: `http://localhost:5001/PRINCIPAL.html`
   - Registro / Login: `http://localhost:5001/index.html`
   - Panel de Administrador: `http://localhost:5001/ADMIN_DASHBOARD.html`
   - Gestión de Pedidos: `http://localhost:5001/ADMIN_PEDIDOS.html`
   - Inventario: `http://localhost:5001/ADMIN_INVENTARIO.html`
   - Proveedores: `http://localhost:5001/ADMIN_PROVEEDORES.html`
   - Quejas y Reclamaciones: `http://localhost:5001/ADMIN_QUEJAS.html`
   - Reporte de Ventas: `http://localhost:5001/ADMIN_VENTAS_REPORTES.html`

---

## Credenciales Demostrativas Iniciales

- **Administrador**:
  - Correo: `admin@superfresko.com`
  - Contraseña: `Admin123*`
- **Cliente Demostrativo**:
  - Correo: `cliente@superfresko.com`
  - Contraseña: `12345678`
- **Repartidor Demostrativo**:
  - Correo: `repartidor@superfresko.com`
  - Contraseña: `12345678`

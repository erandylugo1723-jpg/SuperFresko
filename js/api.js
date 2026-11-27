// =============================================================================
// CLIENTE API REST SÚPERFRESKO - OPTIMIZADO (ALTA VELOCIDAD Y CACHÉ SWR)
// =============================================================================
window.SF_API = {
    _cache: new Map(),
    _cacheTimers: new Map(),
    conectado: false,
    redirectOnUnauthorized: true,

    getBaseUrl() {
        if (window.SF_API_BASE) return window.SF_API_BASE;
        if (window.location.protocol === "file:" || !window.location.hostname) {
            return "http://localhost:5001/api";
        }
        // Si se ejecuta desde Live Server (puerto 5500 u otro), conectar al backend en 5001
        if (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1") {
            if (window.location.port !== "5001") {
                return "http://localhost:5001/api";
            }
        }
        return "/api";
    },

    async request(path, options = {}) {
        const url = path.startsWith("http") ? path : `${this.getBaseUrl()}${path}`;
        const method = (options.method || "GET").toUpperCase();
        const redirectOnUnauthorized = options.redirectOnUnauthorized !== false &&
            this.redirectOnUnauthorized !== false;
        let sessionToken = "";
        try {
            const usuarioActivo = JSON.parse(
                localStorage.getItem("usuario_activo") ||
                sessionStorage.getItem("usuario_activo") ||
                "null"
            );
            sessionToken = usuarioActivo && usuarioActivo.token ? usuarioActivo.token : "";
        } catch (error) {
            console.error("No se pudo leer el token de sesión.", error);
        }

        // Caché en memoria para peticiones GET (retorno en 0ms)
        const isGet = method === "GET";
        const cacheKey = `${url}_${JSON.stringify(options.params || "")}_${sessionToken || "anonymous"}`;
        if (isGet && !options.noCache) {
            const cached = this._cache.get(cacheKey);
            if (cached && (Date.now() - cached.time < (options.cacheTtl || 20000))) {
                return cached.data;
            }
        }

        const controller = new AbortController();
        const timeoutMs = options.timeout || 3500;
        const timer = setTimeout(() => controller.abort(), timeoutMs);

        try {
            const response = await fetch(url, {
                ...options,
                signal: controller.signal,
                headers: {
                    "Content-Type": "application/json",
                    ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}),
                    ...(options.headers || {})
                }
            });
            clearTimeout(timer);

            const contentType = response.headers.get("content-type") || "";
            const data = response.status === 204
                ? null
                : contentType.includes("application/json")
                    ? await response.json()
                    : { error: await response.text() };

            if (!response.ok) {
                if (response.status === 401 && !path.includes("/auth/") && redirectOnUnauthorized) {
                    localStorage.removeItem("usuario_activo");
                    sessionStorage.removeItem("usuario_activo");
                    window.location.replace("index.html?logout=1");
                }
                const error = new Error(data?.error || `Error HTTP ${response.status}`);
                error.status = response.status;
                throw error;
            }

            if (isGet && data) {
                this._cache.set(cacheKey, { data, time: Date.now() });
            } else if (!isGet) {
                // Invalidar caché tras modificaciones
                this._cache.clear();
            }

            this.conectado = true;
            return data;
        } catch (error) {
            clearTimeout(timer);
            if (error.name === "AbortError") {
                console.warn(`[SF_API] Timeout en ${path} (${timeoutMs}ms)`);
            } else if (error?.name === "TypeError" && /network|fetch/i.test(error.message || "")) {
                throw new Error(
                    `No se pudo conectar con la API en ${this.getBaseUrl()}. ` +
                    `Inicia el backend desde la carpeta del proyecto con "npm start" ` +
                    `y verifica que MySQL esté disponible.`
                );
            }
            throw error;
        }
    },

    // -------------------------------------------------------------------------
    // ESTADO DE LA CONEXIÓN
    // -------------------------------------------------------------------------
    async verificarConexion() {
        try {
            const data = await this.request("/status", { timeout: 2000 });
            this.conectado = Boolean(data.mysql_conectado);
            return data;
        } catch (error) {
            this.conectado = false;
            return {
                online: false,
                mysql_conectado: false,
                error: error.message
            };
        }
    },

    // -------------------------------------------------------------------------
    // AUTENTICACIÓN Y USUARIOS
    // -------------------------------------------------------------------------
    async registrarUsuario(datosUsuario) {
        return await this.request("/auth/register", {
            method: "POST",
            body: JSON.stringify(datosUsuario)
        });
    },

    async loginUsuario(email, password) {
        return await this.request("/auth/login", {
            method: "POST",
            body: JSON.stringify({ email, password })
        });
    },

    async verificarCorreoRecuperacion(email) {
        return await this.request("/auth/recovery/verify-email", {
            method: "POST",
            body: JSON.stringify({ email })
        });
    },

    async verificarCodigoRecuperacion(email, code) {
        return await this.request("/auth/recovery/verify-code", {
            method: "POST",
            body: JSON.stringify({ email, code })
        });
    },

    async actualizarPasswordRecuperacion(email, password, resetToken) {
        return await this.request("/auth/recovery/reset-password", {
            method: "POST",
            body: JSON.stringify({ email, password, resetToken })
        });
    },

    async obtenerPerfilUsuario(emailOId) {
        const param = typeof emailOId === "number" ? `id=${emailOId}` : `email=${encodeURIComponent(emailOId)}`;
        return await this.request(`/users/profile?${param}`, { cacheTtl: 10000 });
    },

    async guardarDireccionUsuario(datosDireccion) {
        return await this.request("/users/address", {
            method: "POST",
            body: JSON.stringify(datosDireccion)
        });
    },

    async actualizarPerfilUsuario(datosPerfil) {
        return await this.request("/users/profile", {
            method: "PUT",
            body: JSON.stringify(datosPerfil)
        });
    },

    async obtenerCarritoCliente(emailOId) {
        return await this.request(`/users/${encodeURIComponent(emailOId)}/cart`, { noCache: true });
    },

    async guardarCarritoCliente(emailOId, items) {
        return await this.request(`/users/${encodeURIComponent(emailOId)}/cart`, {
            method: "PUT",
            body: JSON.stringify({ items })
        });
    },

    async obtenerFavoritosCliente(emailOId) {
        return await this.request(`/users/${encodeURIComponent(emailOId)}/favorites`, { noCache: true });
    },

    async guardarFavoritosCliente(emailOId, productCodes) {
        return await this.request(`/users/${encodeURIComponent(emailOId)}/favorites`, {
            method: "PUT",
            body: JSON.stringify({ productCodes })
        });
    },

    // -------------------------------------------------------------------------
    // PRODUCTOS E INVENTARIO
    // -------------------------------------------------------------------------
    async obtenerProductosMySQL(options = {}) {
        const data = await this.request("/products", { noCache: true, ...options });
        return data.products;
    },

    async crearProductoMySQL(producto) {
        const data = await this.request("/products", {
            method: "POST",
            body: JSON.stringify(this.toApiProduct(producto))
        });
        return data.product;
    },

    async actualizarProductoMySQL(productCode, producto) {
        const data = await this.request(`/products/${encodeURIComponent(productCode)}`, {
            method: "PUT",
            body: JSON.stringify(this.toApiProduct(producto))
        });
        return data.product;
    },

    async ajustarInventarioMySQL(productCode, delta, notes) {
        const data = await this.request(`/products/${encodeURIComponent(productCode)}/stock`, {
            method: "PATCH",
            body: JSON.stringify({ delta, notes })
        });
        return data.product;
    },

    async registrarVentaInventario(itemsCarrito, ordenId) {
        const actualizados = [];
        for (const item of itemsCarrito) {
            const code = item.productCode || item.code || item.id;
            const delta = -Math.abs(Number(item.cant || item.cantidad || item.qty || 1));
            try {
                const prod = await this.ajustarInventarioMySQL(code, delta, `Venta en orden ${ordenId}`);
                if (prod) actualizados.push(prod);
            } catch (err) {
                console.warn(`Stock no ajustado para ${code}:`, err.message);
            }
        }
        return actualizados;
    },

    async eliminarProductoMySQL(productCode) {
        return await this.request(`/products/${encodeURIComponent(productCode)}`, {
            method: "DELETE"
        });
    },

    async vaciarProductosMySQL() {
        return await this.request("/products", {
            method: "DELETE"
        });
    },

    // -------------------------------------------------------------------------
    // PROVEEDORES
    // -------------------------------------------------------------------------
    async obtenerProveedoresMySQL() {
        const data = await this.request("/suppliers", { cacheTtl: 30000 });
        return data.suppliers;
    },

    async eliminarProveedorMySQL(id) {
        await this.request(`/suppliers/${encodeURIComponent(id)}`, {
            method: "DELETE"
        });
    },

    async crearProveedorMySQL(proveedor) {
        const data = await this.request("/suppliers", {
            method: "POST",
            body: JSON.stringify(proveedor)
        });
        return data.supplier;
    },

    async actualizarProveedorMySQL(id, proveedor) {
        return await this.request(`/suppliers/${encodeURIComponent(id)}`, {
            method: "PUT",
            body: JSON.stringify(proveedor)
        });
    },

    async obtenerSolicitudesProveedorMySQL() {
        const data = await this.request("/supplier-orders", { noCache: true });
        return data.orders;
    },

    async crearSolicitudProveedorMySQL(solicitud) {
        const data = await this.request("/supplier-orders", {
            method: "POST",
            body: JSON.stringify(solicitud)
        });
        return data.order;
    },

    async actualizarEstadoSolicitudProveedorMySQL(orderNumber, status) {
        return await this.request(`/supplier-orders/${encodeURIComponent(orderNumber)}/status`, {
            method: "PATCH",
            body: JSON.stringify({ status })
        });
    },


    // -------------------------------------------------------------------------
    // PEDIDOS (ORDERS) - Base de datos 3FN
    // -------------------------------------------------------------------------
    async crearPedidoMySQL(datosPedido) {
        const data = await this.request("/orders", {
            method: "POST",
            body: JSON.stringify(datosPedido)
        });
        return data.order;
    },

    async obtenerPedidosAdmin() {
        const data = await this.request("/orders", { cacheTtl: 5000 });
        return data.orders;
    },

    async obtenerPedidosCliente(emailOId) {
        const data = await this.request(`/orders/user/${encodeURIComponent(emailOId)}`, { cacheTtl: 5000 });
        return data.orders;
    },

    async actualizarEstadoPedidoMySQL(orderNumber, nuevoEstado) {
        return await this.request(`/orders/${encodeURIComponent(orderNumber)}/status`, {
            method: "PATCH",
            body: JSON.stringify({ estado: nuevoEstado })
        });
    },

    // -------------------------------------------------------------------------
    // QUEJAS Y RECLAMACIONES
    // -------------------------------------------------------------------------
    async crearQuejaMySQL(datosQueja) {
        const data = await this.request("/complaints", {
            method: "POST",
            body: JSON.stringify(datosQueja)
        });
        return data.queja;
    },

    async obtenerQuejasAdmin() {
        const data = await this.request("/complaints", { cacheTtl: 5000 });
        return data.quejas;
    },

    async responderQuejaMySQL(ticketNumber, estado, respuesta) {
        return await this.request(`/complaints/${encodeURIComponent(ticketNumber)}/response`, {
            method: "PATCH",
            body: JSON.stringify({ estado, respuesta })
        });
    },

    async eliminarQuejaMySQL(id) {
        return await this.request(`/complaints/${encodeURIComponent(id)}`, {
            method: "DELETE"
        });
    },


    // -------------------------------------------------------------------------
    // REPORTES Y VENTAS
    // -------------------------------------------------------------------------
    async obtenerReporteVentas() {
        return await this.request("/reports/sales", { cacheTtl: 10000 });
    },

    async obtenerDashboardKPIs() {
        return await this.request("/reports/dashboard", { cacheTtl: 10000 });
    },

    // -------------------------------------------------------------------------
    // CLUB SÚPERFRESKO
    // -------------------------------------------------------------------------
    async obtenerMembresiaClub(emailOId) {
        return await this.request(`/club/${encodeURIComponent(emailOId)}`, { cacheTtl: 10000 });
    },

    async activarMembresiaClub(email) {
        return await this.request("/club/activate", {
            method: "POST",
            body: JSON.stringify({ email })
        });
    },

    toApiProduct(producto) {
        return {
            name: producto.nombre,
            shortName: producto.nombreCorto || producto.nombre,
            sku: producto.sku,
            categoryCode: producto.categoria || producto.cat,
            unitOfMeasure: producto.unidad || "pieza",
            sellingPrice: producto.precio,
            previousPrice: producto.precioAnt ?? null,
            costPrice: producto.costo,
            stock: producto.stock,
            minimumStock: producto.stockMin,
            supplierId: producto.proveedorId || null,
            rating: producto.rating ?? 4.8,
            reviewCount: producto.opiniones ?? 0,
            guaranteeText: producto.garantia || "",
            imagen: producto.imagen || producto.imagePath || ""
        };
    }
};

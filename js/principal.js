// ==========================================================
// SISTEMA PRINCIPAL DE SÚPERFRESKO MÓVIL (MOTOR DE E-COMMERCE DE GRAN CADENA)
// ==========================================================

// 1. CATÁLOGO MAESTRO DE PRODUCTOS DE LA CADENA
const SF_CATALOGO = [];

// ==========================================================
// 2. DATOS DEL CLIENTE (COPIA LOCAL SINCRONIZADA CON MYSQL)
// ==========================================================
window.SF_Store = {
    _customerDataReady: false,
    _customerSaveQueues: new Map(),
    _databaseErrorShown: false,

    // Claves compartidas
    KEYS: {
        CART_ITEMS: "sf_cart_items",
        CART_INITIALIZED: "sf_cart_initialized",
        CART_COUNT: "sf_cart_count",
        CART_TOTAL: "sf_cart_total",
        FAVORITOS: "sf_favoritos_items",
        DATOS_ENTREGA: "datos_entrega",
        MODO_ENTREGA: "sf_modo_entrega",
        USUARIO_ACTIVO: "usuario_activo",
        PUNTOS_CLUB: "sf_puntos_usuario",
        PUNTOS_CLUB_POR_USUARIO: "sf_puntos_club_por_usuario",
        MEMBRESIAS: "sf_membresias",
        AHORRO_CLUB: "sf_ahorro_club",
        PEDIDOS_CLIENTE: "sf_pedidos_cliente",
        PEDIDOS_ADMIN: "sf_pedidos_admin",
        PRODUCTOS: "sf_productos_catalogo"
    },

    obtenerIdentificadorUsuario() {
        const usuario = this.obtenerUsuarioAutenticado();
        if (!usuario) return null;
        return String(usuario.id || usuario.email || "").trim().toLowerCase();
    },

    clavePorUsuario(claveBase) {
        const identificador = this.obtenerIdentificadorUsuario();
        return identificador ? `${claveBase}:usuario:${encodeURIComponent(identificador)}` : `${claveBase}:sin-sesion`;
    },

    ENVIO_GRATIS_MINIMO: 499.00,
    ENVIO_GRATIS_MINIMO_CLUB: 299.00,

    unidadFraccionable(unidad) {
        const normalizada = String(unidad || "").trim().toLowerCase();
        return ["kg", "g", "l", "litro", "litros"].includes(normalizada);
    },

    pasoCantidad(unidad) {
        return this.unidadFraccionable(unidad) ? 0.01 : 1;
    },

    formatearCantidad(cantidad) {
        return Number(cantidad).toLocaleString("es-MX", { maximumFractionDigits: 2 });
    },

    formatearPrecioUnidad(producto) {
        return `$${Number(producto.precio).toFixed(2)} / ${producto.unidad || "pieza"}`;
    },

    cantidadValida(producto, cantidad) {
        const valor = Number(cantidad);
        const fraccion = Math.abs(valor * 100 - Math.round(valor * 100));
        return Number.isFinite(valor) &&
            valor > 0 &&
            fraccion < 0.000001 &&
            (this.unidadFraccionable(producto.unidad) || Number.isInteger(valor));
    },

    obtenerMinimoEnvioGratis() {
        return this.tieneMembresia() ? this.ENVIO_GRATIS_MINIMO_CLUB : this.ENVIO_GRATIS_MINIMO;
    },

    obtenerUsuarioAutenticado() {
        const data = localStorage.getItem(this.KEYS.USUARIO_ACTIVO) ||
            sessionStorage.getItem(this.KEYS.USUARIO_ACTIVO);
        if (!data) return null;
        try {
            const usuario = JSON.parse(data);
            return usuario && usuario.email && String(usuario.rol || "cliente").toLowerCase() !== "admin"
                ? usuario
                : null;
        } catch (error) {
            console.error("No se pudo leer el usuario activo del Club.", error);
            return null;
        }
    },

    obtenerRegistrosMembresia() {
        try {
            const registros = JSON.parse(localStorage.getItem(this.KEYS.MEMBRESIAS) || "{}");
            return registros && typeof registros === "object" && !Array.isArray(registros) ? registros : {};
        } catch (error) {
            console.error("No se pudieron leer las membresías del Club.", error);
            return {};
        }
    },

    obtenerMembresiaActiva() {
        const usuario = this.obtenerUsuarioAutenticado();
        if (!usuario) return null;
        const registro = this.obtenerRegistrosMembresia()[usuario.email.trim().toLowerCase()];
        if (!registro || registro.estado !== "activa") return null;
        const vencimiento = Date.parse(registro.vence);
        return Number.isFinite(vencimiento) && vencimiento > Date.now() ? registro : null;
    },

    tieneMembresia() {
        return Boolean(this.obtenerMembresiaActiva());
    },

    async activarPruebaClub() {
        const usuario = this.obtenerUsuarioAutenticado();
        if (!usuario) return { ok: false, motivo: "iniciar_sesion" };

        const respuesta = await window.SF_API.activarMembresiaClub(usuario.email);
        const membresia = respuesta.membresia;
        if (!membresia) throw new Error("La API no devolvió la membresía guardada.");
        const correo = usuario.email.trim().toLowerCase();
        const registros = this.obtenerRegistrosMembresia();
        registros[correo] = {
            id: membresia.codigo,
            estado: membresia.activo ? "activa" : "vencida",
            plan: membresia.plan === "trial" ? "prueba" : membresia.plan,
            inicio: membresia.inicio,
            vence: membresia.vence,
            pruebaUtilizada: Boolean(membresia.pruebaUtilizada)
        };
        localStorage.setItem(this.KEYS.MEMBRESIAS, JSON.stringify(registros));
        let puntos = {};
        try {
            const guardados = JSON.parse(localStorage.getItem(this.KEYS.PUNTOS_CLUB_POR_USUARIO) || "{}");
            if (guardados && typeof guardados === "object" && !Array.isArray(guardados)) puntos = guardados;
        } catch (error) {
            console.error("No se pudieron leer los puntos locales del Club.", error);
        }
        puntos[correo] = Number(membresia.puntos) || 0;
        localStorage.setItem(this.KEYS.PUNTOS_CLUB_POR_USUARIO, JSON.stringify(puntos));
        window.dispatchEvent(new CustomEvent("sf:membresia-cambio"));
        return { ok: true, membresia: registros[correo] };
    },

    async sincronizarMembresiaClub() {
        const usuario = this.obtenerUsuarioAutenticado();
        if (!usuario || !window.SF_API) return false;
        const correo = usuario.email.trim().toLowerCase();
        const data = await window.SF_API.obtenerMembresiaClub(correo);
        const registros = this.obtenerRegistrosMembresia();
        if (data.codigo) {
            registros[correo] = {
                id: data.codigo,
                estado: data.activo ? "activa" : "vencida",
                plan: data.plan === "trial" ? "prueba" : data.plan,
                inicio: data.inicio,
                vence: data.vence,
                pruebaUtilizada: Boolean(data.pruebaUtilizada)
            };
        } else {
            delete registros[correo];
        }
        localStorage.setItem(this.KEYS.MEMBRESIAS, JSON.stringify(registros));
        let puntos = {};
        try {
            const guardados = JSON.parse(localStorage.getItem(this.KEYS.PUNTOS_CLUB_POR_USUARIO) || "{}");
            if (guardados && typeof guardados === "object" && !Array.isArray(guardados)) puntos = guardados;
        } catch (error) {
            console.error("No se pudieron leer los puntos locales del Club.", error);
        }
        puntos[correo] = Number(data.puntos) || 0;
        localStorage.setItem(this.KEYS.PUNTOS_CLUB_POR_USUARIO, JSON.stringify(puntos));
        localStorage.setItem(this.KEYS.PUNTOS_CLUB, String(Number(data.puntos) || 0));
        const now = new Date();
        const periodo = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
        let ahorros = {};
        try {
            const guardados = JSON.parse(localStorage.getItem(this.KEYS.AHORRO_CLUB) || "{}");
            if (guardados && typeof guardados === "object" && !Array.isArray(guardados)) ahorros = guardados;
        } catch (error) {
            console.error("No se pudieron leer los ahorros locales del Club.", error);
        }
        ahorros[`${correo}:${periodo}`] = Number(data.ahorroMes) || 0;
        localStorage.setItem(this.KEYS.AHORRO_CLUB, JSON.stringify(ahorros));
        window.dispatchEvent(new CustomEvent("sf:membresia-cambio"));
        return true;
    },

    calcularDescuentoMartesClub(items, fecha = new Date()) {
        if (!this.tieneMembresia() || fecha.getDay() !== 2) return 0;
        return (Array.isArray(items) ? items : []).reduce((total, item) => {
            if ((item.cat || item.categoria) !== "frutas") return total;
            return total + (Number(item.precio) || 0) * (Number(item.cant || item.cantidad || item.qty) || 1) * 0.15;
        }, 0);
    },

    obtenerAhorroClubMes() {
        const usuario = this.obtenerUsuarioAutenticado();
        if (!usuario || !this.tieneMembresia()) return 0;
        const ahora = new Date();
        const periodo = `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, "0")}`;
        try {
            const registros = JSON.parse(localStorage.getItem(this.KEYS.AHORRO_CLUB) || "{}");
            return Number(registros[`${usuario.email.trim().toLowerCase()}:${periodo}`]) || 0;
        } catch (error) {
            console.error("No se pudo leer el ahorro mensual del Club.", error);
            return 0;
        }
    },

    registrarAhorroClub(monto) {
        const usuario = this.obtenerUsuarioAutenticado();
        if (!usuario || !this.tieneMembresia() || !(Number(monto) > 0)) return;
        const ahora = new Date();
        const periodo = `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, "0")}`;
        const clave = `${usuario.email.trim().toLowerCase()}:${periodo}`;
        let registros = {};
        try {
            const data = JSON.parse(localStorage.getItem(this.KEYS.AHORRO_CLUB) || "{}");
            if (data && typeof data === "object" && !Array.isArray(data)) registros = data;
        } catch (error) {
            console.error("No se pudo actualizar el ahorro mensual del Club.", error);
        }
        registros[clave] = Math.round(((Number(registros[clave]) || 0) + Number(monto)) * 100) / 100;
        localStorage.setItem(this.KEYS.AHORRO_CLUB, JSON.stringify(registros));
    },

    inicializarCatalogoCompartido() {
        const inventarioGuardado = localStorage.getItem(this.KEYS.PRODUCTOS);
        let guardados = [];
        if (localStorage.getItem("sf_catalogo_inicial_vaciado") !== "1") {
            guardados = [];
            try {
                localStorage.setItem(this.KEYS.PRODUCTOS, JSON.stringify([]));
                localStorage.setItem("sf_catalogo_inicial_vaciado", "1");
            } catch(e) {}
        } else if (inventarioGuardado) {
            try {
                const parsed = JSON.parse(inventarioGuardado);
                if (Array.isArray(parsed)) {
                    guardados = parsed;
                }
            } catch (error) {
                console.error("No se pudo leer el catálogo compartido.", error);
            }
        }

        const mapa = new Map();
        if (localStorage.getItem("sf_productos_catalogo_fuente") !== "mysql") {
            SF_CATALOGO.forEach(base => {
                mapa.set(String(base.id), { ...base });
            });
        }

        // 2. Fusionar modificaciones y productos nuevos agregados por el admin
        guardados.forEach(p => {
            const id = String(p.id || p.sku);
            const existente = mapa.get(id);
            mapa.set(id, existente ? { ...existente, ...p } : { ...p });
        });

        const catalogo = Array.from(mapa.values());

        try {
            localStorage.setItem(this.KEYS.PRODUCTOS, JSON.stringify(catalogo));
            localStorage.setItem("sf_productos_catalogo_version", "6");
        } catch(e) {}

        return catalogo;
    },

    obtenerCatalogo() {
        const inventario = this.inicializarCatalogoCompartido();
        const nombresCategoria = {
            frutas: "Frutas y Verduras",
            lacteos: "Lácteos y Huevos",
            panaderia: "Panadería",
            carnes: "Carnes y Pollo",
            abarrotes: "Abarrotes y Despensa"
        };
        return inventario.map(producto => {
            const base = SF_CATALOGO.find(item => item.id === producto.id || item.sku === producto.sku) || {};
            const categoria = producto.categoria || producto.cat || base.cat || "abarrotes";
            return {
                ...base,
                ...producto,
                id: String(producto.id || base.id || producto.sku),
                nombre: producto.nombre || base.nombre || "Producto",
                nombreCorto: producto.nombreCorto || producto.nombre || base.nombreCorto || "Producto",
                cat: categoria,
                categoria: categoria,
                categoriaTxt: producto.categoriaTxt || nombresCategoria[categoria] || base.categoriaTxt || "Abarrotes y Despensa",
                precio: Number.isFinite(Number(producto.precio)) ? Number(producto.precio) : Number(base.precio) || 0,
                unidad: producto.unidad || base.unidad || "pieza",
                precioAnt: producto.precioAnt !== undefined ? producto.precioAnt : (base.precioAnt || null),
                descuento: producto.descuento !== undefined ? producto.descuento : (base.descuento || null),
                stock: Number.isFinite(Number(producto.stock)) ? Number(producto.stock) : 0,
                rating: producto.rating || base.rating || "4.8",
                opiniones: Number(producto.opiniones || base.opiniones || 0),
                garantia: producto.garantia || base.garantia || "Producto disponible en tienda",
                imagen: producto.imagen || producto.imagePath || base.imagen || "",
                imagePath: producto.imagePath || producto.imagen || base.imagePath || "",
                svgPath: base.svgPath || `<circle cx="12" cy="12" r="8"></circle>`
            };
        });
    },

    async sincronizarCatalogoMySQL() {
        if (!window.SF_API) return false;
        try {
            const productos = await window.SF_API.obtenerProductosMySQL({ noCache: true });
            if (!Array.isArray(productos)) throw new Error("La API devolvió un catálogo inválido.");

            localStorage.setItem(this.KEYS.PRODUCTOS, JSON.stringify(productos));
            localStorage.setItem("sf_productos_catalogo_version", "6");
            localStorage.setItem("sf_productos_catalogo_fuente", "mysql");
            window.dispatchEvent(new CustomEvent("sf:catalogo-actualizado", { detail: productos }));
            return true;
        } catch (error) {
            console.warn("No se pudo sincronizar el catálogo de MySQL; se conserva el catálogo local.", error.message);
            return false;
        }
    },

    _persistirDatoCliente(tipo, payload) {
        const usuario = this.obtenerUsuarioAutenticado();
        if (!this._customerDataReady || !usuario || !window.SF_API) return;
        const anterior = this._customerSaveQueues.get(tipo) || Promise.resolve();
        const guardar = tipo === "cart"
            ? () => window.SF_API.guardarCarritoCliente(usuario.email, payload)
            : () => window.SF_API.guardarFavoritosCliente(usuario.email, payload);
        const tarea = anterior.catch(() => {}).then(guardar).catch(error => {
            console.error(`No se pudo guardar ${tipo === "cart" ? "el carrito" : "favoritos"} en MySQL:`, error);
            if (!this._databaseErrorShown) {
                this._databaseErrorShown = true;
                this.mostrarToast("No se pudo sincronizar con la base de datos. Revisa la conexión.");
            }
        });
        this._customerSaveQueues.set(tipo, tarea);
    },

    async sincronizarDatosCliente() {
        const usuario = this.obtenerUsuarioAutenticado();
        if (!usuario || !window.SF_API) return false;

        const cartKey = this.clavePorUsuario(this.KEYS.CART_ITEMS);
        const favoritesKey = this.clavePorUsuario(this.KEYS.FAVORITOS);
        const carritoAntesDeCargar = localStorage.getItem(cartKey) || "[]";
        const favoritosAntesDeCargar = localStorage.getItem(favoritesKey) || "[]";

        try {
            const [carritoDb, favoritosDb] = await Promise.all([
                window.SF_API.obtenerCarritoCliente(usuario.email),
                window.SF_API.obtenerFavoritosCliente(usuario.email)
            ]);
            const carritoCambioDuranteCarga = (localStorage.getItem(cartKey) || "[]") !== carritoAntesDeCargar;
            const favoritosCambioDuranteCarga = (localStorage.getItem(favoritesKey) || "[]") !== favoritosAntesDeCargar;
            const carritoLocal = this.obtenerCarrito().map(item => ({
                id: String(item.id),
                cant: Number(Number(item.cant || 1).toFixed(2))
            }));
            const favoritosLocal = this.obtenerFavoritos();

            if (carritoCambioDuranteCarga) {
                await window.SF_API.guardarCarritoCliente(usuario.email, carritoLocal);
            } else if (carritoDb.existe) {
                this.guardarCarrito(carritoDb.items || []);
            } else if (carritoLocal.length) {
                await window.SF_API.guardarCarritoCliente(usuario.email, carritoLocal);
            } else {
                this.guardarCarrito([]);
            }

            if (favoritosCambioDuranteCarga) {
                await window.SF_API.guardarFavoritosCliente(usuario.email, favoritosLocal);
            } else if (Array.isArray(favoritosDb.productCodes)) {
                localStorage.setItem(favoritesKey, JSON.stringify(favoritosDb.productCodes));
            } else if (favoritosLocal.length) {
                await window.SF_API.guardarFavoritosCliente(usuario.email, favoritosLocal);
            }

            this._customerDataReady = true;
            this._databaseErrorShown = false;
            this.actualizarUI();
            this.actualizarBotonesFavoritos();
            if (window.location.pathname.includes("CARRITO.html") && typeof window.renderizarVistaCarrito === "function") {
                window.renderizarVistaCarrito();
            }
            if (window.location.pathname.includes("FAVORITOS.html") && typeof window.renderizarVistaFavoritos === "function") {
                window.renderizarVistaFavoritos();
            }
            return true;
        } catch (error) {
            console.error("No se pudo sincronizar el carrito y favoritos con MySQL:", error);
            if (!this._databaseErrorShown) {
                this._databaseErrorShown = true;
                this.mostrarToast(`No se pudieron sincronizar carrito y favoritos con la base de datos. ${error.message || "Revisa tu sesión y la conexión con MySQL."}`);
            }
            return false;
        }
    },

    obtenerProducto(productoId) {
        const llave = String(productoId || "");
        return this.obtenerCatalogo().find(producto =>
            producto.id === llave || producto.nombre === llave || producto.nombreCorto === llave || producto.sku === llave
        ) || null;
    },

    crearTarjetaCatalogo(producto) {
        const card = document.createElement("article");
        card.className = "mobile-product-card";
        const favorite = document.createElement("button");
        favorite.type = "button";
        favorite.className = "fav-badge-btn";
        favorite.innerHTML = '<svg viewBox="0 0 24 24"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>';

        const imageBox = document.createElement("div");
        imageBox.className = "mobile-img-box";
        const image = document.createElement("img");
        image.className = "product-real-img";
        const fallback = document.createElement("div");
        fallback.className = "product-svg-fallback";
        fallback.innerHTML = `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"></circle><path d="M12 4v4m0 8v4m-8-8h4m8 0h4"></path></svg>`;
        fallback.style.display = "none";
        image.onerror = () => {
            image.style.display = "none";
            fallback.style.display = "flex";
        };
        imageBox.appendChild(image);
        imageBox.appendChild(fallback);

        const category = document.createElement("span");
        category.className = "mobile-product-category";
        const stockBadge = document.createElement("span");
        stockBadge.className = "mobile-stock-badge";
        stockBadge.textContent = "Agotado";
        stockBadge.hidden = true;
        const name = document.createElement("h3");
        name.className = "mobile-product-name";
        const ratingRow = document.createElement("div");
        ratingRow.className = "product-rating-row";
        const stars = document.createElement("span");
        stars.className = "product-stars";
        const rating = document.createElement("span");
        ratingRow.append(stars, rating);
        const guarantee = document.createElement("div");
        guarantee.className = "product-guarantee-tag";
        guarantee.innerHTML = '<svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"></polyline></svg>';
        const guaranteeText = document.createElement("span");
        guarantee.appendChild(guaranteeText);
        const priceRow = document.createElement("div");
        priceRow.className = "mobile-price-row";
        const currentPrice = document.createElement("span");
        currentPrice.className = "mobile-current-price";
        const oldPrice = document.createElement("span");
        oldPrice.className = "mobile-old-price";
        priceRow.append(currentPrice, oldPrice);

        const addButton = document.createElement("button");
        addButton.type = "button";
        addButton.className = "btn-mobile-add";
        addButton.innerHTML = '<svg viewBox="0 0 24 24"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg><span></span>';
        card.append(favorite, imageBox, category, stockBadge, name, ratingRow, guarantee, priceRow, addButton);
        return card;
    },

    sincronizarCatalogoPaginaPrincipal() {
        const grid = document.getElementById("productsGrid");
        if (!grid) return;

        const catalogo = this.obtenerCatalogo();
        const tarjetas = new Map(Array.from(grid.querySelectorAll(".mobile-product-card"), card => [card.dataset.id, card]));
        catalogo.forEach(producto => {
            let card = tarjetas.get(producto.id);
            if (!card) {
                card = this.crearTarjetaCatalogo(producto);
                grid.appendChild(card);
            }
            card.hidden = false;
            card.style.display = "flex";
            card.dataset.id = producto.id;
            card.dataset.cat = producto.cat;

            const name = card.querySelector(".mobile-product-name");
            const category = card.querySelector(".mobile-product-category");
            let stockBadge = card.querySelector(".mobile-stock-badge");
            if (!stockBadge && category) {
                stockBadge = document.createElement("span");
                stockBadge.className = "mobile-stock-badge";
                stockBadge.textContent = "Agotado";
                category.insertAdjacentElement("afterend", stockBadge);
            }
            if (stockBadge) stockBadge.hidden = Number(producto.stock) > 0;
            const rating = card.querySelector(".product-rating-row span:last-child");
            const guarantee = card.querySelector(".product-guarantee-tag");
            const image = card.querySelector(".product-real-img");
            const fallback = card.querySelector(".product-svg-fallback");
            const currentPrice = card.querySelector(".mobile-current-price");
            const oldPrice = card.querySelector(".mobile-old-price");
            if (name) name.textContent = producto.nombre;
            if (category) category.textContent = producto.categoriaTxt;
            if (rating) rating.textContent = `${producto.rating} (${producto.opiniones})`;
            if (guarantee) {
                const text = guarantee.querySelector("span");
                if (text) text.textContent = producto.garantia;
                else guarantee.lastChild.textContent = producto.garantia;
            }
            if (image) {
                const src = producto.imagen || producto.imagePath || `img/productos/${producto.id}.jpg`;
                image.src = src;
                image.alt = producto.nombre;
                image.style.display = "block";
                image.hidden = false;
                if (fallback) fallback.style.display = "none";
                image.onerror = () => {
                    image.style.display = "none";
                    if (fallback) fallback.style.display = "flex";
                };
            }
            if (currentPrice) currentPrice.textContent = this.formatearPrecioUnidad(producto);
            if (oldPrice) {
                oldPrice.textContent = producto.precioAnt
                    ? `$${Number(producto.precioAnt).toFixed(2)} / ${producto.unidad || "pieza"}`
                    : "";
                oldPrice.hidden = !producto.precioAnt;
            }

            let discount = card.querySelector(".mobile-discount-tag");
            if (producto.descuento) {
                if (!discount) {
                    discount = document.createElement("span");
                    discount.className = "mobile-discount-tag";
                    card.prepend(discount);
                }
                discount.textContent = producto.descuento;
                discount.hidden = false;
            } else if (discount) {
                discount.remove();
            }

            const favorite = card.querySelector(".fav-badge-btn");
            if (favorite) {
                favorite.dataset.id = producto.id;
                favorite.setAttribute("aria-label", `Guardar ${producto.nombreCorto} en favoritos`);
            }
            const addButton = card.querySelector(".btn-mobile-add");
            if (addButton) {
                addButton.dataset.id = producto.id;
                addButton.dataset.name = producto.nombreCorto;
                addButton.dataset.price = String(producto.precio);
                addButton.disabled = producto.stock <= 0;
                addButton.title = addButton.disabled ? "Producto agotado" : "Agregar a la canasta";
                const label = addButton.querySelector("span");
                if (label) label.textContent = addButton.disabled ? "Agotado" : "Agregar";
            }
        });

        tarjetas.forEach((card, id) => {
            if (!catalogo.some(producto => producto.id === id)) card.remove();
        });

        const emptyState = document.getElementById("principalEmptyState");
        if (emptyState) {
            emptyState.style.display = catalogo.length === 0 ? "block" : "none";
        }
    },

    // Obtener items del carrito
    obtenerCarrito() {
        if (!this.obtenerUsuarioAutenticado()) return [];
        const data = localStorage.getItem(this.clavePorUsuario(this.KEYS.CART_ITEMS));
        if (data !== null) {
            try {
                const parsed = JSON.parse(data);
                if (Array.isArray(parsed)) {
                    return parsed.map(item => {
                        const producto = this.obtenerProducto(item.id);
                        return producto
                            ? { ...item, id: producto.id, nombre: producto.nombre, nombreCorto: producto.nombreCorto, precio: producto.precio, unidad: producto.unidad, cat: producto.cat, imagen: producto.imagen || producto.imagePath || "", imagePath: producto.imagePath || producto.imagen || "", stockDisponible: producto.stock, disponible: producto.stock > 0 }
                            : { ...item, disponible: false, stockDisponible: 0 };
                    });
                }
            } catch (e) {
                console.warn("Error leyendo sf_cart_items", e);
            }
        }
        // Para usuario nuevo: la canasta siempre inicia vacia
        return [];
    },

    // Guardar carrito y recalcular
    guardarCarrito(items) {
        const usuario = this.obtenerUsuarioAutenticado();
        if (!usuario) {
            this.mostrarToast("Inicia sesion para usar tu canasta.");
            return { count: 0, total: 0 };
        }
        const cartKey = this.clavePorUsuario(this.KEYS.CART_ITEMS);
        const initializedKey = this.clavePorUsuario(this.KEYS.CART_INITIALIZED);
        const countKey = this.clavePorUsuario(this.KEYS.CART_COUNT);
        const totalKey = this.clavePorUsuario(this.KEYS.CART_TOTAL);
        localStorage.setItem(initializedKey, "1");
        const catalogo = this.obtenerCatalogo();
        const itemsActualizados = items.map(item => {
            const producto = catalogo.find(actual => actual.id === String(item.id) || actual.nombre === item.nombre);
            return producto
                ? { ...item, id: producto.id, nombre: producto.nombre, nombreCorto: producto.nombreCorto, precio: producto.precio, unidad: producto.unidad, cat: producto.cat, imagen: producto.imagen || producto.imagePath || "", imagePath: producto.imagePath || producto.imagen || "" }
                : item;
        });
        localStorage.setItem(cartKey, JSON.stringify(itemsActualizados));
        let count = 0;
        let total = 0;
        itemsActualizados.forEach(it => {
            const qty = Number(it.cant || 1);
            const pr = parseFloat(it.precio || 0);
            count += qty;
            total += (pr * qty);
        });
        localStorage.setItem(countKey, String(count));
        localStorage.setItem(totalKey, total.toFixed(2));

        this._persistirDatoCliente("cart", itemsActualizados.map(item => ({
            id: String(item.id),
            cant: Number(Number(item.cant || 1).toFixed(2))
        })));
        this.actualizarUI();
        return { count, total };
    },

    // Agregar producto al carrito
    agregarAlCarrito(productoOId, cant = 1) {
        let items = this.obtenerCarrito();
        const referencia = typeof productoOId === "string"
            ? productoOId
            : productoOId && (productoOId.id || productoOId.sku || productoOId.nombre);
        const prod = this.obtenerProducto(referencia);
        if (!prod) {
            this.mostrarToast("Este producto ya no está disponible en la tienda.");
            return false;
        }

        const stockDisponible = Number(prod.stock) || 0;
        if (stockDisponible <= 0) {
            this.mostrarToast("Este producto está agotado.");
            return false;
        }
        let cantidadSolicitada = Number(cant);
        if (this.unidadFraccionable(prod.unidad) && cantidadSolicitada === 1 && stockDisponible < 1) {
            cantidadSolicitada = stockDisponible;
        }
        cantidadSolicitada = Number(cantidadSolicitada.toFixed(2));
        if (!this.cantidadValida(prod, cantidadSolicitada)) {
            this.mostrarToast(`La cantidad debe ser un múltiplo de ${this.formatearCantidad(this.pasoCantidad(prod.unidad))} ${prod.unidad || "pieza"}.`);
            return false;
        }

        const idx = items.findIndex(i => i.id === prod.id || i.nombre === prod.nombre);
        const cantidadActual = idx === -1 ? 0 : (Number(items[idx].cant) || 0);
        if (cantidadActual + cantidadSolicitada > stockDisponible) {
            this.mostrarToast(`Solo hay ${this.formatearCantidad(stockDisponible)} ${prod.unidad || "pieza"} disponibles.`);
            return false;
        }

        if (idx !== -1) {
            items[idx].cant = cantidadActual + cantidadSolicitada;
        } else {
            items.push({
                id: prod.id,
                nombre: prod.nombre,
                nombreCorto: prod.nombreCorto,
                precio: prod.precio,
                unidad: prod.unidad,
                cant: cantidadSolicitada,
                cat: prod.cat,
                svgPath: prod.svgPath
            });
        }

        this.guardarCarrito(items);
        this.mostrarToast(`Agregaste: ${prod.nombreCorto || prod.nombre} (${this.formatearPrecioUnidad(prod)})`);
        this.animarBadge();
        return true;
    },

    cambiarCantidad(productoId, delta) {
        let items = this.obtenerCarrito();
        const idx = items.findIndex(i => i.id === productoId || i.nombre === productoId);
        if (idx === -1) return;

        const producto = this.obtenerProducto(items[idx].id);
        if (!producto) {
            this.mostrarToast("Este producto ya no está disponible.");
            return;
        }

        const cantidadNueva = Number((Number(items[idx].cant || 0) + Number(delta)).toFixed(2));
        const stockDisponible = Number(producto.stock) || 0;
        if (cantidadNueva > stockDisponible) {
            this.mostrarToast(`Solo hay ${this.formatearCantidad(stockDisponible)} ${producto.unidad || "pieza"} disponibles.`);
            return;
        }
        if (cantidadNueva <= 0) {
            items.splice(idx, 1);
            this.mostrarToast("Producto eliminado del carrito");
        } else if (!this.cantidadValida(producto, cantidadNueva)) {
            return;
        } else {
            items[idx].cant = cantidadNueva;
        }
        this.guardarCarrito(items);

        // Si estamos en la página del carrito, re-renderizar
        if (window.location.pathname.includes("CARRITO.html") && typeof window.renderizarVistaCarrito === "function") {
            window.renderizarVistaCarrito();
        }
    },

    establecerCantidad(productoId, valor) {
        const items = this.obtenerCarrito();
        const idx = items.findIndex(item => item.id === productoId);
        if (idx === -1) return;
        const producto = this.obtenerProducto(productoId);
        const cantidad = Number(valor);
        if (!producto || !this.cantidadValida(producto, cantidad) || cantidad > Number(producto.stock)) {
            this.mostrarToast(producto
                ? `Ingresa una cantidad válida, hasta ${this.formatearCantidad(producto.stock)} ${producto.unidad || "pieza"}.`
                : "Este producto ya no está disponible.");
            if (window.location.pathname.includes("CARRITO.html") && typeof window.renderizarVistaCarrito === "function") {
                window.renderizarVistaCarrito();
            }
            return;
        }
        items[idx].cant = Number(cantidad.toFixed(2));
        this.guardarCarrito(items);
        if (window.location.pathname.includes("CARRITO.html") && typeof window.renderizarVistaCarrito === "function") {
            window.renderizarVistaCarrito();
        }
    },

    // Eliminar producto
    eliminarProducto(productoId) {
        let items = this.obtenerCarrito();
        items = items.filter(i => i.id !== productoId && i.nombre !== productoId);
        this.guardarCarrito(items);
        this.mostrarToast("Producto retirado de la canasta");

        if (window.location.pathname.includes("CARRITO.html") && typeof window.renderizarVistaCarrito === "function") {
            window.renderizarVistaCarrito();
        }
    },

    // Vaciar carrito
    vaciarCarrito() {
        this.guardarCarrito([]);
        if (window.location.pathname.includes("CARRITO.html") && typeof window.renderizarVistaCarrito === "function") {
            window.renderizarVistaCarrito();
        }
    },

    // Sistema de Favoritos
    obtenerFavoritos() {
        if (!this.obtenerUsuarioAutenticado()) return [];
        const key = this.clavePorUsuario(this.KEYS.FAVORITOS);
        const versionKey = "sf_favoritos_version";
        const data = localStorage.getItem(key);
        let favs = [];

        if (data) {
            try {
                const parsed = JSON.parse(data);
                if (Array.isArray(parsed)) {
                    favs = parsed.map(String).filter(Boolean);
                }
            } catch (error) {
                console.warn("No se pudo leer la lista de favoritos; se iniciará vacía.", error);
            }
        }

        if (localStorage.getItem(versionKey) !== "2") {
            const favoritosDemo = new Set(["prod-1", "prod-2", "prod-3", "prod-4"]);
            favs = favs.filter(id => !favoritosDemo.has(id));
            localStorage.setItem(versionKey, "2");
        }

        const favoritosNormalizados = JSON.stringify(favs);
        if (data !== favoritosNormalizados) {
            localStorage.setItem(key, favoritosNormalizados);
        }
        return favs;
    },

    toggleFavorito(prodId) {
        if (!this.obtenerUsuarioAutenticado()) {
            this.mostrarToast("Inicia sesion para guardar favoritos.");
            return false;
        }
        prodId = String(prodId);
        let favs = this.obtenerFavoritos();
        const existe = favs.includes(prodId);
        if (existe) {
            favs = favs.filter(id => id !== prodId);
            this.mostrarToast("Eliminado de Favoritos");
        } else {
            favs.push(prodId);
            this.mostrarToast("¡Guardado en tus Favoritos!");
        }
        localStorage.setItem(this.clavePorUsuario(this.KEYS.FAVORITOS), JSON.stringify(favs));
        this._persistirDatoCliente("favorites", favs);
        this.actualizarBotonesFavoritos();

        if (window.location.pathname.includes("FAVORITOS.html") && typeof window.renderizarVistaFavoritos === "function") {
            window.renderizarVistaFavoritos();
        }
        return !existe;
    },

    actualizarBotonesFavoritos() {
        const favs = this.obtenerFavoritos();
        document.querySelectorAll(".fav-badge-btn").forEach(btn => {
            const card = btn.closest(".mobile-product-card");
            const prodId = btn.dataset.id || (card ? card.dataset.id : null);
            if (prodId) {
                if (favs.includes(prodId)) {
                    btn.classList.add("active");
                } else {
                    btn.classList.remove("active");
                }
            }
        });
    },

    // Actualizar elementos visuales en todas las páginas
    actualizarUI() {
        const count = Number(localStorage.getItem(this.clavePorUsuario(this.KEYS.CART_COUNT)) || "0");
        const total = parseFloat(localStorage.getItem(this.clavePorUsuario(this.KEYS.CART_TOTAL)) || "0.00");

        // 1. Badge y total en barra inferior
        const badge = document.getElementById("bottomCartBadge");
        const text = document.getElementById("bottomCartText");
        if (badge) badge.textContent = this.formatearCantidad(count);
        if (text) text.textContent = `$${total.toFixed(2)}`;
        const puntos = document.getElementById("sheetPuntos");
        if (puntos) puntos.textContent = this.tieneMembresia() ? `${this.obtenerPuntosClub()} pts` : "Solo socios";

        // 2. Barra de Progreso de Envío Gratis (Free Shipping Meter)
        this.actualizarBarraEnvioGratis(total);
    },

    actualizarBarraEnvioGratis(total) {
        const meterContainer = document.getElementById("freeShippingMeter");
        if (!meterContainer) return;

        const esSocio = this.tieneMembresia();
        const esRecogerEnSucursal = localStorage.getItem(this.KEYS.MODO_ENTREGA) === "sucursal";
        const minimoEnvio = this.obtenerMinimoEnvioGratis();
        const falta = minimoEnvio - total;
        const porcentaje = esRecogerEnSucursal ? 100 : Math.min(100, Math.max(0, (total / minimoEnvio) * 100));

        const barFill = meterContainer.querySelector(".meter-bar-fill");
        const statusText = meterContainer.querySelector(".meter-status-text");
        const subText = meterContainer.querySelector(".meter-subtext");

        if (barFill) {
            barFill.style.width = `${porcentaje}%`;
            if (falta <= 0) {
                barFill.classList.add("unlocked");
            } else {
                barFill.classList.remove("unlocked");
            }
        }

        if (statusText) {
            if (esRecogerEnSucursal) {
                statusText.textContent = "Recoger en sucursal no tiene costo de envío.";
            } else if (falta <= 0) {
                statusText.innerHTML = esSocio
                    ? `<strong>¡Envío gratis por tu membresía Club!</strong>`
                    : `<strong>¡Envío gratis alcanzado!</strong>`;
            } else {
                statusText.innerHTML = `Te faltan <strong>$${falta.toFixed(2)}</strong> para <strong>Envío GRATIS</strong>`;
            }
        }

        if (subText) {
            if (esRecogerEnSucursal) {
                subText.innerHTML = `<span>Tu pedido se recoge en tienda.</span>`;
            } else if (falta <= 0) {
                subText.innerHTML = esSocio
                    ? `<span>Tu membresía cubre el envío desde $${minimoEnvio.toFixed(0)} MXN.</span>`
                    : `<span>Tu compra alcanza el envío gratis general desde $${minimoEnvio.toFixed(0)} MXN.</span>`;
            } else {
                subText.innerHTML = esSocio
                    ? `<span>Agrega $${falta.toFixed(2)} más para activar tu envío gratis Club.</span>`
                    : `<span>Activa Club para obtener envío gratis desde $299 MXN.</span>`;
            }
        }
        const goal = document.getElementById("shippingGoal");
        if (goal) goal.textContent = esRecogerEnSucursal ? "Sucursal: gratis" : `Meta: $${minimoEnvio.toFixed(0)}`;
    },

    animarBadge() {
        const badge = document.getElementById("bottomCartBadge");
        if (badge) {
            badge.style.transform = "scale(1.4)";
            setTimeout(() => { badge.style.transform = "scale(1)"; }, 220);
        }
    },

    mostrarToast(mensaje) {
        let toast = document.getElementById("cartToast");
        if (!toast) {
            toast = document.createElement("div");
            toast.id = "cartToast";
            toast.className = "cart-toast-notification";
            toast.innerHTML = `
                <svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"></polyline></svg>
                <span id="toastText">${mensaje}</span>
            `;
            document.body.appendChild(toast);
        }
        const text = toast.querySelector("#toastText");
        if (text) text.textContent = mensaje;
        toast.classList.add("show");
        setTimeout(() => {
            toast.classList.remove("show");
        }, 2200);
    },

    // Cargar Usuario Activo y Datos de Entrega
    obtenerUsuarioActivo() {
        const data = localStorage.getItem(this.KEYS.USUARIO_ACTIVO) ||
            sessionStorage.getItem(this.KEYS.USUARIO_ACTIVO);
        let u = { nombre: "Juan Pérez González", email: "cliente@superfresko.com", rol: "cliente" };
        if (data) {
            try {
                const parsed = JSON.parse(data);
                // NUNCA permitir que el perfil de Administrador aparezca en la tienda cliente
                if (parsed && parsed.rol !== "admin" && parsed.email !== "admin@superfresko.com" && !String(parsed.nombre || "").toLowerCase().includes("administrador")) {
                    u = Object.assign(u, parsed);
                }
            } catch (e) { }
        }
        return u;
    },

    obtenerDatosEntrega() {
        const data = localStorage.getItem(this.KEYS.DATOS_ENTREGA);
        let d = {
            calle: "Av. Paseo Tollocan 402",
            colonia: "Universidad",
            cp: "50170",
            ciudad: "Toluca",
            telefono: "722 555 0192",
            referencias: "Portón blanco frente a glorieta"
        };
        if (data) {
            try { d = Object.assign(d, JSON.parse(data)); } catch (e) { }
        }
        return d;
    },

    // Puntos Club Ahorro
    obtenerPuntosClub() {
        const usuario = this.obtenerUsuarioAutenticado();
        if (!usuario || !this.tieneMembresia()) return 0;
        try {
            const registros = JSON.parse(localStorage.getItem(this.KEYS.PUNTOS_CLUB_POR_USUARIO) || "{}");
            const puntos = parseInt(registros[usuario.email.trim().toLowerCase()] || "0", 10);
            return Number.isFinite(puntos) ? puntos : 0;
        } catch (error) {
            console.error("No se pudieron leer los puntos del Club.", error);
            return 0;
        }
    },

    sumarPuntosClub(ptsGanados) {
        const usuario = this.obtenerUsuarioAutenticado();
        if (!usuario || !this.tieneMembresia()) return 0;
        const correo = usuario.email.trim().toLowerCase();
        const puntosNuevos = this.obtenerPuntosClub() + Math.max(0, parseInt(ptsGanados, 10) || 0);
        let registros = {};
        try {
            const data = JSON.parse(localStorage.getItem(this.KEYS.PUNTOS_CLUB_POR_USUARIO) || "{}");
            if (data && typeof data === "object" && !Array.isArray(data)) registros = data;
        } catch (error) {
            console.error("No se pudieron actualizar los puntos del Club.", error);
        }
        registros[correo] = puntosNuevos;
        localStorage.setItem(this.KEYS.PUNTOS_CLUB_POR_USUARIO, JSON.stringify(registros));
        localStorage.setItem(this.KEYS.PUNTOS_CLUB, puntosNuevos);
        return puntosNuevos;
    },

    // Pedidos del Cliente
    obtenerPedidosCliente() {
        const data = localStorage.getItem(this.KEYS.PEDIDOS_CLIENTE);
        const pedidosAdminRaw = localStorage.getItem(this.KEYS.PEDIDOS_ADMIN);
        let pedidosAdmin = [];
        if (pedidosAdminRaw) {
            try {
                const parsed = JSON.parse(pedidosAdminRaw);
                if (Array.isArray(parsed)) pedidosAdmin = parsed;
            } catch (error) {
                console.error("No se pudieron leer los pedidos compartidos.", error);
            }
        }
        if (data) {
            try {
                const parsed = JSON.parse(data);
                if (Array.isArray(parsed) && parsed.length > 0) {
                    const usuario = this.obtenerUsuarioActivo();
                    const pedidosPorId = new Map(parsed.map(pedido => [pedido.id, pedido]));
                    pedidosAdmin
                        .filter(pedido => !pedido.clienteEmail || pedido.clienteEmail === usuario.email)
                        .forEach(pedido => {
                        if (pedidosPorId.has(pedido.id)) {
                            pedidosPorId.set(pedido.id, { ...pedidosPorId.get(pedido.id), ...pedido });
                        } else {
                            pedidosPorId.set(pedido.id, pedido);
                        }
                    });
                    return Array.from(pedidosPorId.values());
                }
            } catch (e) { }
        }
        if (pedidosAdmin.length > 0) {
            const usuario = this.obtenerUsuarioActivo();
            return pedidosAdmin.filter(pedido => !pedido.clienteEmail || pedido.clienteEmail === usuario.email);
        }
        // Pedidos iniciales realistas para dar coherencia inmediata
        const demoPedidos = [
            {
                id: "SF-84920",
                fecha: "Hoy, 1:15 PM",
                clienteNombre: "Carlos Mendoza",
                clienteTelefono: "722 555 0192",
                direccion: "Av. Paseo Tollocan 402, Col. Universidad, Toluca, 50170",
                referencias: "Portón blanco",
                estado: "en_camino",
                tipoEntrega: "domicilio",
                metodoPago: "Tarjeta Débito Visa",
                total: 120.50,
                articulos: [
                    { nombre: "Manzana Gala Seleccionada (1 kg)", cant: 1, precio: 38.50 },
                    { nombre: "Leche Entera Ultrapasteurizada 1L", cant: 2, precio: 26.00 },
                    { nombre: "Pan Integral Artesanal 680g", cant: 1, precio: 45.00 }
                ]
            },
            {
                id: "SF-79104",
                fecha: "08 Nov, 4:20 PM",
                clienteNombre: "Carlos Mendoza",
                clienteTelefono: "722 555 0192",
                direccion: "Av. Paseo Tollocan 402, Col. Universidad, Toluca, 50170",
                referencias: "Portón blanco",
                estado: "entregado",
                tipoEntrega: "domicilio",
                metodoPago: "Contra Entrega (Efectivo)",
                total: 264.00,
                articulos: [
                    { nombre: "Café Soluble Gourmet Clásico 200g", cant: 2, precio: 89.00 },
                    { nombre: "Leche Entera Ultrapasteurizada 1L", cant: 1, precio: 26.00 },
                    { nombre: "Plátano Tabasco Premium (1 kg)", cant: 2, precio: 22.00 },
                    { nombre: "Huevo Blanco de Rancho (12 pzas)", cant: 1, precio: 42.00 }
                ]
            }
        ];
        localStorage.setItem(this.KEYS.PEDIDOS_CLIENTE, JSON.stringify(demoPedidos));
        return demoPedidos;
    }
};

// ==========================================================
// 3. INICIALIZACIÓN Y EVENTOS DEL DOM
// ==========================================================
document.addEventListener("DOMContentLoaded", () => {
    // Asegurar que la sesion de administrador nunca contamine la vista cliente
    try {
        const rawUser = localStorage.getItem(SF_Store.KEYS.USUARIO_ACTIVO);
        if (rawUser) {
            const p = JSON.parse(rawUser);
            if (p && (p.rol === "admin" || p.email === "admin@superfresko.com" || String(p.nombre || "").toLowerCase().includes("administrador"))) {
                localStorage.removeItem(SF_Store.KEYS.USUARIO_ACTIVO);
            }
        }
    } catch(e) {}
    SF_Store.sincronizarCatalogoPaginaPrincipal();

    // 3.1 Cargar perfil de usuario en cabecera y hojas
    const usuarioActivo = SF_Store.obtenerUsuarioActivo();
    const inicial = (usuarioActivo.nombre || "C").charAt(0).toUpperCase();

    const userInitial = document.getElementById("userInitial");
    const sheetAvatar = document.getElementById("sheetAvatar");
    const sheetUserName = document.getElementById("sheetUserName");
    const sheetUserEmail = document.getElementById("sheetUserEmail");
    const pageAvatar = document.getElementById("pageAvatar");
    const pageUserName = document.getElementById("pageUserName");
    const pageUserEmail = document.getElementById("pageUserEmail");
    const clubCardUserName = document.getElementById("clubCardUserName");
    const sheetPuntos = document.getElementById("sheetPuntos");

    if (usuarioActivo.avatar_url) {
        const imgHtml = `<img src="${usuarioActivo.avatar_url}" style="width:100%;height:100%;border-radius:50%;object-fit:cover;" alt="Avatar">`;
        if (userInitial) userInitial.innerHTML = imgHtml;
        if (sheetAvatar) sheetAvatar.innerHTML = imgHtml;
        if (pageAvatar) pageAvatar.innerHTML = imgHtml;
    } else {
        if (userInitial) userInitial.textContent = inicial;
        if (sheetAvatar) sheetAvatar.textContent = inicial;
        if (pageAvatar) pageAvatar.textContent = inicial;
    }
    if (sheetUserName) sheetUserName.textContent = usuarioActivo.nombre;
    if (sheetUserEmail) sheetUserEmail.textContent = usuarioActivo.email;
    if (pageUserName) pageUserName.textContent = usuarioActivo.nombre;
    if (pageUserEmail) pageUserEmail.textContent = usuarioActivo.email;
    if (clubCardUserName) clubCardUserName.textContent = usuarioActivo.nombre;
    if (sheetPuntos) sheetPuntos.textContent = SF_Store.tieneMembresia() ? `${SF_Store.obtenerPuntosClub()} pts` : "Solo socios";

    const esSocioClub = SF_Store.tieneMembresia();
    const clubHeroBadge = document.getElementById("clubHeroBadge");
    const clubHeroTitle = document.getElementById("clubHeroTitle");
    const clubHeroSubtitle = document.getElementById("clubHeroSubtitle");
    const clubHeroCta = document.getElementById("clubHeroCta");
    if (clubHeroBadge) clubHeroBadge.textContent = esSocioClub ? "Club Ahorro+ • Membresía activa" : "Club Ahorro+ • Beneficios exclusivos para socios";
    if (clubHeroTitle) clubHeroTitle.innerHTML = esSocioClub ? "Envío Gratis <span>Club</span>" : "Activa tus beneficios <span>Club</span>";
    if (clubHeroSubtitle) clubHeroSubtitle.textContent = esSocioClub
        ? "Envío gratis desde $299 y promociones para socios."
        : "Envío gratis desde $299 y promociones exclusivas con membresía activa.";
    if (clubHeroCta) clubHeroCta.querySelector("span").textContent = esSocioClub ? "Ver mi membresía Club" : "Activar prueba gratis";
    const abrirBeneficiosClub = () => {
        if (SF_Store.tieneMembresia()) window.location.href = "CLUB.html";
        else abrirModal("modalClubSuscripcion");
    };
    const ticker = document.getElementById("topChainTicker");
    if (ticker) ticker.onclick = abrirBeneficiosClub;
    if (clubHeroCta) clubHeroCta.onclick = abrirBeneficiosClub;

    // 3.2 Sincronizar dirección de entrega en la cabecera
    function actualizarCabeceraUbicacion() {
        const datos = SF_Store.obtenerDatosEntrega();
        const modo = localStorage.getItem(SF_Store.KEYS.MODO_ENTREGA) || "domicilio";
        const topLocationText = document.getElementById("topLocationText");
        if (topLocationText) {
            if (modo === "sucursal") {
                topLocationText.innerHTML = `Pickup: Zinacantepec `;
            } else {
                topLocationText.innerHTML = `${datos.colonia || datos.ciudad}, ${datos.cp} `;
            }
        }
    }
    actualizarCabeceraUbicacion();

    // 3.3 Inicializar carrito y contadores
    SF_Store.obtenerCarrito();
    SF_Store.actualizarUI();
    SF_Store.actualizarBotonesFavoritos();

    // 3.4 Conectar botones de agregar directo (.btn-mobile-add)
    function conectarBotonesAgregar() {
        document.querySelectorAll(".btn-mobile-add").forEach(btn => {
            if (btn.dataset.addHandlerAttached) return;
            btn.dataset.addHandlerAttached = "true";
            btn.addEventListener("click", (e) => {
                e.stopPropagation();
                const card = btn.closest(".mobile-product-card");
                const prodId = btn.dataset.id || (card ? card.dataset.id : null);
                const nombre = btn.dataset.name || (card ? card.querySelector(".mobile-product-name")?.textContent : "Producto");
                const precio = parseFloat(btn.dataset.price || (card ? card.querySelector(".mobile-current-price")?.textContent.replace("$","") : 0));

                const agregado = SF_Store.agregarAlCarrito({
                    id: prodId,
                    nombre: nombre,
                    nombreCorto: btn.dataset.name || nombre,
                    precio: precio
                }, 1);
                if (!agregado) return;

                // Efecto táctil de botón
                const spanTexto = btn.querySelector("span");
                if (spanTexto) {
                    const original = spanTexto.textContent;
                    spanTexto.textContent = "¡Listo!";
                    btn.style.backgroundColor = "var(--verde-oscuro)";
                    btn.style.color = "#ffffff";
                    setTimeout(() => {
                        spanTexto.textContent = original;
                        btn.style.backgroundColor = "";
                        btn.style.color = "";
                    }, 800);
                }
            });
        });
    }
    conectarBotonesAgregar();

    // 3.5 Conectar botones de favoritos (.fav-badge-btn)
    function conectarBotonesFavoritos() {
        document.querySelectorAll(".fav-badge-btn").forEach(btn => {
            if (btn.dataset.favoriteHandlerAttached) return;
            btn.dataset.favoriteHandlerAttached = "true";
            btn.addEventListener("click", (e) => {
                e.stopPropagation();
                const card = btn.closest(".mobile-product-card");
                const prodId = btn.dataset.id || (card ? card.dataset.id : null);
                if (prodId) {
                    SF_Store.toggleFavorito(prodId);
                }
            });
        });
    }
    conectarBotonesFavoritos();

    const categoryChips = document.querySelectorAll(".category-chip");

    function actualizarCatalogoVisible() {
        SF_Store.sincronizarCatalogoPaginaPrincipal();
        SF_Store.guardarCarrito(SF_Store.obtenerCarrito());
        SF_Store.actualizarBotonesFavoritos();
        conectarBotonesAgregar();
        conectarBotonesFavoritos();
        const categoriaActiva = document.querySelector(".category-chip.active");
        if (categoriaActiva) aplicarFiltroCategoria(categoriaActiva.dataset.category);
    }
    window.actualizarCatalogoVisible = actualizarCatalogoVisible;
    if (document.getElementById("productsGrid")) actualizarCatalogoVisible();

    const sincronizacionCatalogoYCliente = SF_Store.sincronizarCatalogoMySQL().then(async sincronizado => {
        if (sincronizado && document.getElementById("productsGrid")) actualizarCatalogoVisible();
        await SF_Store.sincronizarDatosCliente();
        return sincronizado;
    });
    Promise.all([
        sincronizacionCatalogoYCliente,
        SF_Store.sincronizarMembresiaClub().catch(error => {
            console.error("No se pudo sincronizar la membresía con MySQL:", error);
            return false;
        })
    ]);

    window.addEventListener("storage", event => {
        if (event.key === SF_Store.KEYS.PRODUCTOS && document.getElementById("productsGrid")) {
            actualizarCatalogoVisible();
        }
    });

    const paginaConCatalogo = document.getElementById("productsGrid") ||
        document.getElementById("categoryProductsGrid") ||
        document.getElementById("deptProductsGrid");
    if (paginaConCatalogo) {
        window.setInterval(() => {
            if (document.visibilityState !== "visible") return;
            SF_Store.sincronizarCatalogoMySQL().then(sincronizado => {
                if (sincronizado && document.getElementById("productsGrid")) actualizarCatalogoVisible();
            });
        }, 15000);
    }

    window.addEventListener("focus", () => {
        SF_Store.sincronizarCatalogoMySQL().then(sincronizado => {
            if (sincronizado && document.getElementById("productsGrid")) actualizarCatalogoVisible();
            return SF_Store.sincronizarDatosCliente();
        });
        SF_Store.sincronizarMembresiaClub().catch(error => {
            console.error("No se pudo actualizar la membresía desde MySQL:", error);
        });
    });

    // 3.6 Filtro de Chips de Categoría
    function obtenerTarjetasProductos() {
        return document.querySelectorAll("#productsGrid .mobile-product-card");
    }

    function aplicarFiltroCategoria(categoria) {
        categoryChips.forEach(c => {
            if (c.dataset.category === categoria) {
                c.classList.add("active");
            } else {
                c.classList.remove("active");
            }
        });

        let visibles = 0;
        obtenerTarjetasProductos().forEach(card => {
            const cardCat = card.dataset.cat;
            const tieneOferta = Boolean(card.querySelector(".mobile-discount-tag, .mobile-old-price"));
            if (categoria === "todos" || categoria === cardCat || (categoria === "ofertas" && tieneOferta)) {
                card.style.display = "flex";
                visibles++;
            } else {
                card.style.display = "none";
            }
        });

        const feedback = document.getElementById("searchFeedbackRow");
        if (feedback) {
            feedback.style.display = categoria === "todos" ? "none" : "flex";
            const feedbackText = document.getElementById("searchFeedbackText");
            if (feedbackText) {
                feedbackText.textContent = categoria === "ofertas"
                    ? `${visibles} productos con descuento`
                    : `${visibles} productos en ${categoria.toUpperCase()}`;
            }
        }
    }

    categoryChips.forEach(chip => {
        chip.addEventListener("click", () => {
            aplicarFiltroCategoria(chip.dataset.category);
        });
    });

    // 3.7 Soporte de URL Query Param (?cat=...) desde SECCIONES.html
    const urlParams = new URLSearchParams(window.location.search);
    const catParam = urlParams.get("cat");
    if (catParam && !document.body.classList.contains("category-page")) {
        aplicarFiltroCategoria(catParam);
    }

    // 3.8 Buscador en Tiempo Real de Gran Cadena (Optimizado con Debounce y Caché)
    const searchInput = document.getElementById("searchInput");
    if (searchInput) {
        let debounceTimer = null;
        searchInput.addEventListener("input", () => {
            clearTimeout(debounceTimer);
            debounceTimer = setTimeout(() => {
                const termino = searchInput.value.toLowerCase().trim();
                let encontrados = 0;

                requestAnimationFrame(() => {
                    obtenerTarjetasProductos().forEach(card => {
                        const nameText = card.querySelector(".mobile-product-name")?.textContent || "";
                        const catText = card.querySelector(".mobile-product-category")?.textContent || "";
                        const searchable = (nameText + " " + catText).toLowerCase();
                        const coincide = !termino || searchable.includes(termino);
                        card.style.display = coincide ? "flex" : "none";
                        if (coincide) encontrados++;
                    });

                    const feedback = document.getElementById("searchFeedbackRow");
                    if (feedback) {
                        feedback.style.display = termino.length > 0 ? "flex" : "none";
                        const feedbackText = document.getElementById("searchFeedbackText");
                        if (feedbackText) feedbackText.textContent = `${encontrados} producto(s) encontrado(s) para "${termino}"`;
                    }
                });
            }, 60);
        });
    }

    window.limpiarBusqueda = function() {
        if (searchInput) {
            searchInput.value = "";
            obtenerTarjetasProductos().forEach(c => c.style.display = "flex");
            const feedback = document.getElementById("searchFeedbackRow");
            if (feedback) feedback.style.display = "none";
            categoryChips.forEach(c => c.classList.remove("active"));
            const chipTodos = document.querySelector('.category-chip[data-category="todos"]');
            if (chipTodos) chipTodos.classList.add("active");
        }
    };

    // 3.9 Modal de Detalle Rápido de Producto al hacer clic en la tarjeta (delegación para soportar nuevos productos)
    window.cambiarCantidadDetallePrincipal = function(direccion) {
        const producto = window._sfProductoModalActual;
        const qtyEl = document.getElementById("modalDetalleQty");
        if (!producto || !qtyEl) return;
        const fraccionable = SF_Store.unidadFraccionable(producto.unidad);
        const paso = fraccionable ? 0.01 : 1;
        const minimo = fraccionable ? 0.01 : 1;
        const stock = Number(producto.stock) || 0;
        const actual = Number(String(qtyEl.textContent).replace(",", ".")) || minimo;
        const siguiente = Number((actual + direccion * paso).toFixed(2));
        if (siguiente < minimo) {
            qtyEl.textContent = String(minimo);
        } else if (siguiente > stock) {
            SF_Store.mostrarToast(`Solo hay ${SF_Store.formatearCantidad(stock)} ${producto.unidad || "pieza"} disponibles.`);
            qtyEl.textContent = String(Number(stock.toFixed(2)));
        } else {
            qtyEl.textContent = String(siguiente);
        }
    };

    const productsGrid = document.getElementById("productsGrid");
    if (productsGrid) {
        productsGrid.addEventListener("click", (e) => {
            const card = e.target.closest(".mobile-product-card");
            if (!card) return;
            if (e.target.closest(".btn-mobile-add") || e.target.closest(".fav-badge-btn") || e.target.closest(".product-qty-stepper")) return;

            const nombre = card.querySelector(".mobile-product-name")?.textContent || "Producto";
            const precio = card.querySelector(".mobile-current-price")?.textContent || "$0.00";
            const categoria = card.querySelector(".mobile-product-category")?.textContent || "Supermercado";
            const prodId = card.dataset.id;
            const producto = SF_Store.obtenerProducto(prodId);

            const modalDetalle = document.getElementById("modalDetalleProducto");
            if (modalDetalle) {
                window._sfProductoModalActual = producto || null;
                const tNombre = document.getElementById("detalleProdNombre");
                const tPrecio = document.getElementById("detalleProdPrecio");
                const tCat = document.getElementById("detalleProdCategoria");
                const disponibilidad = document.getElementById("detalleProdDisponibilidad");
                const btnAdd = document.getElementById("btnModalDetalleAdd");

                if (tNombre) tNombre.textContent = nombre;
                if (tPrecio) tPrecio.textContent = precio;
                if (tCat) tCat.textContent = categoria;
                if (disponibilidad) {
                    const stock = Number(producto && producto.stock) || 0;
                    disponibilidad.textContent = !producto
                        ? "Disponibilidad no disponible"
                        : stock > 0
                            ? `Disponible: ${SF_Store.formatearCantidad(stock)} ${producto.unidad || "pieza"}`
                            : "Agotado";
                    disponibilidad.style.color = producto && stock > 0 ? "var(--verde-principal)" : "#6b7280";
                }
                const qtyEl = document.getElementById("modalDetalleQty");
                if (qtyEl) {
                    if (producto && SF_Store.unidadFraccionable(producto.unidad)) {
                        const inicial = Number(producto.stock) < 1 ? Number(producto.stock) : 0.01;
                        qtyEl.textContent = String(Number(inicial.toFixed(2)));
                    } else {
                        qtyEl.textContent = "1";
                    }
                }

                if (btnAdd) {
                    btnAdd.disabled = !producto || Number(producto.stock) <= 0;
                    btnAdd.title = btnAdd.disabled ? "Producto agotado o disponibilidad no disponible" : "Agregar a la canasta";
                    btnAdd.onclick = () => {
                        if (!producto || producto.stock <= 0) {
                            SF_Store.mostrarToast("Este producto está agotado.");
                            return;
                        }
                        const unidad = producto.unidad || "pieza";
                        const textoCantidad = String(document.getElementById("modalDetalleQty")?.textContent || "1").replace(",", ".");
                        const numQty = SF_Store.unidadFraccionable(unidad)
                            ? Number(textoCantidad)
                            : parseInt(textoCantidad, 10);
                        if (SF_Store.agregarAlCarrito({ id: prodId }, numQty)) cerrarModal("modalDetalleProducto");
                    };
                }
                abrirModal("modalDetalleProducto");
            }
        });
    }

    // 3.10 Ticker Rotativo Promocional Superior (Grandes Cadenas)
    const tickerData = [
        { icon: "", tag: "Envío Gratis", text: esSocioClub ? "Beneficio Club activo desde $299 MXN" : "Envío general desde $499; Club desde $299 MXN" },
        { icon: "", tag: "Express", text: "Entrega a tu puerta en menos de 45 minutos" },
        { icon: "", tag: "Martes Club", text: esSocioClub ? "15% de descuento en frutas y verduras" : "15% en frutas y verduras, exclusivo para socios" },
        { icon: "", tag: "Garantía", text: "100% Frescura garantizada o devolución sin preguntas" }
    ];
    let tickerIdx = 0;
    const tickerContainer = document.getElementById("topChainTicker");
    if (tickerContainer) {
        const renderizarTicker = item => {
            tickerContainer.innerHTML = `
                <span class="ticker-icon-pulse">${item.icon}</span>
                <div class="ticker-content">
                    <span class="ticker-pill-tag">${item.tag}</span>
                    <span>${item.text}</span>
                </div>
            `;
        };
        renderizarTicker(tickerData[0]);
        setInterval(() => {
            tickerIdx = (tickerIdx + 1) % tickerData.length;
            renderizarTicker(tickerData[tickerIdx]);
        }, 3800);
    }

    // 3.11 Selector Rápido Domicilio / Pickup en Cabecera
    window.cambiarModoEntregaRapido = function(modo) {
        localStorage.setItem(SF_Store.KEYS.MODO_ENTREGA, modo);
        actualizarCabeceraUbicacion();
        document.querySelectorAll(".delivery-toggle-btn").forEach(b => {
            b.classList.toggle("active", b.dataset.mode === modo);
        });
        SF_Store.mostrarToast(modo === "sucursal" ? "Modo cambiado a Pickup en Sucursal (Listo en 20 min)" : "Modo cambiado a Entrega a Domicilio");
    };

    // ==========================================================
    // 4. CONTROL DE MODALES Y HOJAS DESPLEGABLES
    // ==========================================================
    window.cerrarModal = function(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.classList.remove("show");
            modal.classList.remove("active");
            const modalesAbiertos = document.querySelectorAll(
                ".modal-backdrop.show, .modal-backdrop.active, .bottom-sheet.show, .bottom-sheet.active"
            );
            if (modalesAbiertos.length === 0) {
                document.body.style.overflow = "";
            }
        }
    };

    window.abrirModal = function(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.setAttribute("role", "dialog");
            modal.setAttribute("aria-modal", "true");
            modal.classList.add("show");
            document.body.style.overflow = "hidden";
        }
    };

    document.querySelectorAll(".modal-backdrop").forEach(modal => {
        modal.addEventListener("click", event => {
            if (event.target === modal) window.cerrarModal(modal.id);
        });
    });

    // Botones de cierre en esquinas
    document.querySelectorAll(".modal-popup-sheet").forEach(sheet => {
        if (!sheet.querySelector(".modal-close-corner")) {
            const modalId = sheet.closest(".modal-backdrop")?.id;
            const closeBtn = document.createElement("button");
            closeBtn.type = "button";
            closeBtn.className = "modal-close-corner";
            closeBtn.setAttribute("aria-label", "Cerrar ventana emergente");
            closeBtn.title = "Cerrar ventana";
            closeBtn.innerHTML = `<svg viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`;
            closeBtn.addEventListener("click", () => {
                if (modalId) window.cerrarModal(modalId);
                else {
                    sheet.closest(".modal-backdrop")?.classList.remove("show");
                    document.body.style.overflow = "";
                }
            });
            sheet.insertBefore(closeBtn, sheet.firstChild);
        }
    });

    // Menú de Usuario (Bottom Sheet)
    const userBottomSheet = document.getElementById("userBottomSheet");
    const sheetBackdrop = document.getElementById("sheetBackdrop");
    const btnUserMenu = document.getElementById("btnUserMenu");
    const btnBottomUser = document.getElementById("btnBottomUser");

    function abrirHojaUsuario() {
        if (userBottomSheet && sheetBackdrop) {
            sheetBackdrop.classList.add("show");
            userBottomSheet.classList.add("show");
        }
    }
    function cerrarHojaUsuario() {
        if (userBottomSheet && sheetBackdrop) {
            sheetBackdrop.classList.remove("show");
            userBottomSheet.classList.remove("show");
        }
    }

    if (btnUserMenu) btnUserMenu.addEventListener("click", abrirHojaUsuario);
    if (btnBottomUser) btnBottomUser.addEventListener("click", abrirHojaUsuario);
    if (sheetBackdrop) sheetBackdrop.addEventListener("click", cerrarHojaUsuario);

    // Botón Salir Móvil
    const btnLogoutMobile = document.getElementById("btnLogoutMobile");
    if (btnLogoutMobile) {
        btnLogoutMobile.addEventListener("click", () => {
            cerrarHojaUsuario();
            abrirModal("modalCerrarSesion");
        });
    }

    window.confirmarCerrarSesion = function() {
        localStorage.removeItem(SF_Store.KEYS.USUARIO_ACTIVO);
        sessionStorage.removeItem(SF_Store.KEYS.USUARIO_ACTIVO);
        window.location.href = "index.html?logout=1";
    };

    // Modal Ubicación
    const btnLocationSheet = document.getElementById("btnLocationSheet");
    if (btnLocationSheet) {
        btnLocationSheet.addEventListener("click", () => abrirModal("modalUbicacion"));
    }

    // Modal Ticket Digital Fiscal
    window.abrirModalTicket = function(ordenNum) {
        const modal = document.getElementById("modalTicket");
        if (!modal) return;

        const pedidos = SF_Store.obtenerPedidosCliente();
        const numLimpio = (ordenNum || "#SF-84920").replace("#","");
        const ped = pedidos.find(p => p.id === numLimpio) || pedidos[0] || {};

        const numSpan = document.getElementById("ticketOrdenNum");
        if (numSpan) numSpan.textContent = `#${ped.id || numLimpio}`;

        const ticketContenido = document.getElementById("ticketContenidoDinamico");
        if (ticketContenido) {
            const arts = ped.articulos || [
                { nombre: "Manzana Gala Seleccionada", cant: 1, precio: 38.50 },
                { nombre: "Leche Entera 1L", cant: 2, precio: 26.00 },
                { nombre: "Pan Integral Artesanal 680g", cant: 1, precio: 45.00 }
            ];

            let itemsHtml = "";
            let subtotalArts = 0;
            arts.forEach(a => {
                const totItem = a.precio * a.cant;
                subtotalArts += totItem;
                const unidad = a.unidad || (SF_Store.obtenerProducto(a.id) || {}).unidad || "pieza";
                itemsHtml += `
                    <div class="ticket-item-row">
                        <span>${SF_Store.formatearCantidad(a.cant)} ${unidad} × ${a.nombre}</span>
                        <span>$${totItem.toFixed(2)}</span>
                    </div>
                `;
            });

            const total = ped.total || subtotalArts;
            const iva = (total * 0.16) / 1.16;
            const subtotalSinIva = total - iva;
            const descuentoClub = Math.max(0, Number(ped.descuentoClub) || 0);
            const ahorroClub = Math.max(0, Number(ped.ahorroClub) || 0);

            ticketContenido.innerHTML = `
                <div class="ticket-paper">
                    <div class="ticket-header-chain">
                        <div class="ticket-brand-name">SÚPERFRESKO S.A. DE C.V.</div>
                        <div class="ticket-chain-sub">SUCURSAL TOLUCA CENTRO • RFC: SFR240101-MX1</div>
                        <div class="ticket-chain-sub">Av. Independencia 302, Col. Centro, C.P. 50000</div>
                        <div class="ticket-chain-sub" style="margin-top: 4px; font-weight:700;">FOLIO DIGITAL: #${ped.id || numLimpio}</div>
                        <div class="ticket-chain-sub">FECHA: ${ped.fecha || "Hoy"}</div>
                    </div>

                    <div style="font-size: 0.75rem; color: #475569; margin-bottom: 8px;">
                        <div>CLIENTE: <strong>${ped.clienteNombre || "Cliente SúperFresko"}</strong></div>
                        <div>ENTREGA: <strong>${ped.direccion || "Domicilio"}</strong></div>
                        <div>MÉTODO: <strong>${ped.metodoPago || "Tarjeta Débito"}</strong></div>
                    </div>

                    <div class="ticket-divider-dash"></div>
                    <div style="font-size: 0.72rem; font-weight: 800; color: #64748b; margin-bottom: 4px; display:flex; justify-content:space-between;">
                        <span>DESCRIPCIÓN</span>
                        <span>IMPORTE</span>
                    </div>
                    ${itemsHtml}

                    <div class="ticket-divider-dash"></div>
                    <div class="ticket-item-row" style="color: #64748b;">
                        <span>Subtotal (Base Gravable)</span>
                        <span>$${subtotalSinIva.toFixed(2)}</span>
                    </div>
                    <div class="ticket-item-row" style="color: #64748b;">
                        <span>IVA Trasladado (16%)</span>
                        <span>$${iva.toFixed(2)}</span>
                    </div>
                    ${descuentoClub > 0 ? `<div class="ticket-item-row" style="color: var(--verde-principal); font-weight: 700;"><span>Descuento Club Ahorro</span><span>-$${descuentoClub.toFixed(2)}</span></div>` : ""}
                    <div class="ticket-total-row">
                        <span>TOTAL PAGADO</span>
                        <span>$${total.toFixed(2)} MXN</span>
                    </div>

                    ${ahorroClub > 0 ? `<div class="ticket-savings-tag">¡Ahorraste $${ahorroClub.toFixed(2)} MXN con Club!</div>` : ""}

                    <div style="text-align: center; margin-top: 12px; font-size: 0.72rem; color: #94a3b8;">
                        <div>*** COMPROBANTE SIMPLIFICADO DIGITAL ***</div>
                        <div>Descarga tu factura XML/PDF en superfresko.mx/factura</div>
                    </div>
                </div>
            `;
        }

        abrirModal("modalTicket");
    };

    // Escape para cerrar cualquier modal
    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
            document.querySelectorAll(".modal-backdrop.show, .modal-backdrop.active").forEach(m => window.cerrarModal(m.id));
            cerrarHojaUsuario();
        }
    });
});

window.addEventListener("storage", event => {
    const pagina = window.location.pathname;
    const cambiosClub = [
        SF_Store.KEYS.MEMBRESIAS,
        SF_Store.KEYS.USUARIO_ACTIVO,
        SF_Store.KEYS.PUNTOS_CLUB_POR_USUARIO,
        SF_Store.KEYS.AHORRO_CLUB,
        SF_Store.KEYS.MODO_ENTREGA
    ];
    const cambioCatalogo = event.key === SF_Store.KEYS.PRODUCTOS;
    if (cambioCatalogo) {
        if (pagina.includes("PRINCIPAL.html") && typeof actualizarCatalogoVisible === "function") {
            actualizarCatalogoVisible();
            return;
        } else if (pagina.includes("SECCIONES.html") && typeof actualizarTarjetasDeSeccion === "function") {
            actualizarTarjetasDeSeccion();
            return;
        } else if (pagina.includes("CATEGORIA.html") && typeof renderizarProductosCategoria === "function") {
            renderizarProductosCategoria();
            return;
        }
    }
    if (cambioCatalogo || cambiosClub.includes(event.key)) {
        if (pagina.includes("PRINCIPAL.html") || pagina.includes("CATEGORIA.html") || pagina.includes("SECCIONES.html")) {
            window.location.reload();
        } else if (pagina.includes("CARRITO.html") && typeof window.renderizarVistaCarrito === "function") {
            window.renderizarVistaCarrito();
        } else if (pagina.includes("FAVORITOS.html") && typeof window.renderizarVistaFavoritos === "function") {
            window.renderizarVistaFavoritos();
        } else if (pagina.includes("CHECKOUT.html") && typeof window.calcularTotalesCheckout === "function") {
            window.calcularTotalesCheckout();
        } else if (pagina.includes("CLUB.html") && typeof window.renderizarEstadoMembresiaClub === "function") {
            window.renderizarEstadoMembresiaClub();
        } else if (pagina.includes("CUENTA.html") && cambiosClub.includes(event.key)) {
            window.location.reload();
        }
    }
});

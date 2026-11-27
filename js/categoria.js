(() => {
    const normalizar = str => String(str || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
    const categoriaAsignada = producto => normalizar(
        producto.cat || producto.categoryCode || producto.categoria || ""
    ).replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
    const perteneceASeccion = (producto, aliases) => aliases.includes(categoriaAsignada(producto));

    // Catálogo maestro de respaldo garantizado (indestructible ante fallos de conexión o caché)
    const CATALOGO_MAESTRO_FALLBACK = [];

    const categories = {
        frutas: {
            title: "Frutas y Verduras",
            description: "Frutas y verduras frescas, cosechadas con la mejor calidad del campo.",
            icon: '<svg viewBox="0 0 24 24"><path d="M12 20.94c1.5 0 2.75-.41 3.75-1.22 1-.82 1.6-1.92 1.79-3.32.2-1.4-.07-2.73-.81-4-.74-1.26-1.84-2.19-3.3-2.8-.73-.31-1.35-.47-1.85-.47-.5 0-1.12.16-1.85.47-1.46.61-2.56 1.54-3.3 2.8-.74 1.27-1.01 2.6-.81 4 .19 1.4.79 2.5 1.79 3.32 1 .81 2.25 1.22 3.75 1.22z"></path><path d="M12 9V3c1.5 0 3 1.5 3 3"></path></svg>',
            matches: p => perteneceASeccion(p, ["frutas", "fruta", "verduras", "verdura", "frutas y verduras"])
        },
        lacteos: {
            title: "Lácteos y Huevos",
            description: "Leche, quesos artesanales, crema, mantequilla y huevo fresco de rancho.",
            icon: '<svg viewBox="0 0 24 24"><path d="M8 2h8a2 2 0 0 1 2 2v2H6V4a2 2 0 0 1 2-2z"></path><path d="M6 6h12l1 16H5L6 6z"></path><path d="M10 11h4"></path></svg>',
            matches: p => perteneceASeccion(p, ["lacteos", "lacteo", "huevos", "lacteos y huevos"])
        },
        carnes: {
            title: "Carnicería y Pollo",
            description: "Cortes de res, cerdo y pollo fresco con estricta inspección de frescura.",
            icon: '<svg viewBox="0 0 24 24"><path d="M15 11h.01"></path><path d="M11 15h.01"></path><path d="M16 16c2.5-2.5 2.5-6.5 0-9s-6.5-2.5-9 0c-2.2 2.2-2.5 5.7-.7 8.2l-3.6 3.6a1 1 0 0 0 0 1.4l1.8 1.8a1 1 0 0 0 1.4 0l3.6-3.6c2.5 1.8 6 1.5 8.2-.7z"></path></svg>',
            matches: p => perteneceASeccion(p, ["carnes", "carne", "pollo", "carnes y pollo", "carniceria y pollo"])
        },
        panaderia: {
            title: "Panadería Artesanal",
            description: "Pan recién horneado del día, repostería y piezas tradicionales.",
            icon: '<svg viewBox="0 0 24 24"><path d="M4 11a8 8 0 0 1 16 0c0 4-3 7-8 7s-8-3-8-7z"></path><path d="M9 11v-1"></path><path d="M12 11v-2"></path><path d="M15 11v-1"></path></svg>',
            matches: p => perteneceASeccion(p, ["panaderia", "pan", "panaderia artesanal"])
        },
        abarrotes: {
            title: "Abarrotes y Despensa",
            description: "Granos, café, aceites, pastas y todos los esenciales para tu despensa.",
            icon: '<svg viewBox="0 0 24 24"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"></path><path d="M3 6h18"></path><path d="M16 10a4 4 0 0 1-8 0"></path></svg>',
            matches: p => perteneceASeccion(p, ["abarrotes", "abarrote", "despensa", "abarrotes y despensa"])
        },
    };

    // Resolver la clave de categoría desde el parámetro URL de forma flexible
    const urlParam = new URLSearchParams(window.location.search).get("cat") || "frutas";
    const cleanKey = normalizar(urlParam);

    let categoryKey = "frutas";
    if (cleanKey.includes("lacteo") || cleanKey.includes("huevo") || cleanKey.includes("queso") || cleanKey.includes("leche")) {
        categoryKey = "lacteos";
    } else if (cleanKey.includes("carne") || cleanKey.includes("pollo")) {
        categoryKey = "carnes";
    } else if (cleanKey.includes("pan")) {
        categoryKey = "panaderia";
    } else if (cleanKey.includes("abarrote") || cleanKey.includes("despensa")) {
        categoryKey = "abarrotes";
    } else if (cleanKey.includes("fruta") || cleanKey.includes("verdura")) {
        categoryKey = "frutas";
    } else if (categories[cleanKey]) {
        categoryKey = cleanKey;
    }

    const category = categories[categoryKey] || categories.frutas;
    const title = document.getElementById("categoryPageTitle");
    const headerTitle = document.getElementById("categoryHeaderTitle");
    const description = document.getElementById("categoryDescription");
    const count = document.getElementById("categoryProductCount");
    const grid = document.getElementById("categoryProductsGrid");
    const emptyState = document.getElementById("categoryEmptyState");
    const search = document.getElementById("searchInput");
    const heroIcon = document.getElementById("categoryHeroIcon");

    if (title) title.textContent = category.title;
    if (headerTitle) headerTitle.textContent = category.title;
    if (description) description.textContent = category.description;
    if (heroIcon && category.icon) heroIcon.innerHTML = category.icon;
    if (search) search.placeholder = `Buscar en ${category.title.toLowerCase()}...`;
    document.title = `${category.title} - SúperFresko`;

    const heartIcon = '<svg viewBox="0 0 24 24"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>';
    const addIcon = '<svg viewBox="0 0 24 24"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>';

    const escaparHTML = value => String(value == null ? "" : value).replace(/[&<>"']/g, character => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[character]);

    function obtenerTodosLosProductos() {
        const mapa = new Map();

        // 1. Catálogo maestro fallback
        CATALOGO_MAESTRO_FALLBACK.forEach(p => mapa.set(String(p.id), { ...p }));

        // 2. Si existe SF_Store
        if (window.SF_Store && typeof SF_Store.obtenerCatalogo === "function") {
            try {
                const storeProds = SF_Store.obtenerCatalogo();
                if (Array.isArray(storeProds)) {
                    storeProds.forEach(p => {
                        const id = String(p.id || p.sku);
                        mapa.set(id, { ...(mapa.get(id) || {}), ...p });
                    });
                }
            } catch(e) {}
        }

        // 3. Si hay productos en localStorage agregados por el admin
        try {
            const raw = localStorage.getItem("sf_productos_catalogo");
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) {
                    parsed.forEach(p => {
                        const id = String(p.id || p.sku);
                        mapa.set(id, { ...(mapa.get(id) || {}), ...p });
                    });
                }
            }
        } catch(e) {}

        return Array.from(mapa.values());
    }


    function renderizarProductosCategoria() {
        if (!grid) return;

        const todos = obtenerTodosLosProductos();
        let productosCategoria = todos.filter(category.matches);

        // Si por alguna razón la lista de la categoría estuviera vacía, usar el fallback
        if (productosCategoria.length === 0) {
            productosCategoria = CATALOGO_MAESTRO_FALLBACK.filter(category.matches);
        }

        const termino = search ? search.value.toLowerCase().trim() : "";
        const filtrados = termino
            ? productosCategoria.filter(p => {
                const nombre = String(p.nombre || "").toLowerCase();
                const sku = String(p.sku || "").toLowerCase();
                return nombre.includes(termino) || sku.includes(termino);
            })
            : productosCategoria;

        if (count) count.textContent = `${filtrados.length} producto${filtrados.length === 1 ? '' : 's'}`;

        if (filtrados.length === 0) {
            if (emptyState) {
                emptyState.style.display = "block";
                const emptyTitle = document.getElementById("categoryEmptyTitle");
                const emptyMsg = document.getElementById("categoryEmptyMessage");
                if (emptyTitle) emptyTitle.textContent = "Sin resultados";
                if (emptyMsg) emptyMsg.textContent = `No encontramos productos que coincidan con "${termino}".`;
            }
            grid.innerHTML = "";
            return;
        }

        if (emptyState) emptyState.style.display = "none";
        grid.style.display = "grid";

        grid.innerHTML = filtrados.map(product => {
            const stockNum = Number(product.stock) || 0;
            const precioNum = Number(product.precio) || 0;
            const precioAntNum = product.precioAnt ? Number(product.precioAnt) : null;
            const imgSrc = product.imagen || product.imagePath || `img/productos/${product.id}.jpg`;
            const catTxt = product.categoriaTxt || category.title;

            return `
                <article class="mobile-product-card" data-id="${escaparHTML(product.id)}" data-cat="${escaparHTML(product.cat || product.categoria || '')}">
                    ${product.descuento ? `<span class="mobile-discount-tag">${escaparHTML(product.descuento)}</span>` : ""}
                    <button type="button" class="fav-badge-btn" data-id="${escaparHTML(product.id)}" title="Guardar en favoritos" aria-label="Guardar ${escaparHTML(product.nombreCorto || product.nombre)} en favoritos">${heartIcon}</button>
                    <div class="mobile-img-box">
                        <img src="${escaparHTML(imgSrc)}" alt="${escaparHTML(product.nombre)}" class="product-real-img" onerror="this.onerror=null; this.src='img/productos/prod-1.jpg';">
                    </div>
                    <span class="mobile-product-category">${escaparHTML(catTxt)}</span>
                    <h3 class="mobile-product-name">${escaparHTML(product.nombre)}</h3>
                    <div class="product-rating-row"><span class="product-stars"></span><span>${escaparHTML(product.rating || "4.8")} (${escaparHTML(product.opiniones || 0)})</span></div>
                    <div class="product-guarantee-tag">
                        <svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"></polyline></svg>
                        ${escaparHTML(product.garantia || "100% Frescura")}
                    </div>
                    <div class="mobile-price-row">
                        <span class="mobile-current-price">$${precioNum.toFixed(2)}</span>
                        ${precioAntNum ? `<span class="mobile-old-price">$${precioAntNum.toFixed(2)}</span>` : ""}
                    </div>
                    <button type="button" class="btn-mobile-add" data-id="${escaparHTML(product.id)}" data-name="${escaparHTML(product.nombreCorto || product.nombre)}" data-price="${precioNum}" ${stockNum <= 0 ? "disabled title=\"Producto agotado\"" : ""}>
                        ${addIcon}<span>${stockNum <= 0 ? "Agotado" : "Agregar"}</span>
                    </button>
                </article>
            `;
        }).join("");

        if (window.SF_Store && typeof SF_Store.actualizarBotonesFavoritos === "function") {
            SF_Store.actualizarBotonesFavoritos();
        }

        if (window.SF_Store && typeof SF_Store.actualizarBadgesFlotantesCarrito === "function") {
            SF_Store.actualizarBadgesFlotantesCarrito();
        }
    }

    // Delegación de eventos en la cuadrícula de categoría
    if (grid) {
        grid.addEventListener("click", e => {
            const btnAdd = e.target.closest(".btn-mobile-add");
            if (btnAdd) {
                e.stopPropagation();
                const card = btnAdd.closest(".mobile-product-card");
                const prodId = btnAdd.dataset.id || card?.dataset.id;
                const nombre = btnAdd.dataset.name || card?.querySelector(".mobile-product-name")?.textContent || "Producto";
                const precio = parseFloat(btnAdd.dataset.price) || 0;

                if (window.SF_Store && typeof SF_Store.agregarAlCarrito === "function") {
                    SF_Store.agregarAlCarrito({
                        id: prodId,
                        nombre,
                        nombreCorto: nombre,
                        precio
                    }, 1);
                }
                return;
            }

            const btnFav = e.target.closest(".fav-badge-btn");
            if (btnFav) {
                e.stopPropagation();
                const card = btnFav.closest(".mobile-product-card");
                const prodId = btnFav.dataset.id || card?.dataset.id;
                if (window.SF_Store && typeof SF_Store.toggleFavorito === "function") {
                    const activo = SF_Store.toggleFavorito(prodId);
                    btnFav.classList.toggle("active", activo);
                }
                return;
            }

            const card = e.target.closest(".mobile-product-card");
            if (card) {
                const prodId = card.dataset.id;
                const todos = obtenerTodosLosProductos();
                const prod = todos.find(p => String(p.id) === String(prodId));
                if (prod) {
                    abrirModalDetalleProducto(prod);
                }
            }
        });
    }

    let productoModalActual = null;
    window.cambiarCantidadDetalle = function(direccion) {
        if (!productoModalActual) return;
        const qtyEl = document.getElementById("modalDetalleQty");
        if (!qtyEl) return;

        const unidad = String(productoModalActual.unidad || "pieza").toLowerCase();
        const fraccionable = ["kg", "g", "l", "litro", "litros"].includes(unidad);
        const paso = fraccionable ? 0.01 : 1;
        const stock = Number(productoModalActual.stock) || 0;
        const minimo = fraccionable ? 0.01 : 1;
        const actual = Number(String(qtyEl.textContent).replace(",", ".")) || minimo;
        const siguiente = Number((actual + (direccion * paso)).toFixed(2));

        if (siguiente < minimo) {
            qtyEl.textContent = String(minimo);
            return;
        }
        if (siguiente > stock) {
            if (window.SF_Store?.mostrarToast) {
                SF_Store.mostrarToast(`Solo hay ${stock} ${unidad} disponibles.`);
            }
            qtyEl.textContent = stock > 0 ? String(Number(stock.toFixed(2))) : String(minimo);
            return;
        }
        qtyEl.textContent = String(siguiente);
    };

    function abrirModalDetalleProducto(prod) {
        productoModalActual = prod;
        const modal = document.getElementById("modalDetalleProducto");
        if (!modal) return;

        const precioNum = Number(prod.precio) || 0;
        const nombreEl = document.getElementById("detalleProdNombre");
        const catEl = document.getElementById("detalleProdCategoria");
        const precioEl = document.getElementById("detalleProdPrecio");
        const disponibilidadEl = document.getElementById("detalleProdDisponibilidad");
        const qtyEl = document.getElementById("modalDetalleQty");
        const btnAddModal = document.getElementById("btnModalDetalleAdd");
        const stock = Number(prod.stock) || 0;

        if (nombreEl) nombreEl.textContent = prod.nombre;
        if (catEl) catEl.textContent = prod.categoriaTxt || category.title;
        if (precioEl) precioEl.textContent = `$${precioNum.toFixed(2)}`;
        if (disponibilidadEl) {
            disponibilidadEl.textContent = stock > 0
                ? `Disponible: ${SF_Store.formatearCantidad(stock)} ${prod.unidad || "pieza"}`
                : "Agotado";
            disponibilidadEl.style.color = stock > 0 ? "var(--verde-principal)" : "#6b7280";
        }
        if (qtyEl) {
            const unidad = String(prod.unidad || "pieza").toLowerCase();
            const fraccionable = ["kg", "g", "l", "litro", "litros"].includes(unidad);
            const cantidadInicial = fraccionable && Number(prod.stock) < 1
                ? Number(Number(prod.stock).toFixed(2))
                : (fraccionable ? 0.01 : 1);
            qtyEl.textContent = String(Number(cantidadInicial.toFixed(2)));
        }

        if (btnAddModal) {
            btnAddModal.disabled = stock <= 0;
            const spanText = btnAddModal.querySelector("span");
            if (spanText) spanText.textContent = stock <= 0 ? "Producto Agotado" : "Agregar a mi Canasta";
        }

        modal.classList.add("active");
        modal.classList.add("show");
        document.body.style.overflow = "hidden";
    }

    window.cerrarModal = function(id) {
        const m = document.getElementById(id);
        if (m) {
            m.classList.remove("active");
            m.classList.remove("show");
            const abiertos = document.querySelectorAll(
                ".modal-backdrop.show, .modal-backdrop.active, .bottom-sheet.show, .bottom-sheet.active"
            );
            if (abiertos.length === 0) document.body.style.overflow = "";
        }
    };

    document.getElementById("btnModalDetalleAdd")?.addEventListener("click", () => {
        if (!productoModalActual) return;
        const unidad = String(productoModalActual.unidad || "pieza").toLowerCase();
        const fraccionable = ["kg", "g", "l", "litro", "litros"].includes(unidad);
        const qtyTexto = document.getElementById("modalDetalleQty")?.textContent || "1";
        const qty = fraccionable ? Number(qtyTexto.replace(",", ".")) : parseInt(qtyTexto, 10);
        const precioNum = Number(productoModalActual.precio) || 0;
        const stock = Number(productoModalActual.stock) || 0;

        if (qty > stock) {
            if (window.SF_Store?.mostrarToast) {
                SF_Store.mostrarToast(`Solo hay ${stock} unidades disponibles.`);
            }
            return;
        }

        if (window.SF_Store && typeof SF_Store.agregarAlCarrito === "function") {
            const agregado = SF_Store.agregarAlCarrito({
                id: productoModalActual.id,
                nombre: productoModalActual.nombre,
                nombreCorto: productoModalActual.nombreCorto || productoModalActual.nombre,
                precio: precioNum
            }, qty);

            if (!agregado) return;
        }
        cerrarModal("modalDetalleProducto");
    });

    // Buscador en tiempo real dentro de la categoría
    if (search) {
        search.addEventListener("input", () => {
            renderizarProductosCategoria();
            const feedback = document.getElementById("searchFeedbackRow");
            const feedbackText = document.getElementById("searchFeedbackText");
            const val = search.value.trim();
            if (feedback) {
                feedback.style.display = val ? "flex" : "none";
                if (feedbackText) {
                    const cant = grid.querySelectorAll(".mobile-product-card").length;
                    feedbackText.textContent = `${cant} producto(s) encontrado(s) en ${category.title}`;
                }
            }
        });
    }

    window.limpiarBusqueda = function() {
        if (search) {
            search.value = "";
            renderizarProductosCategoria();
            const feedback = document.getElementById("searchFeedbackRow");
            if (feedback) feedback.style.display = "none";
        }
    };

    window.renderizarProductosCategoria = renderizarProductosCategoria;

    // Renderizar de inmediato
    renderizarProductosCategoria();

    // Sincronizar con MySQL si el backend está activo
    if (window.SF_Store && typeof SF_Store.sincronizarCatalogoMySQL === "function") {
        SF_Store.sincronizarCatalogoMySQL().then(sincronizado => {
            if (sincronizado) renderizarProductosCategoria();
        });
    }

    // Reaccionar a cambios en tiempo real
    window.addEventListener("storage", e => {
        if (e.key === "sf_productos_catalogo") {
            renderizarProductosCategoria();
        }
    });

    window.addEventListener("sf:catalogo-actualizado", () => {
        renderizarProductosCategoria();
    });

    document.addEventListener("DOMContentLoaded", () => {
        renderizarProductosCategoria();
    });

})();

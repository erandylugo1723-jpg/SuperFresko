// ============================================================
// SúperFresko Admin — JS Global Compartido
// ============================================================

// Claves de localStorage
const STORAGE_KEYS = {
    USUARIOS: "sf_usuarios",
    USUARIO_ACTIVO: "usuario_activo",
    PEDIDOS: "sf_pedidos_admin",
    PRODUCTOS: "sf_productos_catalogo",
    PROVEEDORES: "sf_proveedores",
    VENTAS: "sf_ventas_registro",
    QUEJAS: "sf_quejas"
};

const PRODUCTOS_CATALOGO_BASE = [];

function inicializarCatalogoAdministrativo() {
    // Si el usuario vació el catálogo o tiene su propio catálogo, se respeta estrictamente
    const guardados = localStorage.getItem(STORAGE_KEYS.PRODUCTOS);
    if (!guardados) {
        localStorage.setItem(STORAGE_KEYS.PRODUCTOS, JSON.stringify([]));
    }
}

function limpiarDatosDemoDeVentasYPedidos() {
    const pedidosDemo = new Set(["SF-20241203-001", "SF-20241203-002", "SF-20241203-003", "SF-20241202-001"]);
    const pedidos = JSON.parse(localStorage.getItem(STORAGE_KEYS.PEDIDOS) || "[]");
    const pedidosReales = pedidos.filter(pedido => !pedidosDemo.has(pedido.id));
    if (pedidosReales.length !== pedidos.length) {
        localStorage.setItem(STORAGE_KEYS.PEDIDOS, JSON.stringify(pedidosReales));
    }
    if (!localStorage.getItem(STORAGE_KEYS.PEDIDOS)) {
        localStorage.setItem(STORAGE_KEYS.PEDIDOS, "[]");
    }

    const ventasDemo = new Set(["VTA-001", "VTA-002", "VTA-003", "VTA-004", "VTA-005"]);
    const ventas = JSON.parse(localStorage.getItem(STORAGE_KEYS.VENTAS) || "[]");
    const ventasReales = ventas.filter(venta => !ventasDemo.has(venta.id));
    if (ventasReales.length !== ventas.length) {
        localStorage.setItem(STORAGE_KEYS.VENTAS, JSON.stringify(ventasReales));
    }
    if (!localStorage.getItem(STORAGE_KEYS.VENTAS)) {
        localStorage.setItem(STORAGE_KEYS.VENTAS, "[]");
    }
}

// --- Inicialización de Datos Demo ---
function inicializarDatosDemo() {
    inicializarCatalogoAdministrativo();

    // Proveedores de ejemplo
    if (!localStorage.getItem(STORAGE_KEYS.PROVEEDORES)) {
        const proveedoresDemo = [
            { id: 1, nombre: "Huertos Orgánicos Toluca", contacto: "Carlos Reyes", categoria: "Frutas y Verduras", telefono: "722 100 2030", email: "ventas@huertostoluca.mx", terminoPago: "Contado", estado: "activo" },
            { id: 2, nombre: "Lácteos del Valle", contacto: "María González", categoria: "Lácteos y Quesos", telefono: "722 300 4050", email: "pedidos@lacteosvalle.mx", terminoPago: "Crédito 8 días", estado: "activo" },
            { id: 3, nombre: "Panificadora Central", contacto: "José Sánchez", categoria: "Panadería y Repostería", telefono: "722 500 6070", email: "despacho@panificadora.mx", terminoPago: "Semanal", estado: "activo" },
            { id: 4, nombre: "Avícola San Juan", contacto: "Luis Torres", categoria: "Carnes y Aves", telefono: "722 700 8090", email: "ventas@avicola.mx", terminoPago: "Contado", estado: "activo" },
            { id: 5, nombre: "Granja San José", contacto: "Ana Martínez", categoria: "Abarrotes y Granos", telefono: "722 900 1020", email: "contacto@granjasanjose.mx", terminoPago: "Crédito 15 días", estado: "activo" }
        ];
        localStorage.setItem(STORAGE_KEYS.PROVEEDORES, JSON.stringify(proveedoresDemo));
    }

    limpiarDatosDemoDeVentasYPedidos();

    // Quejas y reportes de ejemplo
    if (!localStorage.getItem(STORAGE_KEYS.QUEJAS)) {
        const quejasDemo = [
            {
                id: "QJ-m3k9x2-A4R7T1",
                fecha: "2024-12-03",
                fechaHora: "2024-12-03T14:52:00",
                clienteNombre: "Ana Martínez",
                clienteEmail: "ana.martinez@email.com",
                tipo: "Retraso en entrega",
                pedidoId: "SF-20241203-001",
                descripcion: "Mi pedido lleva más de 3 horas y el repartidor no contesta el teléfono. Ya pasó la hora estimada de entrega.",
                estado: "en_revision",
                respuesta: "Estimada Ana, hemos localizado a tu repartidor. Hubo un problema de tráfico. Tu pedido llegará en máximo 20 minutos. Disculpa el inconveniente.",
                fechaRespuesta: "2024-12-03T16:10:00"
            },
            {
                id: "QJ-m3k9x2-B8S2U5",
                fecha: "2024-12-02",
                fechaHora: "2024-12-02T10:15:00",
                clienteNombre: "Roberto García",
                clienteEmail: "roberto.garcia@email.com",
                tipo: "Producto dañado",
                pedidoId: "SF-20241203-002",
                descripcion: "Las manzanas que recibí venían completamente golpeadas y algunas podridas. No es lo que pedí ni lo que se muestra en la tienda.",
                estado: "resuelta",
                respuesta: "Estimado Roberto, tienes toda la razón. Hemos procesado un reembolso completo del artículo y hemos hablado con el área de empaque para mejorar el proceso. Disculpa.",
                fechaRespuesta: "2024-12-02T13:00:00"
            },
            {
                id: "QJ-m3k9x2-C1P9V3",
                fecha: "2024-12-01",
                fechaHora: "2024-12-01T18:30:00",
                clienteNombre: "Patricia López",
                clienteEmail: "patricia.lopez@email.com",
                tipo: "Producto incorrecto",
                pedidoId: "SF-20241203-003",
                descripcion: "Me enviaron leche deslactosada en lugar de leche entera. Tengo intolerancia al suero de leche y este error puede afectar mi salud.",
                estado: "recibida",
                respuesta: "",
                fechaRespuesta: ""
            }
        ];
        localStorage.setItem(STORAGE_KEYS.QUEJAS, JSON.stringify(quejasDemo));
    }
}

// --- Verificar sesión de admin ---
function verificarSesionAdmin() {
    try {
        const user = JSON.parse(sessionStorage.getItem("admin_activo") || localStorage.getItem("admin_activo") || sessionStorage.getItem("usuario_activo") || localStorage.getItem("usuario_activo") || "null");
        if (!user || user.rol !== "admin") {
            window.location.href = "ADMIN_LOGIN.html";
            return null;
        }
        const tagEl = document.getElementById("adminUserTag");
        if (tagEl) tagEl.textContent = user.nombre || "Administrador";
        return user;
    } catch(e) {
        window.location.href = "ADMIN_LOGIN.html";
        return null;
    }
}

// --- Cerrar sesión admin ---
function cerrarSesionAdmin() {
    if (confirm("¿Deseas cerrar la sesión del panel administrativo?")) {
        try {
            sessionStorage.removeItem("admin_activo");
            localStorage.removeItem("admin_activo");
        } catch(e) {}
        window.location.href = "ADMIN_LOGIN.html";
    }
}

// --- Toast de notificación ---
function mostrarToast(mensaje) {
    let toast = document.getElementById("adminToastGlobal");
    if (!toast) {
        toast = document.createElement("div");
        toast.id = "adminToastGlobal";
        toast.className = "admin-toast";
        document.body.appendChild(toast);
    }
    toast.textContent = mensaje;
    toast.classList.add("show");
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => toast.classList.remove("show"), 2800);
}

// --- Modales ---
function abrirModalAdmin(id) {
    const el = document.getElementById(id);
    if (el) {
        el.classList.add("open");
        document.body.style.overflow = "hidden";
    }
}

function cerrarModalAdmin(id) {
    const el = document.getElementById(id);
    if (el) {
        el.classList.remove("open");
        document.body.style.overflow = "";
    }
}

// Cerrar modal al hacer clic en el overlay o presionar Escape
document.addEventListener("click", function(e) {
    if (e.target.classList.contains("modal-overlay")) {
        e.target.classList.remove("open");
        document.body.style.overflow = "";
    }
});

document.addEventListener("keydown", function(e) {
    if (e.key === "Escape") {
        document.querySelectorAll(".modal-overlay.open").forEach(m => m.classList.remove("open"));
        document.body.style.overflow = "";
    }
});

// --- Init global ---
document.addEventListener("DOMContentLoaded", function() {
    inicializarDatosDemo();
    // Verificar sesión excepto en la página de login del admin
    if (!window.location.pathname.includes("ADMIN_LOGIN")) {
        verificarSesionAdmin();
    }
});

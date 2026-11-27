import os

base_dir = r"c:\Users\erand\Downloads\APP_MERCADO_BD\login_web_frontend (5)\login_web_frontend"

# 1. ACTUALIZAR CSS/SECCIONES.CSS
sec_css_path = os.path.join(base_dir, "css", "secciones.css")
with open(sec_css_path, "r", encoding="utf-8") as f:
    sec_content = f.read()

universal_client_css = """
/* ==========================================================================
   DISEÑO UNIVERSAL SÚPERFRESKO PARA TODAS LAS PANTALLAS CLIENTE
   Alineado al Sistema de Diseño Oficial:
   #434C0F (Verde Olivo), #CAD369 (Verde Lima), #F49227 (Naranja), #F8D90F (Amarillo), #F9FAF5 (Fondo marfil)
   ========================================================================== */

/* Fondo de Página y Viewport */
body, .app-viewport {
    background-color: #F9FAF5 !important;
    color: #1E2305 !important;
}

/* Encabezados Esmerilados Universales */
.mobile-header {
    background: rgba(255, 255, 255, 0.92) !important;
    backdrop-filter: blur(16px) !important;
    -webkit-backdrop-filter: blur(16px) !important;
    border-bottom: 1px solid rgba(67, 76, 15, 0.12) !important;
    box-shadow: 0 4px 20px rgba(67, 76, 15, 0.05) !important;
    position: sticky !important;
    top: 0 !important;
    z-index: 100 !important;
}

.header-title-center {
    font-size: 1.12rem !important;
    font-weight: 800 !important;
    color: var(--verde-primario, #434C0F) !important;
    letter-spacing: -0.2px !important;
}

/* Botones Volver Esmerilados con Microinteracción */
.back-btn {
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
    width: 40px !important;
    height: 40px !important;
    border-radius: 12px !important;
    background: rgba(67, 76, 15, 0.07) !important;
    border: 1px solid rgba(67, 76, 15, 0.14) !important;
    color: var(--verde-primario, #434C0F) !important;
    text-decoration: none !important;
    transition: all 0.22s cubic-bezier(0.16, 1, 0.3, 1) !important;
}

.back-btn:hover {
    background: var(--verde-primario, #434C0F) !important;
    color: #FFFFFF !important;
    transform: scale(1.05) !important;
    box-shadow: 0 4px 14px rgba(67, 76, 15, 0.25) !important;
}

/* Barra de Navegación Inferior Flotante de Cristal */
.bottom-nav-bar {
    background: rgba(255, 255, 255, 0.94) !important;
    backdrop-filter: blur(16px) !important;
    -webkit-backdrop-filter: blur(16px) !important;
    border-top: 1px solid rgba(67, 76, 15, 0.12) !important;
    box-shadow: 0 -4px 20px rgba(67, 76, 15, 0.06) !important;
}

.bottom-nav-item {
    color: #5D6640 !important;
    transition: all 0.2s ease !important;
}

.bottom-nav-item.active {
    color: var(--verde-primario, #434C0F) !important;
    font-weight: 800 !important;
}

.bottom-nav-item.active svg {
    stroke: var(--verde-primario, #434C0F) !important;
    transform: translateY(-2px);
}

.bottom-cart-badge {
    background: var(--naranja, #F49227) !important;
    color: #FFFFFF !important;
    font-weight: 800 !important;
    box-shadow: 0 2px 6px rgba(244, 146, 39, 0.4) !important;
}

/* Tarjetas de Contenedores y Módulos en Cristal */
.cart-item-card,
.checkout-step-card,
.order-history-card,
.order-card,
.profile-card,
.profile-links-group,
.club-hero-card,
.club-benefit-card,
.quejas-card,
.chat-ticket-box,
.order-summary-card {
    background: rgba(255, 255, 255, 0.94) !important;
    backdrop-filter: blur(14px) !important;
    -webkit-backdrop-filter: blur(14px) !important;
    border: 1.5px solid rgba(67, 76, 15, 0.12) !important;
    border-radius: 18px !important;
    box-shadow: 0 6px 20px rgba(67, 76, 15, 0.05) !important;
    transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1) !important;
}

/* Botones de Acción Primarios y Secundarios */
.btn-modal-primary,
.btn-checkout-cta,
.btn-order-action,
.mobile-hero-cta {
    background: linear-gradient(135deg, #434C0F 0%, #2A3008 100%) !important;
    color: #FFFFFF !important;
    border: 1px solid #CAD369 !important;
    border-radius: 14px !important;
    font-weight: 800 !important;
    box-shadow: 0 4px 14px rgba(67, 76, 15, 0.28) !important;
    transition: all 0.22s cubic-bezier(0.16, 1, 0.3, 1) !important;
}

.btn-modal-primary:hover,
.btn-checkout-cta:hover,
.btn-order-action:hover,
.mobile-hero-cta:hover {
    background: linear-gradient(135deg, #4E5912 0%, #363E0A 100%) !important;
    transform: translateY(-2px) !important;
    box-shadow: 0 8px 22px rgba(67, 76, 15, 0.38) !important;
}

.btn-modal-outline {
    background: #FFFFFF !important;
    border: 1.5px solid rgba(67, 76, 15, 0.22) !important;
    color: var(--verde-primario, #434C0F) !important;
    border-radius: 14px !important;
    font-weight: 700 !important;
    transition: all 0.2s ease !important;
}

.btn-modal-outline:hover {
    background: rgba(67, 76, 15, 0.06) !important;
    border-color: var(--verde-primario, #434C0F) !important;
}

/* Buscadores e Inputs */
.mobile-search-box {
    background: rgba(255, 255, 255, 0.94) !important;
    backdrop-filter: blur(12px) !important;
    -webkit-backdrop-filter: blur(12px) !important;
    border: 1.5px solid rgba(67, 76, 15, 0.16) !important;
    border-radius: 14px !important;
    box-shadow: 0 4px 14px rgba(67, 76, 15, 0.05) !important;
    transition: all 0.22s ease !important;
}

.mobile-search-box:focus-within {
    border-color: var(--verde-primario, #434C0F) !important;
    box-shadow: 0 0 0 3px rgba(202, 211, 105, 0.45) !important;
}

/* Tarjetas de Producto y Botón Agregar */
.mobile-product-card {
    background: rgba(255, 255, 255, 0.94) !important;
    backdrop-filter: blur(12px) !important;
    -webkit-backdrop-filter: blur(12px) !important;
    border: 1.5px solid rgba(67, 76, 15, 0.12) !important;
    border-radius: 16px !important;
    box-shadow: 0 6px 18px rgba(67, 76, 15, 0.05) !important;
    transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1) !important;
}

.mobile-product-card:hover {
    border-color: var(--verde-lima, #CAD369) !important;
    transform: translateY(-3px) !important;
    box-shadow: 0 10px 24px rgba(67, 76, 15, 0.12) !important;
}

.btn-mobile-add {
    background: linear-gradient(135deg, #434C0F 0%, #2E3508 100%) !important;
    color: #FFFFFF !important;
    border: 1px solid #CAD369 !important;
    border-radius: 12px !important;
    font-weight: 800 !important;
    box-shadow: 0 4px 12px rgba(67, 76, 15, 0.22) !important;
    transition: all 0.2s ease !important;
}

.btn-mobile-add:hover {
    background: linear-gradient(135deg, #4F5A13 0%, #373F0A 100%) !important;
    transform: translateY(-2px) !important;
    box-shadow: 0 6px 16px rgba(67, 76, 15, 0.32) !important;
}

.fav-badge-btn {
    border-radius: 50% !important;
    background: rgba(255, 255, 255, 0.9) !important;
    border: 1px solid rgba(67, 76, 15, 0.14) !important;
    box-shadow: 0 2px 8px rgba(67, 76, 15, 0.08) !important;
    transition: all 0.2s ease !important;
}

.fav-badge-btn:hover {
    transform: scale(1.1) !important;
    border-color: var(--naranja, #F49227) !important;
}

.fav-badge-btn.active {
    background: #FFF1E3 !important;
    border-color: var(--naranja, #F49227) !important;
    color: var(--naranja, #F49227) !important;
}

/* Badges de Estado y Tags */
.mobile-discount-tag {
    background: linear-gradient(135deg, #F49227 0%, #E07D14 100%) !important;
    color: #FFFFFF !important;
    font-weight: 900 !important;
    border-radius: 8px !important;
    box-shadow: 0 2px 8px rgba(244, 146, 39, 0.35) !important;
}

.product-guarantee-tag {
    background: rgba(202, 211, 105, 0.22) !important;
    border: 1px solid rgba(202, 211, 105, 0.45) !important;
    color: var(--verde-primario, #434C0F) !important;
    border-radius: 8px !important;
    font-weight: 700 !important;
}
"""

if "DISEÑO UNIVERSAL SÚPERFRESKO PARA TODAS LAS PANTALLAS CLIENTE" not in sec_content:
    sec_content += "\n" + universal_client_css
    with open(sec_css_path, "w", encoding="utf-8") as f:
        f.write(sec_content)
    print("secciones.css appended with Universal SúperFresko Client rules!")

# 2. ACTUALIZAR CSS/ADMIN.CSS
admin_css_path = os.path.join(base_dir, "css", "admin.css")
with open(admin_css_path, "r", encoding="utf-8") as f:
    admin_content = f.read()

universal_admin_css = """
/* ==========================================================================
   DISEÑO SÚPERFRESKO PARA EL PANEL DE ADMINISTRACIÓN (ADMIN)
   Alineado a los Tokens: #434C0F, #CAD369, #F49227, #F8D90F, #F9FAF5
   ========================================================================== */

/* Navbar Admin Esmerilada */
.admin-navbar {
    background: rgba(255, 255, 255, 0.95) !important;
    backdrop-filter: blur(16px) !important;
    -webkit-backdrop-filter: blur(16px) !important;
    border-bottom: 1.5px solid rgba(67, 76, 15, 0.14) !important;
    box-shadow: 0 4px 20px rgba(67, 76, 15, 0.05) !important;
}

.admin-nav-link {
    color: #5D6640 !important;
    font-weight: 700 !important;
    border-radius: 12px !important;
    transition: all 0.2s ease !important;
}

.admin-nav-link:hover {
    background: rgba(67, 76, 15, 0.08) !important;
    color: #1E2305 !important;
}

.admin-nav-link.active {
    background: linear-gradient(135deg, #434C0F 0%, #2A3008 100%) !important;
    color: #FFFFFF !important;
    box-shadow: 0 4px 12px rgba(67, 76, 15, 0.25) !important;
}

/* KPI y Cajas de Estadísticas */
.kpi-card, .kpi-box, .stat-box {
    background: rgba(255, 255, 255, 0.95) !important;
    backdrop-filter: blur(14px) !important;
    border: 1.5px solid rgba(67, 76, 15, 0.14) !important;
    border-radius: 18px !important;
    box-shadow: 0 8px 24px rgba(67, 76, 15, 0.06) !important;
    transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1) !important;
}

.kpi-card:hover, .kpi-box:hover, .stat-box:hover {
    border-color: var(--verde-lima, #CAD369) !important;
    transform: translateY(-3px) !important;
    box-shadow: 0 12px 32px rgba(67, 76, 15, 0.12) !important;
}

/* Tablas de Gestión */
.table-simple, .inventory-table, .admin-table {
    border-radius: 16px !important;
    overflow: hidden !important;
    border: 1.5px solid rgba(67, 76, 15, 0.14) !important;
    background: #FFFFFF !important;
    box-shadow: 0 6px 20px rgba(67, 76, 15, 0.04) !important;
}

.table-simple thead th, .inventory-table thead th, .admin-table thead th {
    background: rgba(202, 211, 105, 0.22) !important;
    color: #434C0F !important;
    font-weight: 800 !important;
    text-transform: uppercase !important;
    font-size: 0.78rem !important;
    letter-spacing: 0.5px !important;
    border-bottom: 2px solid rgba(67, 76, 15, 0.16) !important;
}

.table-simple tbody tr:hover, .inventory-table tbody tr:hover, .admin-table tbody tr:hover {
    background: #F9FAF5 !important;
    box-shadow: inset 3px 0 0 var(--verde-primario, #434C0F) !important;
}

/* Botones Admin */
.btn-sencillo.btn-primary, .btn-admin-action {
    background: linear-gradient(135deg, #434C0F 0%, #2A3008 100%) !important;
    color: #FFFFFF !important;
    border: 1px solid #CAD369 !important;
    border-radius: 12px !important;
    font-weight: 800 !important;
    box-shadow: 0 4px 12px rgba(67, 76, 15, 0.25) !important;
    transition: all 0.2s ease !important;
}

.btn-sencillo.btn-primary:hover, .btn-admin-action:hover {
    background: linear-gradient(135deg, #4E5912 0%, #363E0A 100%) !important;
    transform: translateY(-1px) !important;
    box-shadow: 0 6px 16px rgba(67, 76, 15, 0.35) !important;
}
"""

if "DISEÑO SÚPERFRESKO PARA EL PANEL DE ADMINISTRACIÓN (ADMIN)" not in admin_content:
    admin_content += "\n" + universal_admin_css
    with open(admin_css_path, "w", encoding="utf-8") as f:
        f.write(admin_content)
    print("admin.css appended with Universal SúperFresko Admin rules!")

# Guía de Estilo Web y Sistema de Diseño de Interfaces — SúperFresko
**Sistema:** Plataforma E-Commerce y Administración de Supermercado (Mi Mercadito / SúperFresko)  
**Versión:** 2.0 (Glassmorfismo, Responsive Design y Arquitectura por Componentes)  
**Estándares:** ISO 9241-11, Heurísticas de Usabilidad de Jakob Nielsen, WCAG 2.1 Nivel AA  
**Paleta Oficial:** Verde Olivo (`#434C0F`), Verde Claro (`#CAD369`), Naranja (`#F49227`), Amarillo (`#F8D90F`)

---

## 1. Introducción
La presente **Guía de Estilo Web** establece las directrices técnicas, estéticas y funcionales para el diseño y construcción del sistema de supermercado **SúperFresko** (Mi Mercadito). Estandariza los elementos visuales, tipográficos, interactivos y de distribución espacial para garantizar que las 17 vistas del sistema ofrezcan una experiencia homogénea, accesible y predecible tanto en computadoras de escritorio como en teléfonos móviles.

---

## 2. Identidad Visual
- **Nombre del sistema:** SúperFresko (Comercialmente adaptado a *Mi Mercadito*).
- **Concepto del diseño:** Combina la frescura de los alimentos recién cosechados con la modernidad, agilidad y conveniencia de las compras digitales contemporáneas.
- **Estilo gráfico utilizado:** **Glassmorfismo Moderno y Minimalismo Funcional**. Se emplean superficies translúcidas con desenfoque de cristal (`backdrop-filter: blur(12px)`), bordes finos de alto contraste, sombras difusas y tarjetas ordenadas sin sobrecarga cognitiva.

### 2.1. Logotipo y sus Variantes

> 📷 **[ ESPACIO PARA LOGOTIPO PRINCIPAL ]**  
> *Versión horizontal a color sobre fondo claro para la cabecera institucional web.*

> 🏷️ **[ ESPACIO PARA ISOTIPO / SÍMBOLO ]**  
> *Versión compacta cuadrada del imagotipo para pantallas móviles, favicon y avatares.*

> 🎨 **[ ESPACIO PARA VARIANTE MONOCROMÁTICA / ALTO CONTRASTE ]**  
> *Versión en escala de grises o silueta en positivo/negativo para tickets y modo accesible.*

---

## 3. Paleta de Colores

### 3.1. Colores de Marca y Superficies
| Uso / Rol | Nombre del Color | HEX | Variable CSS | Función y Aplicación en Interfaz |
| :--- | :--- | :--- | :--- | :--- |
| **Principal** | Verde olivo | `#434C0F` | `--verde-oscuro` / `--verde-primario` | Identidad primaria, cabeceras institucionales, botones de acción primaria y textos de alto contraste. |
| **Secundario** | Verde claro / Lima | `#CAD369` | `--verde-lima` / `--verde-secundario` | Acentos decorativos de frescura, fondos de tarjetas destacadas, halos de foco e indicadores activos. |
| **Acento** | Naranja | `#F49227` | `--naranja` / `--color-acento` | Llamadas a la acción secundarias, sellos de descuento, stock bajo y confirmación de pedidos. |
| **Destacado** | Amarillo | `#F8D90F` | `--amarillo` / `--color-alerta` | Beneficios del Club Ahorro+, insignias VIP, estrellas de calificación y avisos promocionales. |
| **Fondo** | Blanco marfil / Cristal | `#F9FAF5` | `--bg-pagina` | Fondo base descansado; tarjetas con cristal esmerilado translúcido `rgba(255,255,255,0.88)`. |
| **Texto** | Verde noche oscuro | `#1E2305` | `--texto-primario` | Tipografía de cuerpo y títulos para garantizar un ratio de contraste 13.2:1 (supera WCAG AA). |

### 3.2. Colores para Estados del Sistema
| Estado | Color y Tono | HEX | Función y Mensaje Visual |
| :--- | :--- | :--- | :--- |
| **Éxito (Success)** | Verde esmeralda | `#20B84B` | Confirmación de producto agregado, pedido aprobado y cambios guardados con éxito. |
| **Error (Danger)** | Rojo carmesí | `#E53E3E` | Validación fallida en formularios, producto agotado o error de autenticación. |
| **Advertencia (Warning)** | Ámbar cálido | `#F59E0B` | Avisos de stock limitado (últimas piezas), sesión por expirar o confirmación crítica. |
| **Información (Info)** | Azul cobalto | `#3B82F6` | Consejos de entrega, horarios de sucursal y notificaciones de seguimiento en camino. |

---

## 4. Tipografía
- **Familia tipográfica principal:** `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif` (0ms de tiempo de bloqueo).
- **Familia tipográfica secundaria:** `"Consolas", "Courier New", monospace` para números de guía, códigos SKU y tickets imprimibles.

| Nivel / Elemento | Tamaño | Peso (Weight) | Interlineado | Aplicación en Pantalla |
| :--- | :--- | :--- | :--- | :--- |
| **H1 (Títulos Principales)** | `1.75rem` (28px) | 800 (ExtraBold) | 1.20 | Encabezados de pantalla, bienvenida y login split. |
| **H2 (Subtítulos / Secciones)** | `1.25rem` (20px) | 800 (ExtraBold) | 1.30 | Títulos de pasillo, modales y resumen de orden. |
| **H3 (Títulos de Tarjeta)** | `0.95rem` (15px) | 700 (Bold) | 1.35 | Nombre comercial de los productos en catálogo. |
| **Texto General (Body)** | `0.88rem` (14px) | 400 (Regular) / 500 (Medium) | 1.45 | Descripciones, instrucciones, inputs y tablas. |
| **Captions / Etiquetas** | `0.75rem` (12px) | 600 (SemiBold) | 1.20 | Categorías mayúsculas, SKU y garantía. |
| **Precios Destacados** | `1.15rem - 1.55rem` | 900 (Black) | 1.10 | Precio de venta resaltado en tarjetas y checkout. |

---

## 5. Componentes de Interfaz (UI)
- **Botones:** Primario con gradiente verde olivo, Secundario naranja para ofertas y confirmaciones, botón rápido de tarjeta y estados disabled.
- **Campos de texto y formularios:** Contenedores blancos de 12px de radio, icono representativo integrado a la izquierda y halo verde lima al enfoque.
- **Tarjetas de producto:** Disposición vertical con imagen 1:1, badge de descuento, botón circular de favoritos, garantía de frescura y botón de adición.
- **Menús y Barras:** Cabecera superior persistente y barra móvil inferior de 5 destinos (`.bottom-nav-bar`).

### 5.1. Espacios para Muestras de Componentes e Iconos
> 🔘 **[ ESPACIO PARA MUESTRAS DE BOTONES ]**  
> *Captura de botones: Primario Verde, Secundario Naranja, Hover y Deshabilitado.*

> 📝 **[ ESPACIO PARA CAMPOS Y FORMULARIOS ]**  
> *Captura de inputs con icono integrado, estado normal, estado de foco y estado con error.*

> 🛍️ **[ ESPACIO PARA TARJETA DE PRODUCTO ]**  
> *Captura de la tarjeta vertical completa con foto, precio, estrellas y botón.*

> 🧭 **[ ESPACIO PARA BARRA Y MENÚS DE NAVEGACIÓN ]**  
> *Captura de la cabecera con buscador y la barra inferior móvil de 5 iconos.*

> ✨ **[ ESPACIO PARA LIBRERÍA DE ICONOS DEL SISTEMA ]**  
> *Muestra gráfica o collage de los iconos vectoriales SVG utilizados: Inicio, Secciones, Favoritos, Canasta, Cuenta, Pasillos de Frutas, Carnes, Lácteos, Panadería, Abarrotes, etc.*

---

## 6. Distribución y Estructura
- **Márgenes y espaciados:** Basado en escala modular de 4px / 8px (`4px`, `8px`, `12px`, `16px`, `24px`, `32px`).
- **Ancho máximo de contenido:** `max-width: 1200px` con centrado automático horizontal (`margin: 0 auto`).
- **Organización de columnas:** 2 columnas en móviles, 3 columnas en tablets y 4-5 columnas en monitores de escritorio.
- **Regla de Glassmorfismo:** `background: rgba(255, 255, 255, 0.88); backdrop-filter: blur(12px); border: 1px solid rgba(67, 76, 15, 0.12); box-shadow: 0 8px 32px rgba(67, 76, 15, 0.08);`.

---

## 7. Imágenes e Iconografía
- **Proporción y estilo de fotografías:** Proporción 1:1 cuadrada fija, fondo blanco o neutro, iluminación homogénea y esquinas con radio de 8px a 12px.
- **Resiliencia y fallback:** Controlador `onerror` en cada imagen para sustituir fotos caídas por una imagen gráfica neutra de respaldo.
- **Estilo de iconos:** Iconos vectoriales en línea (SVG) con caja `24x24`, grosor de trazo de 2px a 2.5px y color heredado (`currentColor`).

> 📸 **[ ESPACIO PARA MUESTRAS DE FOTOGRAFÍAS DE PRODUCTO ]**  
> *Ejemplo de fotografía en proporción 1:1 sobre fondo limpio con su insignia de garantía de frescura.*

---

## 8. Diseño Responsivo
| Dispositivo | Breakpoint | Distribución de Contenido | Comportamiento de Navegación |
| :--- | :--- | :--- | :--- |
| **Celular (Móvil)** | `≤ 600px` | Catálogo a 2 columnas compactas; checkout vertical apilado. | Barra inferior fija de 5 pestañas; cabecera compacta. |
| **Tablet** | `601px - 1024px` | Catálogo a 3 columnas; carrito y checkout en 2 columnas. | Cabecera híbrida con buscador extendido. |
| **Laptop** | `1025px - 1280px` | Catálogo a 4 columnas; checkout en columnas fijas balanceadas. | Menú de navegación superior completo con categorías. |
| **Escritorio (Desktop)** | `≥ 1281px` | Catálogo a 4-5 columnas; login split-screen institucional. | Menú lateral extendido en panel admin y buscador predictivo. |

> 📱 **[ ESPACIO PARA COMPARATIVA RESPONSIVA (MÓVIL VS ESCRITORIO) ]**  
> *Captura comparativa de la pantalla de catálogo en formato teléfono móvil y en pantalla de computadora.*

---

## 9. Accesibilidad y Usabilidad
- **Contraste WCAG 2.1 AA:** 13.2:1 para texto primario sobre fondo claro y 9.8:1 para texto blanco sobre verde olivo.
- **Áreas táctiles mínimas (Touch Targets):** Mínimo físico de `44px × 44px` en todos los controles interactivos.
- **Módulo de Accesibilidad Integrado:** Panel flotante que permite alternar Modo Alto Contraste, Modo Monocromático y Aumento de Fuente (+20%, +40%).
- **Navegación por teclado:** Halo en Verde Lima (`#CAD369`) visible al enfocar cualquier elemento interactivo.

---

## 10. Estados e Interacciones
| Estado | Momento de Activación | Respuesta Visual en SúperFresko | Propiedad CSS Aplicada |
| :--- | :--- | :--- | :--- |
| **Normal / Default** | Elemento en reposo antes de interactuar. | Fondo nítido, sombra baja y bordes esmerilados suaves. | `box-shadow: 0 2px 6px rgba(67,76,15,0.06);` |
| **Hover** | El cursor pasa sobre el elemento. | Elevación sutil hacia arriba y sombra verde acentuada. | `transform: translateY(-2px); box-shadow: ...` |
| **Focus** | Selección por teclado o toque. | Borde verde olivo con halo exterior verde lima. | `outline: none; box-shadow: 0 0 0 3px rgba(202,211,105,0.45);` |
| **Active** | Botón presionado en el instante. | Compresión táctil con reducción leve de escala. | `transform: scale(0.98);` |
| **Disabled** | Acción bloqueada (ej. sin stock). | Tono grisáceo neutro, opacidad reducida y cursor bloqueado. | `background: #E2E8F0; cursor: not-allowed;` |
| **Loading** | Procesamiento de datos o API. | Spinner rotatorio de cristal o animación esqueleto. | `animation: spin 0.8s linear infinite;` |
| **Error** | Dato incorrecto o error en servidor. | Borde rojo carmesí, icono de alerta y mensaje explicativo. | `border-color: #E53E3E; background: #FFF5F5;` |
| **Success** | Acción completada con éxito. | Borde verde esmeralda, palomita y leyenda ¡Listo!. | `border-color: #20B84B; background: #F0FDF4;` |

---

## 11. Principios y Reglas de Diseño (Jakob Nielsen & ISO 9241-11)
| Heurística / Principio | Definición Teórica | Aplicación Concreta en SúperFresko |
| :--- | :--- | :--- |
| **1. Visibilidad del estado** | Mantener informado al usuario con retroalimentación oportuna. | Badge reactivo en carrito, indicador de pedido y mensaje tras pulsar ¡Listo!. |
| **2. Consistencia y estándares** | Seguir las convenciones estándar de comercio electrónico. | Metáfora de canasta, pasillos de abarrotes, iconos universales y cabecera homogénea. |
| **3. Prevención de errores** | Prevenir equivocaciones antes de que se produzcan. | Bloqueo si el stock es 0, selector numérico con mínimo 1 y confirmaciones modales. |
| **4. Reconocimiento vs recuerdo** | Visibilizar opciones para reducir el esfuerzo mental. | Búsqueda predictiva instantánea y acceso a favoritos en 1 toque. |
| **5. Diseño estético y minimalista** | Eliminar distracciones que compitan con la información clave. | Tarjetas limpias (foto, nombre, precio grande, botón) y fondos descansados. |
| **6. Flexibilidad y eficiencia** | Acelerar tareas para clientes novatos y expertos. | Acceso rápido a carrito, reordenamiento con un clic y chips de pasillo. |

---

## 12. Aplicación Real en el Sistema (Evidencias de Pantallas)

> 💻 **[ ESPACIO PARA CAPTURA: CATÁLOGO PRINCIPAL (PRINCIPAL.html) ]**  
> *Pega aquí la captura de tu tienda con el carrusel de ofertas, la rejilla de productos y el buscador.*

> 🛒 **[ ESPACIO PARA CAPTURA: CARRITO Y CHECKOUT (CARRITO.html / CHECKOUT.html) ]**  
> *Pega aquí la captura del carrito con controles de incremento (+/-) y desglose de totales.*

> 📊 **[ ESPACIO PARA CAPTURA: PANEL ADMINISTRATIVO (ADMIN_DASHBOARD.html) ]**  
> *Pega aquí la captura del panel de gestión con indicadores clave y tabla de inventario.*

> 🛵 **[ ESPACIO PARA CAPTURA: VISTA MÓVIL Y REPARTIDOR (REPARTIDOR.html / Móvil) ]**  
> *Pega aquí la captura de la pantalla adaptada a dispositivo móvil o la vista del repartidor.*

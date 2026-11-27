/* ============================================================
   SÚPERFRESKO — Módulo Global de Adaptabilidad y Accesibilidad
   Cumplimiento integral WCAG 2.1 AA / AAA
   Adaptado para discapacidades:
   - Visuales (Ceguera, Baja visión, Daltonismo, Presbicia)
   - Motrices (Dificultades motoras, Temblor, Navegación por teclado)
   - Cognitivas / Mentales (TDAH, Dislexia, Dificultades de memoria y comprensión)
   ============================================================ */

(function() {
    'use strict';

    const STORAGE_KEY = 'sf_accesibilidad_config';

    // Configuración por defecto
    const defaultConfig = {
        tamanoTexto: 'normal',       // 'normal', 'grande', 'extra-grande'
        altoContraste: false,        // boolean
        lecturaFacil: false,         // boolean (dislexia / cognitivo)
        tactilAmpliado: false,       // boolean (motriz)
        resaltarEnlaces: false,      // boolean (visual)
        reducirMovimiento: false     // boolean (cognitivo / vestibular)
    };

    // Cargar config guardada
    function obtenerConfig() {
        try {
            const guardada = localStorage.getItem(STORAGE_KEY);
            return guardada ? Object.assign({}, defaultConfig, JSON.parse(guardada)) : Object.assign({}, defaultConfig);
        } catch(e) {
            return Object.assign({}, defaultConfig);
        }
    }

    // Guardar config
    function guardarConfig(cfg) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
        } catch(e) {}
    }

    // Aplicar estilos a la página actual
    function aplicarConfiguracion(cfg) {
        const root = document.documentElement;

        // 1. Tamaño de texto (Visual)
        root.classList.remove('a11y-text-lg', 'a11y-text-xl');
        if (cfg.tamanoTexto === 'grande') {
            root.classList.add('a11y-text-lg');
        } else if (cfg.tamanoTexto === 'extra-grande') {
            root.classList.add('a11y-text-xl');
        }

        // 2. Alto contraste (Visual)
        if (cfg.altoContraste) {
            root.classList.add('a11y-high-contrast');
        } else {
            root.classList.remove('a11y-high-contrast');
        }

        // 3. Lectura fácil / Dislexia (Cognitiva / Mental)
        if (cfg.lecturaFacil) {
            root.classList.add('a11y-lectura-facil');
        } else {
            root.classList.remove('a11y-lectura-facil');
        }

        // 4. Modo táctil ampliado (Motriz)
        if (cfg.tactilAmpliado) {
            root.classList.add('a11y-tactil-ampliado');
        } else {
            root.classList.remove('a11y-tactil-ampliado');
        }

        // 5. Resaltar enlaces e interactivos (Visual / Cognitivo)
        if (cfg.resaltarEnlaces) {
            root.classList.add('a11y-resaltar-enlaces');
        } else {
            root.classList.remove('a11y-resaltar-enlaces');
        }

        // 6. Reducción de animaciones (Vestibular / Cognitivo)
        if (cfg.reducirMovimiento) {
            root.classList.add('a11y-reducir-movimiento');
        } else {
            root.classList.remove('a11y-reducir-movimiento');
        }

        // Sincronizar controles del modal si está abierto
        actualizarControlesUI(cfg);
    }

    // Actualizar estados visuales de los botones en el modal
    function actualizarControlesUI(cfg) {
        const modal = document.getElementById('a11yModal');
        if (!modal) return;

        // Botones de tamaño de texto
        const btnsText = modal.querySelectorAll('[data-a11y-text]');
        btnsText.forEach(btn => {
            const val = btn.getAttribute('data-a11y-text');
            const activo = val === cfg.tamanoTexto;
            btn.classList.toggle('activo', activo);
            btn.setAttribute('aria-pressed', activo.toString());
        });

        // Switches booleanos
        const switchIds = {
            'a11yToggleContraste': cfg.altoContraste,
            'a11yToggleLectura': cfg.lecturaFacil,
            'a11yToggleTactil': cfg.tactilAmpliado,
            'a11yToggleEnlaces': cfg.resaltarEnlaces,
            'a11yToggleMovimiento': cfg.reducirMovimiento
        };

        for (const [id, activo] of Object.entries(switchIds)) {
            const el = document.getElementById(id);
            if (el) {
                el.checked = !!activo;
                el.setAttribute('aria-checked', (!!activo).toString());
            }
        }
    }

    // Crear el widget flotante y el modal accesible en el DOM
    function inyectarWidgetAccesibilidad() {
        if (document.getElementById('a11yFloatingBtn')) return;

        // Botón flotante accesible
        const btn = document.createElement('button');
        btn.id = 'a11yFloatingBtn';
        btn.type = 'button';
        btn.className = 'a11y-floating-trigger';
        btn.setAttribute('aria-label', 'Abrir menú de accesibilidad y adaptación');
        btn.setAttribute('title', 'Accesibilidad y Adaptabilidad (Alt + A)');
        btn.innerHTML = `
            <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="4" r="2"></circle>
                <path d="M19 13v-2c-1.54.02-3.09-.75-4.07-1.83l-1.29-1.43c-.17-.19-.38-.34-.61-.45-.01 0-.01 0-.02-.01H11c-.35 0-.68.14-.92.39L6.5 11.23c-.38.39-.5 1-.27 1.48.24.49.77.79 1.3.79H10v7c0 .55.45 1 1 1s1-.45 1-1v-5h2v5c0 .55.45 1 1 1s1-.45 1-1v-7h1.54c.73 0 1.41.38 1.78.99l.68 1.12z"></path>
            </svg>
            <span class="a11y-btn-text">Accesibilidad</span>
        `;

        const triggerSlots = Array.from(document.querySelectorAll('.header-action-placeholder'));
        let activeTriggerSlot = null;
        const isElementVisible = function(element) {
            return element.getClientRects().length > 0 &&
                window.getComputedStyle(element).visibility !== 'hidden';
        };
        const placeAccessibilityTrigger = function() {
            if (activeTriggerSlot && isElementVisible(btn)) return;

            if (activeTriggerSlot) {
                btn.replaceWith(activeTriggerSlot);
                activeTriggerSlot = null;
            }

            const visibleSlot = triggerSlots.find(isElementVisible);
            if (visibleSlot) {
                visibleSlot.replaceWith(btn);
                activeTriggerSlot = visibleSlot;
                btn.classList.add('a11y-header-trigger');
                return;
            }

            btn.classList.remove('a11y-header-trigger');
            if (btn.parentElement !== document.body) {
                document.body.appendChild(btn);
            }
        };

        // Modal de configuración de accesibilidad
        const modal = document.createElement('div');
        modal.id = 'a11yModal';
        modal.className = 'a11y-modal-backdrop';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.setAttribute('aria-labelledby', 'a11yModalTitle');
        modal.style.display = 'none';

        modal.innerHTML = `
            <div class="a11y-modal-card" role="document">
                <div class="a11y-modal-header">
                    <div class="a11y-header-title-wrap">
                        <svg viewBox="0 0 24 24" aria-hidden="true" class="a11y-header-icon">
                            <circle cx="12" cy="4" r="2"></circle>
                            <path d="M19 13v-2c-1.54.02-3.09-.75-4.07-1.83l-1.29-1.43c-.17-.19-.38-.34-.61-.45-.01 0-.01 0-.02-.01H11c-.35 0-.68.14-.92.39L6.5 11.23c-.38.39-.5 1-.27 1.48.24.49.77.79 1.3.79H10v7c0 .55.45 1 1 1s1-.45 1-1v-5h2v5c0 .55.45 1 1 1s1-.45 1-1v-7h1.54c.73 0 1.41.38 1.78.99l.68 1.12z"></path>
                        </svg>
                        <div>
                            <h2 id="a11yModalTitle" class="a11y-title">Adaptabilidad y Accesibilidad</h2>
                            <p class="a11y-subtitle">Ajustes para personas con discapacidad visual, motriz o cognitiva</p>
                        </div>
                    </div>
                    <button type="button" class="a11y-close-btn" id="a11yCloseBtn" aria-label="Cerrar panel de accesibilidad">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                    </button>
                </div>

                <div class="a11y-modal-body">
                    
                    <!-- Asistencia por voz (TTS) -->
                    <div class="a11y-option-group voice-group">
                        <div class="a11y-option-info">
                            <span class="a11y-option-name">Lectura de Pantalla en Voz Alta</span>
                            <span class="a11y-option-desc">Escucha el contenido principal o instrucciones de la página</span>
                        </div>
                        <div class="a11y-tts-controls">
                            <button type="button" class="a11y-btn-action" id="a11yBtnLeer">
                                <svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>
                                <span>Leer en voz alta</span>
                            </button>
                            <button type="button" class="a11y-btn-action secondary" id="a11yBtnDetenerVoz" style="display:none;">
                                <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12"></rect></svg>
                                <span>Pausar</span>
                            </button>
                        </div>
                    </div>

                    <!-- Discapacidad Visual -->
                    <div class="a11y-section-title">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                        <span>Visión y Legibilidad</span>
                    </div>

                    <!-- Tamaño de texto -->
                    <div class="a11y-option-group">
                        <div class="a11y-option-info">
                            <span class="a11y-option-name">Tamaño del Texto</span>
                            <span class="a11y-option-desc">Aumenta el tamaño de la tipografía para facilitar lectura</span>
                        </div>
                        <div class="a11y-segmented-control" role="group" aria-label="Seleccionar tamaño de letra">
                            <button type="button" data-a11y-text="normal" class="a11y-segment-btn">A (Normal)</button>
                            <button type="button" data-a11y-text="grande" class="a11y-segment-btn">A+ (Grande)</button>
                            <button type="button" data-a11y-text="extra-grande" class="a11y-segment-btn">A++ (Máximo)</button>
                        </div>
                    </div>

                    <!-- Alto contraste -->
                    <div class="a11y-option-group">
                        <div class="a11y-option-info">
                            <label for="a11yToggleContraste" class="a11y-option-name">Modo Alto Contraste</label>
                            <span class="a11y-option-desc">Fondo oscuro con textos y bordes de alta visibilidad (WCAG AAA)</span>
                        </div>
                        <label class="a11y-switch">
                            <input type="checkbox" id="a11yToggleContraste">
                            <span class="a11y-slider"></span>
                        </label>
                    </div>

                    <!-- Resaltar enlaces -->
                    <div class="a11y-option-group">
                        <div class="a11y-option-info">
                            <label for="a11yToggleEnlaces" class="a11y-option-name">Resaltar Enlaces y Botones</label>
                            <span class="a11y-option-desc">Bordes gruesos y subrayados para ubicar botones fácilmente</span>
                        </div>
                        <label class="a11y-switch">
                            <input type="checkbox" id="a11yToggleEnlaces">
                            <span class="a11y-slider"></span>
                        </label>
                    </div>

                    <!-- Discapacidad Cognitiva / Mental -->
                    <div class="a11y-section-title">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm1 14h-2v-2h2zm0-4h-2V7h2z"></path></svg>
                        <span>Cognitivo, TDAH y Dislexia</span>
                    </div>

                    <!-- Lectura fácil / Dislexia -->
                    <div class="a11y-option-group">
                        <div class="a11y-option-info">
                            <label for="a11yToggleLectura" class="a11y-option-name">Fuente de Lectura Fácil</label>
                            <span class="a11y-option-desc">Mayor espaciado entre letras y líneas para evitar confusión</span>
                        </div>
                        <label class="a11y-switch">
                            <input type="checkbox" id="a11yToggleLectura">
                            <span class="a11y-slider"></span>
                        </label>
                    </div>

                    <!-- Reducir movimiento -->
                    <div class="a11y-option-group">
                        <div class="a11y-option-info">
                            <label for="a11yToggleMovimiento" class="a11y-option-name">Pausar Animaciones</label>
                            <span class="a11y-option-desc">Elimina transiciones y efectos para reducir distracciones</span>
                        </div>
                        <label class="a11y-switch">
                            <input type="checkbox" id="a11yToggleMovimiento">
                            <span class="a11y-slider"></span>
                        </label>
                    </div>

                    <!-- Discapacidad Motriz -->
                    <div class="a11y-section-title">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
                        <span>Movilidad y Motricidad</span>
                    </div>

                    <!-- Táctil ampliado -->
                    <div class="a11y-option-group">
                        <div class="a11y-option-info">
                            <label for="a11yToggleTactil" class="a11y-option-name">Botones e Inputs Ampliados</label>
                            <span class="a11y-option-desc">Área de toque de más de 52px para pulsar con menor precisión</span>
                        </div>
                        <label class="a11y-switch">
                            <input type="checkbox" id="a11yToggleTactil">
                            <span class="a11y-slider"></span>
                        </label>
                    </div>

                </div>

                <div class="a11y-modal-footer">
                    <button type="button" class="a11y-btn-reset" id="a11yBtnRestablecer">
                        Restablecer Predeterminados
                    </button>
                    <button type="button" class="a11y-btn-save" id="a11yBtnListo">
                        Listo
                    </button>
                </div>
            </div>
        `;

        placeAccessibilityTrigger();
        document.body.appendChild(modal);
        window.addEventListener('resize', placeAccessibilityTrigger);

        // Eventos
        btn.addEventListener('click', abrirModalA11y);
        document.getElementById('a11yCloseBtn').addEventListener('click', cerrarModalA11y);
        document.getElementById('a11yBtnListo').addEventListener('click', cerrarModalA11y);

        // Cerrar con Escape o clic fuera
        modal.addEventListener('click', function(e) {
            if (e.target === modal) cerrarModalA11y();
        });
        document.addEventListener('keydown', function(e) {
            if (e.key === 'Escape' && modal.style.display !== 'none') {
                cerrarModalA11y();
            }
            // Atajo Alt + A
            if (e.altKey && (e.key === 'a' || e.key === 'A')) {
                e.preventDefault();
                modal.style.display === 'none' ? abrirModalA11y() : cerrarModalA11y();
            }
        });

        // Configurar botones de tamaño de texto
        modal.querySelectorAll('[data-a11y-text]').forEach(b => {
            b.addEventListener('click', function() {
                const cfg = obtenerConfig();
                cfg.tamanoTexto = this.getAttribute('data-a11y-text');
                guardarConfig(cfg);
                aplicarConfiguracion(cfg);
                anunciarA11y('Tamaño de texto cambiado a ' + cfg.tamanoTexto);
            });
        });

        // Configurar switches
        const switchMap = [
            { id: 'a11yToggleContraste', key: 'altoContraste', msg: 'Alto contraste' },
            { id: 'a11yToggleLectura', key: 'lecturaFacil', msg: 'Fuente de lectura fácil' },
            { id: 'a11yToggleTactil', key: 'tactilAmpliado', msg: 'Botones ampliados' },
            { id: 'a11yToggleEnlaces', key: 'resaltarEnlaces', msg: 'Resaltado de enlaces' },
            { id: 'a11yToggleMovimiento', key: 'reducirMovimiento', msg: 'Pausa de animaciones' }
        ];

        switchMap.forEach(item => {
            const el = document.getElementById(item.id);
            if (el) {
                el.addEventListener('change', function() {
                    const cfg = obtenerConfig();
                    cfg[item.key] = this.checked;
                    guardarConfig(cfg);
                    aplicarConfiguracion(cfg);
                    anunciarA11y(item.msg + (this.checked ? ' activado' : ' desactivado'));
                });
            }
        });

        // Restablecer
        document.getElementById('a11yBtnRestablecer').addEventListener('click', function() {
            const cfg = Object.assign({}, defaultConfig);
            guardarConfig(cfg);
            aplicarConfiguracion(cfg);
            anunciarA11y('Se han restablecido los ajustes de accesibilidad a los valores predeterminados');
        });

        // Lector TTS en voz alta
        const btnLeer = document.getElementById('a11yBtnLeer');
        const btnDetener = document.getElementById('a11yBtnDetenerVoz');
        if (btnLeer && 'speechSynthesis' in window) {
            btnLeer.addEventListener('click', function() {
                leerPantallaEnVozAlta(btnLeer, btnDetener);
            });
            btnDetener.addEventListener('click', function() {
                window.speechSynthesis.cancel();
                btnLeer.style.display = 'inline-flex';
                btnDetener.style.display = 'none';
            });
        }
    }

    // Función TTS nativa
    function leerPantallaEnVozAlta(btnPlay, btnStop) {
        if (!('speechSynthesis' in window)) {
            alert('Tu navegador no soporta síntesis de voz nativa.');
            return;
        }

        window.speechSynthesis.cancel();

        // Extraer texto relevante
        let texto = '';
        const main = document.querySelector('main') || document.body;
        const titulos = main.querySelectorAll('h1, h2, h3, p, label');
        titulos.forEach(el => {
            const t = el.innerText ? el.innerText.trim() : '';
            if (t && t.length > 2) texto += t + '. ';
        });

        if (!texto) texto = document.title;

        const utterance = new SpeechSynthesisUtterance(texto.slice(0, 1500));
        utterance.lang = 'es-MX';
        utterance.rate = 0.95; // Un poco más pausado para personas con dificultad cognitiva

        utterance.onstart = function() {
            btnPlay.style.display = 'none';
            btnStop.style.display = 'inline-flex';
        };

        utterance.onend = function() {
            btnPlay.style.display = 'inline-flex';
            btnStop.style.display = 'none';
        };

        utterance.onerror = function() {
            btnPlay.style.display = 'inline-flex';
            btnStop.style.display = 'none';
        };

        window.speechSynthesis.speak(utterance);
    }

    function abrirModalA11y() {
        const modal = document.getElementById('a11yModal');
        if (modal) {
            modal.style.display = 'flex';
            actualizarControlesUI(obtenerConfig());
            const closeBtn = document.getElementById('a11yCloseBtn');
            if (closeBtn) closeBtn.focus();
        }
    }

    function cerrarModalA11y() {
        const modal = document.getElementById('a11yModal');
        if (modal) {
            modal.style.display = 'none';
            const trigger = document.getElementById('a11yFloatingBtn');
            if (trigger) trigger.focus();
        }
    }

    // Región en vivo para lectores de pantalla
    function anunciarA11y(mensaje) {
        let live = document.getElementById('a11yLiveRegion');
        if (!live) {
            live = document.createElement('div');
            live.id = 'a11yLiveRegion';
            live.className = 'sr-only';
            live.setAttribute('aria-live', 'polite');
            live.setAttribute('aria-atomic', 'true');
            document.body.appendChild(live);
        }
        live.textContent = '';
        setTimeout(() => { live.textContent = mensaje; }, 50);
    }

    // Inicializar al cargar
    document.addEventListener('DOMContentLoaded', function() {
        const cfg = obtenerConfig();
        inyectarWidgetAccesibilidad();
        aplicarConfiguracion(cfg);
    });

    // Exponer API global ligera
    window.SuperFreskoA11y = {
        obtenerConfig,
        guardarConfig,
        aplicarConfiguracion,
        abrirModal: abrirModalA11y,
        cerrarModal: cerrarModalA11y,
        anunciar: anunciarA11y
    };

})();

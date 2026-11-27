// ==========================================================
// Base de Datos Local en Memoria (LocalStorage)
// ==========================================================
const STORAGE_KEY = "supermercado_usuarios";

function obtenerUsuariosRegistrados() {
    const defaultUsers = [
        { nombre: "Carlos Mendoza", email: "demo@correo.com", password: "Password123" }
    ];
    try {
        const data = localStorage.getItem(STORAGE_KEY);
        if (!data) {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(defaultUsers));
            return defaultUsers;
        }
        const parsed = JSON.parse(data);
        return Array.isArray(parsed) ? parsed : defaultUsers;
    } catch (e) {
        console.warn("Restableciendo lista de usuarios tras error en storage", e);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(defaultUsers));
        return defaultUsers;
    }
}

function guardarNuevoUsuario(usuario) {
    const usuarios = obtenerUsuariosRegistrados();
    usuarios.push(usuario);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(usuarios));
}

// Iconos SVG limpios para estados (sin emojis)
const SVG_ICONS = {
    check: `<svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"></polyline></svg>`,
    alert: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>`,
    eyeOpen: `<svg viewBox="0 0 24 24"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"></path><circle cx="12" cy="12" r="3"></circle></svg>`,
    eyeSlash: `<svg viewBox="0 0 24 24"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"></path><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"></path><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"></path><line x1="2" y1="2" x2="22" y2="22"></line></svg>`
};

document.addEventListener("DOMContentLoaded", () => {
    // Si ya hay un usuario con sesión activa en este navegador, mantener la sesión y entrar directo a la tienda
    try {
        const urlParams = new URLSearchParams(window.location.search);
        const sesionActiva = JSON.parse(localStorage.getItem("usuario_activo") || "null");
        if (!urlParams.has("logout") && sesionActiva && sesionActiva.email && sesionActiva.rol !== "admin") {
            window.location.replace("PRINCIPAL.html");
            return;
        }
    } catch (e) {}
    const mainCard = document.getElementById("mainCard");
    const tabLogin = document.getElementById("tabLogin");
    const tabRegister = document.getElementById("tabRegister");
    const loginForm = document.getElementById("loginForm");
    const registerForm = document.getElementById("registerForm");
    const dashboardView = document.getElementById("dashboardView");
    const tabsContainer = document.getElementById("tabsContainer");
    const alertBox = document.getElementById("alertBox");
    const tituloPrincipal = document.getElementById("tituloPrincipal");
    const subtituloPrincipal = document.getElementById("subtituloPrincipal");

    // Inputs de Login
    const loginEmail = document.getElementById("loginEmail");
    const loginPassword = document.getElementById("loginPassword");
    const btnLogin = document.getElementById("btnLogin");
    const profileModal = document.getElementById("profileModal");
    const profileForm = document.getElementById("profileForm");
    let usuarioPendientePerfil = null;

    // Inputs de Registro
    const regNombre = document.getElementById("regNombre");
    const regEmail = document.getElementById("regEmail");
    const regPassword = document.getElementById("regPassword");
    const regConfirmPassword = document.getElementById("regConfirmPassword");
    const btnRegister = document.getElementById("btnRegister");

    // Medidor de contraseña
    const meterBar = document.getElementById("meterBar");
    const meterText = document.getElementById("meterText");
    const meterPercent = document.getElementById("meterPercent");

    // Elementos de Recuperación de Contraseña
    const recoverForm = document.getElementById("recoverForm");
    const recoverStep1 = document.getElementById("recoverStep1");
    const recoverStep2 = document.getElementById("recoverStep2");
    const recoverStep3 = document.getElementById("recoverStep3");
    const recoverEmail = document.getElementById("recoverEmail");
    const recoverSentMessage = document.getElementById("recoverSentMessage");
    const btnValidarOTP = document.getElementById("btnValidarOTP");
    const btnReenviarCodigo = document.getElementById("btnReenviarCodigo");
    const otpError = document.getElementById("otpError");
    const otpBoxes = [
        document.getElementById("otp1"),
        document.getElementById("otp2"),
        document.getElementById("otp3"),
        document.getElementById("otp4"),
        document.getElementById("otp5"),
        document.getElementById("otp6")
    ];

    const recoverNewPassword = document.getElementById("recoverNewPassword");
    const recoverConfirmPassword = document.getElementById("recoverConfirmPassword");
    const btnVerificarCuenta = document.getElementById("btnVerificarCuenta");
    const btnGuardarNuevaPassword = document.getElementById("btnGuardarNuevaPassword");
    const recoverMeterBar = document.getElementById("recoverMeterBar");
    const recoverMeterText = document.getElementById("recoverMeterText");
    const recoverMeterPercent = document.getElementById("recoverMeterPercent");
    const recoverUserNoticeText = document.getElementById("recoverUserNoticeText");

    let usuarioEnRecuperacion = null;
    let tokenRecuperacion = null;

    // Botón de Cerrar Sesión
    const btnLogout = document.getElementById("btnLogout");

    function tieneDatosEntrega(datos) {
        return Boolean(datos && [datos.calle, datos.colonia, datos.cp, datos.ciudad, datos.telefono]
            .every(valor => typeof valor === "string" && valor.trim()));
    }

    function abrirFormularioPerfil(usuario) {
        usuarioPendientePerfil = usuario;
        const datos = usuario.datos_entrega || {};
        document.getElementById("profileName").value = usuario.nombre || "";
        document.getElementById("profilePhone").value = datos.telefono || "";
        document.getElementById("profileStreet").value = datos.calle || "";
        document.getElementById("profileColony").value = datos.colonia || "";
        document.getElementById("profilePostalCode").value = datos.cp || "";
        document.getElementById("profileCity").value = datos.ciudad || "";
        document.getElementById("profileReferences").value = datos.referencias || "";
        profileModal.hidden = false;
        profileModal.classList.add("open");
        document.body.classList.add("profile-modal-open");
        document.getElementById("profileName").focus();
    }

    // ==========================================================
    // Alternar Pestañas Dinámicas
    // ==========================================================
    const loginCart = document.querySelector(".login-hero-showcase svg.login-cart-animation");

    function animarCarritoLogin() {
        if (!loginCart || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        loginCart.style.animation = "none";
        void loginCart.getBoundingClientRect();
        loginCart.style.animation = "";
    }

    window.cambiarPestana = function (modo) {
        limpiarErrores();
        ocultarAlerta();

        if (modo === "login") {
            animarCarritoLogin();
            tabLogin.classList.add("active");
            tabRegister.classList.remove("active");
            loginForm.classList.remove("d-none");
            registerForm.classList.add("d-none");
            if (recoverForm) recoverForm.classList.add("d-none");
            if (tabsContainer) tabsContainer.classList.remove("d-none");
            if (tituloPrincipal) tituloPrincipal.textContent = "¡Tu súper fresco te espera!";
            if (subtituloPrincipal) subtituloPrincipal.textContent = "Inicia sesión y disfruta productos frescos y beneficios.";
        } else if (modo === "register") {
            tabRegister.classList.add("active");
            tabLogin.classList.remove("active");
            registerForm.classList.remove("d-none");
            loginForm.classList.add("d-none");
            if (recoverForm) recoverForm.classList.add("d-none");
            if (tabsContainer) tabsContainer.classList.remove("d-none");
            if (tituloPrincipal) tituloPrincipal.textContent = "Crea tu cuenta SúperFresko";
            if (subtituloPrincipal) subtituloPrincipal.textContent = "Crea tu cuenta y activa Club por separado para recibir puntos y promociones.";
        } else if (modo === "recuperar") {
            tabLogin.classList.remove("active");
            tabRegister.classList.remove("active");
            loginForm.classList.add("d-none");
            registerForm.classList.add("d-none");
            if (recoverForm) {
                recoverForm.classList.remove("d-none");
                recoverStep1.classList.remove("d-none");
                recoverStep2.classList.add("d-none");
                if (recoverStep3) recoverStep3.classList.add("d-none");
                recoverEmail.value = loginEmail.value.trim();
                recoverNewPassword.value = "";
                recoverConfirmPassword.value = "";
                otpBoxes.forEach(b => { if (b) b.value = ""; });
                if (recoverMeterBar) {
                    recoverMeterBar.style.width = "0%";
                    recoverMeterPercent.textContent = "0%";
                }
            }
            if (tabsContainer) tabsContainer.classList.add("d-none");
            if (tituloPrincipal) tituloPrincipal.textContent = "Recuperar Contraseña";
            if (subtituloPrincipal) subtituloPrincipal.textContent = "Ingresa tu correo para restablecer tu contraseña de acceso";
            if (recoverEmail) setTimeout(() => recoverEmail.focus(), 100);
        }
    };

    // Vincular clics en pestañas directamente
    if (tabLogin) tabLogin.addEventListener("click", () => cambiarPestana("login"));
    if (tabRegister) tabRegister.addEventListener("click", () => cambiarPestana("register"));
    const btnIrRecuperar = document.getElementById("btnIrRecuperar");
    if (btnIrRecuperar) btnIrRecuperar.addEventListener("click", () => cambiarPestana("recuperar"));

    // ==========================================================
    // Alternar Visibilidad de Contraseñas (Con Iconos SVG)
    // ==========================================================
    window.toggleVisibilidadPassword = function (inputId, btn) {
        const input = document.getElementById(inputId);
        if (input.type === "password") {
            input.type = "text";
            btn.innerHTML = SVG_ICONS.eyeSlash;
        } else {
            input.type = "password";
            btn.innerHTML = SVG_ICONS.eyeOpen;
        }
    };

    // ==========================================================
    // Medidor Dinámico de Fortaleza de Contraseña en Vivo
    // ==========================================================
    regPassword.addEventListener("input", () => {
        const val = regPassword.value;
        let puntaje = 0;

        if (val.length >= 8) puntaje += 35;
        if (/[A-Z]/.test(val)) puntaje += 20;
        if (/[a-z]/.test(val)) puntaje += 15;
        if (/[0-9]/.test(val)) puntaje += 20;
        if (/[^A-Za-z0-9]/.test(val)) puntaje += 10;

        if (val.length === 0) {
            meterBar.style.width = "0%";
            meterBar.style.backgroundColor = "#e2e8e2";
            meterText.textContent = "Seguridad requerida";
            meterText.style.color = "var(--texto-secundario)";
            meterPercent.textContent = "0%";
            return;
        }

        meterBar.style.width = `${puntaje}%`;
        meterPercent.textContent = `${puntaje}%`;

        if (puntaje < 50) {
            meterBar.style.backgroundColor = "var(--rojo-error)";
            meterText.textContent = "Débil (requiere 8+ car., letras y números)";
            meterText.style.color = "var(--rojo-error)";
        } else if (puntaje < 80) {
            meterBar.style.backgroundColor = "var(--naranja)";
            meterText.textContent = "Buena seguridad";
            meterText.style.color = "var(--naranja)";
        } else {
            meterBar.style.backgroundColor = "var(--verde-principal)";
            meterText.textContent = "Excelente nivel de seguridad";
            meterText.style.color = "var(--verde-principal)";
        }
    });

    // Limpieza de error en tiempo real al escribir
    [loginEmail, loginPassword, regNombre, regEmail, regPassword, regConfirmPassword].forEach(input => {
        if (!input) return;
        input.addEventListener("input", () => {
            if (input.classList.contains("is-invalid")) {
                input.classList.remove("is-invalid");
                const errSpan = document.getElementById(`${input.id}Error`);
                if (errSpan) errSpan.textContent = "";
            }
        });
    });

    // ==========================================================
    // Validaciones Auxiliares
    // ==========================================================
    function esEmailValido(email) {
        const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return regex.test(email);
    }

    function esPasswordSeguro(password) {
        return password.length >= 8 && /[A-Za-z]/.test(password) && /[0-9]/.test(password);
    }

    function marcarError(inputElement, errorElementId, mensaje) {
        inputElement.classList.add("is-invalid");
        const span = document.getElementById(errorElementId);
        if (span) span.textContent = mensaje;
    }

    function sacudirTarjeta() {
        mainCard.classList.remove("shake-animation");
        void mainCard.offsetWidth; // Trigger reflow
        mainCard.classList.add("shake-animation");
    }

    function limpiarErrores() {
        document.querySelectorAll(".is-invalid").forEach(el => el.classList.remove("is-invalid"));
        document.querySelectorAll(".field-error").forEach(el => el.textContent = "");
    }

    function mostrarAlerta(mensaje, esExito = false) {
        alertBox.className = `alert ${esExito ? "alert-success" : "alert-danger"}`;
        const textoAlerta = document.createElement("span");
        textoAlerta.textContent = mensaje;
        alertBox.replaceChildren(textoAlerta);
        alertBox.classList.remove("d-none");
    }

    function ocultarAlerta() {
        alertBox.className = "alert d-none";
        alertBox.innerHTML = "";
    }

    function setBotonCargando(btn, cargando, textoOriginal) {
        const textoSpan = btn.querySelector(".btn-text");
        const spinner = btn.querySelector(".spinner");
        const icono = btn.querySelector("svg");

        btn.disabled = cargando;
        if (cargando) {
            textoSpan.textContent = "Procesando...";
            if (icono) icono.classList.add("d-none");
            if (spinner) spinner.classList.remove("d-none");
        } else {
            textoSpan.textContent = textoOriginal;
            if (icono) icono.classList.remove("d-none");
            if (spinner) spinner.classList.add("d-none");
        }
    }

    // ==========================================================
    // Envío del Formulario de Inicio de Sesión
    // ==========================================================
    loginForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        limpiarErrores();
        ocultarAlerta();

        const email = loginEmail.value.trim().toLowerCase();
        const password = loginPassword.value;

        let hayError = false;

        if (!email) {
            marcarError(loginEmail, "loginEmailError", "Ingresa tu correo electrónico.");
            hayError = true;
        } else if (!esEmailValido(email)) {
            marcarError(loginEmail, "loginEmailError", "Formato de correo no válido.");
            hayError = true;
        }

        if (!password) {
            marcarError(loginPassword, "loginPasswordError", "Ingresa tu contraseña.");
            hayError = true;
        }

        if (hayError) {
            sacudirTarjeta();
            return;
        }

        setBotonCargando(btnLogin, true, "Ingresar a mi Cuenta");

        setTimeout(async () => {
            setBotonCargando(btnLogin, false, "Ingresar a mi Cuenta");

            let usuarioEncontrado = null;
            try {
                const resAuth = await SF_API.loginUsuario(email, password);
                if (resAuth && resAuth.usuario) {
                    usuarioEncontrado = resAuth.usuario;
                }
            } catch (errApi) {
                mostrarAlerta(`No se pudo validar la cuenta en la base de datos. ${errApi.message}`);
                return;
            }

            if (usuarioEncontrado) {
                localStorage.setItem("usuario_activo", JSON.stringify(usuarioEncontrado));
                sessionStorage.setItem("usuario_activo", JSON.stringify(usuarioEncontrado));

                // Las listas locales pertenecen a la cuenta activa; limpiar bases
                // heredadas evita que una cuenta vea datos de una sesion anterior.
                localStorage.removeItem("sf_cart_items");
                localStorage.removeItem("sf_cart_count");
                localStorage.removeItem("sf_cart_total");
                localStorage.removeItem("sf_cart_initialized");
                localStorage.removeItem("sf_favoritos_items");

                if (usuarioEncontrado.rol === "admin") {
                    mostrarAlerta("Acceso de administrador detectado. Redirigiendo al panel...", true);
                    setTimeout(async () => { window.location.href = "ADMIN_DASHBOARD.html"; }, 700);
                } else if (tieneDatosEntrega(usuarioEncontrado.datos_entrega)) {
                    localStorage.setItem("datos_entrega", JSON.stringify(usuarioEncontrado.datos_entrega));
                    window.location.href = "PRINCIPAL.html";
                } else {
                    mostrarAlerta("Completa tu perfil y domicilio para continuar.", true);
                    abrirFormularioPerfil(usuarioEncontrado);
                }
            } else {
                sacudirTarjeta();
                mostrarAlerta("Credenciales incorrectas. Verifica tu correo y contraseña.");
                marcarError(loginPassword, "loginPasswordError", "Contraseña o usuario no coinciden.");
            }
        }, 550);
    });

    profileForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!usuarioPendientePerfil) {
            try {
                usuarioPendientePerfil = JSON.parse(localStorage.getItem("usuario_activo") || "{}");
            } catch(e) {}
        }
        if (!usuarioPendientePerfil || !usuarioPendientePerfil.email) {
            mostrarAlerta("Sesión no detectada. Por favor ingresa tus credenciales nuevamente.");
            return;
        }

        profileForm.querySelectorAll("[required]").forEach(campo => {
            campo.value = campo.value.trim();
        });
        if (!profileForm.reportValidity()) return;

        const nombre = document.getElementById("profileName").value.trim();
        const telefono = document.getElementById("profilePhone").value.trim();
        const calle = document.getElementById("profileStreet").value.trim();
        const colonia = document.getElementById("profileColony").value.trim();
        const cp = document.getElementById("profilePostalCode").value.trim();
        const ciudad = document.getElementById("profileCity").value.trim() || "Toluca";
        const referencias = document.getElementById("profileReferences").value.trim();

        const datosEntrega = { calle, colonia, cp, ciudad, telefono, referencias };

        // Guardar primero en MySQL; no confirmar el perfil si falla la persistencia.
        try {
            await SF_API.actualizarPerfilUsuario({
                email: usuarioPendientePerfil.email,
                nombre,
                telefono
            });
            await SF_API.guardarDireccionUsuario({
                email: usuarioPendientePerfil.email,
                calle,
                colonia,
                cp,
                ciudad,
                telefono,
                referencias
            });
        } catch (errApi) {
            console.error("Error al guardar perfil en MySQL:", errApi);
            mostrarAlerta(`No se pudieron guardar el perfil y la dirección en la base de datos. ${errApi.message}`);
            return;
        }

        // Mantener una copia de sesión local después de confirmar el guardado en MySQL.
        const usuarioActualizado = {
            ...usuarioPendientePerfil,
            nombre,
            telefono,
            datos_entrega: datosEntrega,
            necesita_datos_entrega: false
        };
        localStorage.setItem("usuario_activo", JSON.stringify(usuarioActualizado));
        sessionStorage.setItem("usuario_activo", JSON.stringify(usuarioActualizado));
        localStorage.setItem("datos_entrega", JSON.stringify(datosEntrega));

        try {
            const usuarios = obtenerUsuariosRegistrados();
            const idx = usuarios.findIndex(u => u.email === usuarioPendientePerfil.email);
            if (idx >= 0) {
                usuarios[idx] = usuarioActualizado;
            } else {
                usuarios.push(usuarioActualizado);
            }
            localStorage.setItem(STORAGE_KEY, JSON.stringify(usuarios));
        } catch(e) {}

        profileModal.classList.remove("open");
        profileModal.hidden = true;
        document.body.classList.remove("profile-modal-open");
        mostrarAlerta("Perfil y dirección guardados con éxito en MySQL. Redirigiendo...", true);
        setTimeout(() => { window.location.href = "PRINCIPAL.html"; }, 700);
    });

    // ==========================================================
    // Envío del Formulario de Registro
    // ==========================================================
    registerForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        limpiarErrores();
        ocultarAlerta();

        const nombre = regNombre.value.trim();
        const email = regEmail.value.trim().toLowerCase();
        const password = regPassword.value;
        const confirmPassword = regConfirmPassword.value;

        let hayError = false;

        if (!nombre) {
            marcarError(regNombre, "regNombreError", "Ingresa tu nombre completo.");
            hayError = true;
        }

        if (!email) {
            marcarError(regEmail, "regEmailError", "Ingresa un correo electrónico.");
            hayError = true;
        } else if (!esEmailValido(email)) {
            marcarError(regEmail, "regEmailError", "Formato de correo no válido.");
            hayError = true;
        }

        if (!password) {
            marcarError(regPassword, "regPasswordError", "Ingresa una contraseña.");
            hayError = true;
        } else if (!esPasswordSeguro(password)) {
            marcarError(regPassword, "regPasswordError", "Mínimo 8 caracteres, al menos una letra y un número.");
            hayError = true;
        }

        if (!confirmPassword) {
            marcarError(regConfirmPassword, "regConfirmPasswordError", "Confirma tu contraseña.");
            hayError = true;
        } else if (password !== confirmPassword) {
            marcarError(regConfirmPassword, "regConfirmPasswordError", "Las contraseñas no coinciden.");
            hayError = true;
        }

        if (hayError) {
            sacudirTarjeta();
            return;
        }

        setBotonCargando(btnRegister, true, "Crear Cuenta SúperFresko");

        setTimeout(async () => {
            setBotonCargando(btnRegister, false, "Crear Cuenta SúperFresko");

            // Guardar usuario y domicilio en base de datos MySQL (3FN)
            const telVal = (document.getElementById("regTelefono")?.value || "").trim();
            const calleVal = (document.getElementById("regCalle")?.value || "").trim();
            const colVal = (document.getElementById("regColonia")?.value || "").trim();
            const cpVal = (document.getElementById("regCP")?.value || "").trim();

            const datosRegistro = {
                nombre,
                email,
                password,
                telefono: telVal || null,
                rol: "cliente"
            };

            if (calleVal && colVal && cpVal) {
                datosRegistro.calle = calleVal;
                datosRegistro.colonia = colVal;
                datosRegistro.cp = cpVal;
                datosRegistro.ciudad = "Toluca";
                datosRegistro.telefono = telVal || "7225550192";
            }

            try {
                await SF_API.registrarUsuario(datosRegistro);
            } catch (errApi) {
                console.error("No se pudo registrar el usuario en MySQL:", errApi);
                mostrarAlerta(errApi.message || "No se pudo registrar la cuenta en la base de datos.");
                marcarError(regEmail, "regEmailError", errApi.message || "No se pudo registrar la cuenta.");
                return;
            }

            registerForm.reset();
            localStorage.setItem("sf_cart_items", "[]");
            localStorage.setItem("sf_cart_count", "0");
            localStorage.setItem("sf_cart_total", "0.00");
            localStorage.setItem("sf_cart_initialized", "1");
            localStorage.removeItem("sf_favoritos_items");
            meterBar.style.width = "0%";
            meterPercent.textContent = "0%";

            mostrarAlerta("Registro completado con éxito. Ya puedes iniciar sesión.", true);
            cambiarPestana("login");
            loginEmail.value = email;
            loginPassword.focus();
        }, 550);
    });

    // ==========================================================
    // Flujo de Recuperación de Contraseña
    // ==========================================================

    // Medidor de seguridad de la nueva contraseña en recuperación
    if (recoverNewPassword) {
        recoverNewPassword.addEventListener("input", () => {
            const val = recoverNewPassword.value;
            let puntaje = 0;
            if (val.length >= 8) puntaje += 35;
            if (/[A-Z]/.test(val)) puntaje += 20;
            if (/[a-z]/.test(val)) puntaje += 15;
            if (/[0-9]/.test(val)) puntaje += 20;
            if (/[^A-Za-z0-9]/.test(val)) puntaje += 10;

            if (val.length === 0) {
                recoverMeterBar.style.width = "0%";
                recoverMeterBar.style.backgroundColor = "#e2e8e2";
                recoverMeterText.textContent = "Seguridad requerida";
                recoverMeterText.style.color = "var(--texto-secundario)";
                recoverMeterPercent.textContent = "0%";
                return;
            }

            recoverMeterBar.style.width = `${puntaje}%`;
            recoverMeterPercent.textContent = `${puntaje}%`;

            if (puntaje < 50) {
                recoverMeterBar.style.backgroundColor = "var(--rojo-error)";
                recoverMeterText.textContent = "Débil (requiere 8+ car., letras y números)";
                recoverMeterText.style.color = "var(--rojo-error)";
            } else if (puntaje < 80) {
                recoverMeterBar.style.backgroundColor = "var(--naranja)";
                recoverMeterText.textContent = "Buena (agrega mayúsculas y símbolos)";
                recoverMeterText.style.color = "var(--naranja)";
            } else {
                recoverMeterBar.style.backgroundColor = "var(--verde-principal)";
                recoverMeterText.textContent = "Fuerte y segura";
                recoverMeterText.style.color = "var(--verde-principal)";
            }
        });
    }

    // ==========================================================
    // Recuperación de contraseña (código de demostración validado por el servidor)
    // ==========================================================

    function enviarCodigoVerificacion(codigoVerificacion) {
        const codigo = String(codigoVerificacion || "");
        if (!/^\d{6}$/.test(codigo)) {
            throw new Error("El servidor de autenticación está desactualizado. Reinicia el backend desde la carpeta del proyecto con «npm start» e inténtalo de nuevo.");
        }

        recoverStep1.classList.add("d-none");
        recoverStep2.classList.remove("d-none");
        if (recoverStep3) recoverStep3.classList.add("d-none");

        otpBoxes.forEach(box => {
            if (box) {
                box.value = "";
                box.classList.remove("is-invalid", "filled");
            }
        });

        otpBoxes.forEach((box, index) => {
            if (box) {
                box.value = codigo[index];
                box.classList.add("filled");
            }
        });
        const codigoDemo = document.getElementById("displayCodigoGenerado");
        if (codigoDemo) codigoDemo.textContent = codigo;

        if (recoverSentMessage) {
            recoverSentMessage.textContent = "El código ya está listo y colocado en los recuadros.";
        }
        if (btnValidarOTP) {
            btnValidarOTP.focus();
        }
    }

    // Paso 1: verificar el correo registrado en MySQL antes de generar el código
    if (btnVerificarCuenta) {
        btnVerificarCuenta.addEventListener("click", async () => {
            limpiarErrores();
            ocultarAlerta();

            const email = recoverEmail.value.trim().toLowerCase();
            usuarioEnRecuperacion = null;
            tokenRecuperacion = null;
            if (!email) {
                marcarError(recoverEmail, "recoverEmailError", "Ingresa tu correo electrónico.");
                sacudirTarjeta();
                return;
            } else if (!esEmailValido(email)) {
                marcarError(recoverEmail, "recoverEmailError", "Formato de correo no válido.");
                sacudirTarjeta();
                return;
            }

            setBotonCargando(btnVerificarCuenta, true, "Generando código...");
            try {
                const resultado = await SF_API.verificarCorreoRecuperacion(email);
                const emailVerificado = String(resultado?.usuario?.email || "").trim().toLowerCase();
                if (!emailVerificado || emailVerificado !== email) {
                    marcarError(recoverEmail, "recoverEmailError", "El correo no está registrado en la base de datos.");
                    return;
                }
                usuarioEnRecuperacion = resultado.usuario;
                const correoTexto = document.getElementById("recoverSentEmailText");
                if (correoTexto) correoTexto.textContent = usuarioEnRecuperacion.email;
                enviarCodigoVerificacion(resultado.codigo);
            } catch (error) {
                if (error.status === 404) {
                    marcarError(recoverEmail, "recoverEmailError", error.message);
                    sacudirTarjeta();
                } else {
                    mostrarAlerta(`No se pudo verificar el correo en la base de datos. ${error.message}`);
                }
            } finally {
                setBotonCargando(btnVerificarCuenta, false, "Generar Código de Verificación");
            }
        });
    }

    // Navegación fluida y formateo entre los recuadros OTP
    otpBoxes.forEach((box, index) => {
        if (!box) return;

        box.addEventListener("input", (e) => {
            const val = e.target.value.replace(/\D/g, "");
            e.target.value = val ? val[0] : "";

            if (val) {
                box.classList.add("filled");
                box.classList.remove("is-invalid");
                if (index < otpBoxes.length - 1) {
                    otpBoxes[index + 1].focus();
                }
            } else {
                box.classList.remove("filled");
            }

            if (otpError) otpError.textContent = "";

            // Si se llenaron los 6 dígitos, verificar automáticamente
            const completo = otpBoxes.every(b => b && b.value.length === 1);
            if (completo) {
                setTimeout(async () => {
                    if (btnValidarOTP) btnValidarOTP.click();
                }, 200);
            }
        });

        box.addEventListener("keydown", (e) => {
            if (e.key === "Backspace") {
                if (!box.value && index > 0) {
                    otpBoxes[index - 1].focus();
                    otpBoxes[index - 1].value = "";
                    otpBoxes[index - 1].classList.remove("filled");
                } else {
                    box.classList.remove("filled");
                }
            } else if (e.key === "ArrowLeft" && index > 0) {
                otpBoxes[index - 1].focus();
            } else if (e.key === "ArrowRight" && index < otpBoxes.length - 1) {
                otpBoxes[index + 1].focus();
            }
        });

        box.addEventListener("paste", (e) => {
            e.preventDefault();
            const pasteData = (e.clipboardData || window.clipboardData).getData("text").replace(/\D/g, "");
            if (pasteData) {
                for (let i = 0; i < otpBoxes.length; i++) {
                    if (pasteData[i]) {
                        otpBoxes[i].value = pasteData[i];
                        otpBoxes[i].classList.add("filled");
                        otpBoxes[i].classList.remove("is-invalid");
                    }
                }
                const nextIndex = Math.min(pasteData.length, otpBoxes.length - 1);
                otpBoxes[nextIndex].focus();

                if (pasteData.length >= 6) {
                    setTimeout(async () => {
                        if (btnValidarOTP) btnValidarOTP.click();
                    }, 220);
                }
            }
        });
    });

    // Solicitar otro código de recuperación al servidor
    if (btnReenviarCodigo) {
        btnReenviarCodigo.addEventListener("click", async () => {
            if (!usuarioEnRecuperacion) return;
            btnReenviarCodigo.disabled = true;
            try {
                const resultado = await SF_API.verificarCorreoRecuperacion(usuarioEnRecuperacion.email);
                const emailVerificado = String(resultado?.usuario?.email || "").trim().toLowerCase();
                if (!emailVerificado || emailVerificado !== usuarioEnRecuperacion.email.trim().toLowerCase()) {
                    throw new Error("El correo no está registrado en la base de datos.");
                }
                usuarioEnRecuperacion = resultado.usuario;
                enviarCodigoVerificacion(resultado.codigo);
            } catch (error) {
                mostrarAlerta(`No se pudo generar otro código. ${error.message}`);
            } finally {
                btnReenviarCodigo.disabled = false;
            }
        });
    }

    // Paso 2: validar el código en el servidor antes de permitir el cambio
    if (btnValidarOTP) {
        btnValidarOTP.addEventListener("click", async () => {
            limpiarErrores();
            ocultarAlerta();

            const codigoIngresado = otpBoxes.map(b => b ? b.value.trim() : "").join("");

            if (codigoIngresado.length < 6) {
                sacudirTarjeta();
                if (otpError) otpError.textContent = "Ingresa los 6 dígitos completos del código.";
                otpBoxes.forEach(b => { if (b && !b.value) b.classList.add("is-invalid"); });
                return;
            }

            setBotonCargando(btnValidarOTP, true, "Verificando...");
            try {
                const resultado = await SF_API.verificarCodigoRecuperacion(
                    usuarioEnRecuperacion.email,
                    codigoIngresado
                );
                tokenRecuperacion = resultado.resetToken;
                if (tokenRecuperacion) {
                    mostrarAlerta("¡Código verificado! Ahora define tu nueva contraseña.", true);
                    recoverStep2.classList.add("d-none");
                    recoverStep3.classList.remove("d-none");
                    if (recoverUserNoticeText && usuarioEnRecuperacion) {
                        recoverUserNoticeText.textContent = `Identidad confirmada: ${usuarioEnRecuperacion.nombre}. Crea tu nueva contraseña.`;
                    }
                    setTimeout(async () => {
                        if (recoverNewPassword) recoverNewPassword.focus();
                    }, 150);
                }
            } catch (error) {
                sacudirTarjeta();
                if (otpError) otpError.textContent = error.message || "El código ingresado es incorrecto.";
                otpBoxes.forEach(box => box && box.classList.add("is-invalid"));
                mostrarAlerta(error.message || "No se pudo verificar el código.");
            } finally {
                setBotonCargando(btnValidarOTP, false, "Verificar Código");
            }
        });
    }

    // Paso 3: Guardar la nueva contraseña
    if (recoverForm) {
        recoverForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            limpiarErrores();
            ocultarAlerta();

            if (!usuarioEnRecuperacion || !tokenRecuperacion) {
                mostrarAlerta("Verifica primero el código de recuperación.");
                return;
            }

            const newPass = recoverNewPassword.value;
            const confirmPass = recoverConfirmPassword.value;
            let hayError = false;

            if (!newPass) {
                marcarError(recoverNewPassword, "recoverNewPasswordError", "Ingresa tu nueva contraseña.");
                hayError = true;
            } else if (!esPasswordSeguro(newPass)) {
                marcarError(recoverNewPassword, "recoverNewPasswordError", "Mínimo 8 caracteres, al menos una letra y un número.");
                hayError = true;
            }

            if (!confirmPass) {
                marcarError(recoverConfirmPassword, "recoverConfirmPasswordError", "Confirma tu nueva contraseña.");
                hayError = true;
            } else if (newPass !== confirmPass) {
                marcarError(recoverConfirmPassword, "recoverConfirmPasswordError", "Las contraseñas no coinciden.");
                hayError = true;
            }

            if (hayError) {
                sacudirTarjeta();
                return;
            }

            setBotonCargando(btnGuardarNuevaPassword, true, "Actualizando...");
            try {
                await SF_API.actualizarPasswordRecuperacion(
                    usuarioEnRecuperacion.email,
                    newPass,
                    tokenRecuperacion
                );

                // Actualizar en localStorage
                const usuarios = obtenerUsuariosRegistrados();
                const idx = usuarios.findIndex(u => u.email === usuarioEnRecuperacion.email);
                if (idx !== -1) {
                    usuarios[idx].password = newPass;
                    localStorage.setItem(STORAGE_KEY, JSON.stringify(usuarios));
                }

                const emailGuardado = usuarioEnRecuperacion.email;
                usuarioEnRecuperacion = null;
                tokenRecuperacion = null;
                cambiarPestana("login");
                loginEmail.value = emailGuardado;
                loginPassword.value = "";
                loginPassword.focus();
                mostrarAlerta("¡Tu contraseña ha sido actualizada en la base de datos! Ya puedes iniciar sesión.", true);
            } catch (error) {
                mostrarAlerta(`No se pudo actualizar la contraseña en la base de datos. ${error.message}`);
            } finally {
                setBotonCargando(btnGuardarNuevaPassword, false, "Actualizar Contraseña");
            }
        });
    }

    // ==========================================================
    // Dashboard Dinámico y Cierre de Sesión
    // ==========================================================
    function abrirDashboard(usuario) {
        tabsContainer.classList.add("d-none");
        loginForm.classList.add("d-none");
        registerForm.classList.add("d-none");
        alertBox.classList.add("d-none");
        if (tituloPrincipal) tituloPrincipal.parentElement.classList.add("d-none");

        document.getElementById("dashNombre").textContent = `¡Hola, ${usuario.nombre}!`;
        document.getElementById("dashEmail").textContent = usuario.email;
        document.getElementById("dashAvatar").textContent = usuario.nombre.charAt(0).toUpperCase();

        dashboardView.classList.remove("d-none");
    }

    btnLogout.addEventListener("click", () => {
        dashboardView.classList.add("d-none");
        tabsContainer.classList.remove("d-none");
        if (tituloPrincipal) tituloPrincipal.parentElement.classList.remove("d-none");
        cambiarPestana("login");
        loginPassword.value = "";
        mostrarAlerta("Sesión cerrada correctamente.", true);
    });
});

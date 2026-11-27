import os

base_dir = r"c:\Users\erand\Downloads\APP_MERCADO_BD\login_web_frontend (5)\login_web_frontend"

# =========================================================================
# 1. ACTUALIZAR REPARTIDOR.HTML
# =========================================================================
repartidor_html = """<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
    <meta name="theme-color" content="#434C0F">
    <title>Repartidor - SúperFresko Móvil</title>
    <link rel="stylesheet" href="css/principal.css?v=23">
    <link rel="stylesheet" href="css/secciones.css?v=2">
    <link rel="stylesheet" href="css/accessibility.css?v=14">
    <style>
        body {
            background: #F9FAF5 !important;
            color: #1E2305;
            min-height: 100vh;
            display: flex;
            flex-direction: column;
            margin: 0;
            font-family: var(--font-stack, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif);
        }
        .repartidor-container {
            max-width: 520px;
            margin: 20px auto;
            padding: 0 16px;
            width: 100%;
            box-sizing: border-box;
            flex: 1;
        }
        .repartidor-card {
            background: rgba(255, 255, 255, 0.95);
            backdrop-filter: blur(16px);
            -webkit-backdrop-filter: blur(16px);
            border: 1.5px solid rgba(67, 76, 15, 0.16);
            border-radius: 20px;
            padding: 24px 20px;
            box-shadow: 0 10px 30px rgba(67, 76, 15, 0.07);
        }
        .repartidor-badge {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            background: rgba(244, 146, 39, 0.12);
            color: var(--naranja, #F49227);
            font-size: 0.76rem;
            font-weight: 800;
            padding: 4px 12px;
            border-radius: 20px;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            margin-bottom: 12px;
        }
        .repartidor-title {
            font-size: 1.35rem;
            font-weight: 800;
            color: var(--verde-primario, #434C0F);
            margin: 0 0 6px 0;
        }
        .repartidor-subtitle {
            font-size: 0.86rem;
            color: #5D6640;
            line-height: 1.45;
            margin: 0 0 20px 0;
        }
        .repartidor-input-box {
            margin-bottom: 16px;
        }
        .repartidor-input-label {
            display: block;
            font-size: 0.78rem;
            font-weight: 800;
            color: var(--verde-primario, #434C0F);
            text-transform: uppercase;
            margin-bottom: 6px;
        }
        .repartidor-input {
            width: 100%;
            box-sizing: border-box;
            padding: 14px 16px;
            border-radius: 12px;
            font-size: 1.05rem;
            border: 1.5px solid rgba(67, 76, 15, 0.18);
            background: #FFFFFF;
            font-family: "Consolas", monospace;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 1px;
            color: #1E2305;
            outline: none;
            transition: all 0.2s ease;
        }
        .repartidor-input:focus {
            border-color: var(--verde-primario, #434C0F);
            box-shadow: 0 0 0 3px rgba(202, 211, 105, 0.4);
        }
        .btn-repartidor {
            width: 100%;
            padding: 14px 20px;
            border-radius: 14px;
            border: 1px solid #CAD369;
            background: linear-gradient(135deg, #434C0F 0%, #2A3008 100%);
            color: #FFFFFF;
            font-size: 1rem;
            font-weight: 800;
            cursor: pointer;
            box-shadow: 0 6px 18px rgba(67, 76, 15, 0.28);
            transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 8px;
        }
        .btn-repartidor:hover {
            transform: translateY(-2px);
            box-shadow: 0 8px 24px rgba(67, 76, 15, 0.38);
        }
        .btn-repartidor.stop {
            background: linear-gradient(135deg, #DC2626 0%, #991B1B 100%) !important;
            border-color: #FCA5A5 !important;
            box-shadow: 0 6px 18px rgba(220, 38, 38, 0.3) !important;
        }
        .repartidor-status-box {
            margin-top: 18px;
            padding: 14px;
            border-radius: 12px;
            background: rgba(202, 211, 105, 0.18);
            border: 1px solid rgba(202, 211, 105, 0.45);
            font-size: 0.84rem;
            color: var(--verde-primario, #434C0F);
            font-weight: 600;
            line-height: 1.5;
            display: flex;
            align-items: center;
            gap: 10px;
        }
    </style>
</head>
<body>

    <header class="mobile-header">
        <div class="mobile-sub-header">
            <a href="PRINCIPAL.html" class="back-btn" title="Volver al inicio">
                <svg viewBox="0 0 24 24"><polyline points="15 18 9 12 15 6"></polyline></svg>
            </a>
            <h1 class="header-title-center">Panel del Repartidor</h1>
            <div style="width: 40px;"></div>
        </div>
    </header>

    <main class="repartidor-container">
        <div class="repartidor-card">
            <span class="repartidor-badge">
                <svg viewBox="0 0 24 24" style="width: 14px; height: 14px; stroke: currentColor; fill: none; stroke-width: 2.2;"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>
                GPS en Vivo SúperFresko
            </span>
            <h2 class="repartidor-title">Transmisión de Ubicación</h2>
            <p class="repartidor-subtitle">Ingresa el folio del pedido para comenzar a compartir el trayecto en tiempo real con el cliente.</p>

            <div class="repartidor-input-box">
                <label class="repartidor-input-label" for="folio">Folio del Pedido</label>
                <input id="folio" class="repartidor-input" placeholder="SF-XXXXXX-XXXXXX" autocomplete="off">
            </div>

            <button id="btn" type="button" class="btn-repartidor">
                <svg viewBox="0 0 24 24" style="width: 18px; height: 18px; stroke: currentColor; fill: none; stroke-width: 2.2;"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>
                <span>Iniciar Envío GPS</span>
            </button>

            <div id="estado" class="repartidor-status-box">
                <svg viewBox="0 0 24 24" style="width: 18px; height: 18px; stroke: currentColor; fill: none; stroke-width: 2.2; flex-shrink: 0;"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
                <span>Listo para iniciar trayecto.</span>
            </div>
        </div>
    </main>

    <script src="https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js"></script>
    <script src="https://www.gstatic.com/firebasejs/10.12.2/firebase-database-compat.js"></script>
    <script>
        const FIREBASE_CONFIG = {
            apiKey: "TU_API_KEY_FIREBASE",
            authDomain: "TU_PROYECTO.firebaseapp.com",
            databaseURL: "https://TU_PROYECTO-default-rtdb.firebaseio.com",
            projectId: "TU_PROYECTO"
        };

        firebase.initializeApp(FIREBASE_CONFIG);
        const db = firebase.database();

        const btn = document.getElementById("btn");
        const estado = document.getElementById("estado");
        let watchId = null, ref = null, wakeLock = null;

        async function mantenerPantallaEncendida() {
            try { if ("wakeLock" in navigator) wakeLock = await navigator.wakeLock.request("screen"); } catch (e) {}
        }

        function detener() {
            if (watchId !== null) navigator.geolocation.clearWatch(watchId);
            watchId = null;
            if (wakeLock) { wakeLock.release(); wakeLock = null; }
            btn.innerHTML = `<svg viewBox="0 0 24 24" style="width: 18px; height: 18px; stroke: currentColor; fill: none; stroke-width: 2.2;"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg><span>Iniciar Envío GPS</span>`;
            btn.classList.remove("stop");
            estado.innerHTML = `<svg viewBox="0 0 24 24" style="width: 18px; height: 18px; stroke: currentColor; fill: none; stroke-width: 2.2; flex-shrink: 0;"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg><span>Envío detenido.</span>`;
        }

        btn.addEventListener("click", () => {
            if (watchId !== null) return detener();

            const folio = document.getElementById("folio").value.trim().replace(/[^A-Za-z0-9_-]/g, "");
            if (!folio) return alert("Escribe el folio del pedido.");
            if (!navigator.geolocation) return alert("Este dispositivo no soporta GPS.");

            ref = db.ref("repartidores/" + folio);
            mantenerPantallaEncendida();

            watchId = navigator.geolocation.watchPosition(
                (pos) => {
                    const { latitude, longitude, speed } = pos.coords;
                    ref.set({
                        lat: latitude,
                        lng: longitude,
                        vel: speed ? Math.round(speed * 3.6) : 0,
                        ts: Date.now()
                    });
                    estado.innerHTML = `<svg viewBox="0 0 24 24" style="width: 18px; height: 18px; stroke: currentColor; fill: none; stroke-width: 2.2; flex-shrink: 0; color: #20B84B;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg><span>Compartiendo ubicación en vivo...<br>Coord: ${latitude.toFixed(5)}, ${longitude.toFixed(5)}</span>`;
                },
                (err) => { estado.innerHTML = `<span>Error de GPS: ${err.message}</span>`; },
                { enableHighAccuracy: true, maximumAge: 2000, timeout: 15000 }
            );

            btn.innerHTML = `<svg viewBox="0 0 24 24" style="width: 18px; height: 18px; stroke: currentColor; fill: none; stroke-width: 2.2;"><rect x="6" y="6" width="12" height="12"></rect></svg><span>Detener Envío GPS</span>`;
            btn.classList.add("stop");
        });

        window.addEventListener("beforeunload", () => { if (ref) ref.remove(); });
    </script>
    <script src="js/accessibility.js?v=8"></script>
</body>
</html>"""

with open(os.path.join(base_dir, "REPARTIDOR.html"), "w", encoding="utf-8") as f:
    f.write(repartidor_html)
print("REPARTIDOR.html upgraded with SúperFresko design system!")

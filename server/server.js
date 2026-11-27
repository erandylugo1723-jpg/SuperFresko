const path = require("node:path");
const crypto = require("node:crypto");
const express = require("express");
const mysql = require("mysql2/promise");
require("dotenv").config({ path: path.resolve(__dirname, "..", ".env") });

const app = express();
const port = Number(process.env.PORT || 5001);
const projectRoot = path.resolve(__dirname, "..");
const sessionSecret = process.env.SESSION_SECRET;

if (!process.env.DB_HOST || !process.env.DB_NAME || !process.env.DB_USER) {
    throw new Error("Configura DB_HOST, DB_NAME y DB_USER en el archivo .env.");
}
if (!sessionSecret || sessionSecret.length < 64) {
    throw new Error("Configura SESSION_SECRET con al menos 64 caracteres estables en el archivo .env.");
}

const pool = mysql.createPool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 3306),
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD || "",
    waitForConnections: true,
    connectionLimit: 30,
    queueLimit: 0,
    decimalNumbers: true,
    enableKeepAlive: true,
    keepAliveInitialDelay: 10000,
    connectTimeout: 4000
});

class HttpError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

app.disable("x-powered-by");

// Middleware de CORS de alto rendimiento (permite Live Server, localhost y file)
app.use((req, res, next) => {
    res.header("Access-Control-Allow-Origin", "*");
    res.header("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
    res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept, Authorization");
    if (req.method === "OPTIONS") {
        return res.sendStatus(200);
    }
    next();
});

app.use(express.json({ limit: "10mb" }));

// Caché en memoria de microsegundos para lecturas frecuentes
const _apiCache = new Map();
const passwordRecoveryChallenges = new Map();
function getCached(key, ttlMs = 20000) {
    const entry = _apiCache.get(key);
    if (entry && (Date.now() - entry.time < ttlMs)) return entry.data;
    return null;
}
function setCached(key, data) {
    _apiCache.set(key, { data, time: Date.now() });
}
function invalidateCache(prefix) {
    for (const k of _apiCache.keys()) {
        if (!prefix || k.startsWith(prefix)) _apiCache.delete(k);
    }
}

function asyncRoute(handler) {
    return (req, res, next) => {
        Promise.resolve(handler(req, res, next)).catch(next);
    };
}

function normalizeText(value, field, maxLength, required = true) {
    if (typeof value !== "string") {
        if (!required && (value === null || value === undefined || value === "")) return null;
        throw new HttpError(400, `El campo ${field} no es válido.`);
    }
    const text = value.trim();
    if (!text && required) throw new HttpError(400, `El campo ${field} es obligatorio.`);
    if (maxLength && text.length > maxLength) throw new HttpError(400, `El campo ${field} excede el límite permitido.`);
    return text || null;
}

function normalizeNumber(value, field, { integer = false, nullable = false } = {}) {
    if (nullable && (value === null || value === undefined || value === "")) return null;
    if (
        (typeof value !== "number" && typeof value !== "string") ||
        (typeof value === "string" && value.trim() === "")
    ) {
        throw new HttpError(400, `El campo ${field} debe ser un número válido.`);
    }
    const number = Number(value);
    if (!Number.isFinite(number) || number < 0 || (integer && !Number.isInteger(number))) {
        throw new HttpError(400, `El campo ${field} debe ser un número válido no negativo.`);
    }
    return number;
}

function hashPassword(password) {
    return crypto.createHash("sha256").update(String(password).trim()).digest("hex");
}

function verifyPassword(plain, storedHash) {
    if (!plain || !storedHash) return false;
    if (plain === storedHash) return true; // Soporte demostración
    const computed = hashPassword(plain);
    return computed === storedHash;
}

function getStockStatus(stock, minimumStock) {
    if (stock === 0) return "out_of_stock";
    if (stock <= minimumStock) return "low_stock";
    return "available";
}

const PRODUCT_UNITS = new Set(["pieza", "kg", "g", "L", "paquete"]);
const FRACTIONAL_PRODUCT_UNITS = new Set(["kg", "g", "L"]);

function normalizeProductUnit(value) {
    const unit = normalizeText(value || "pieza", "unidad de venta", 20);
    if (!PRODUCT_UNITS.has(unit)) {
        throw new HttpError(400, "La unidad de venta debe ser pieza, kg, g, L o paquete.");
    }
    return unit;
}

function normalizeProductQuantity(value, field, unit, { allowNegative = false } = {}) {
    if (
        (typeof value !== "number" && typeof value !== "string") ||
        (typeof value === "string" && value.trim() === "")
    ) {
        throw new HttpError(400, `El campo ${field} debe ser una cantidad válida.`);
    }

    const quantity = Number(value);
    const fractionalDigits = Math.abs(quantity * 100 - Math.round(quantity * 100));
    if (
        !Number.isFinite(quantity) ||
        (!allowNegative && quantity < 0) ||
        Math.abs(quantity) > 9999999999.99 ||
        fractionalDigits > 0.000001 ||
        (!FRACTIONAL_PRODUCT_UNITS.has(unit) && !Number.isInteger(quantity))
    ) {
        throw new HttpError(400, `El campo ${field} no es válido para la unidad ${unit}.`);
    }
    return Number(quantity.toFixed(2));
}

async function withTransaction(handler) {
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();
        const result = await handler(connection);
        await connection.commit();
        return result;
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

async function deleteProductRelations(connection, productId = null) {
    const where = productId === null ? "" : " WHERE product_id = ?";
    const params = productId === null ? [] : [productId];

    for (const table of ["favorites", "cart_items", "stock_movements", "order_items"]) {
        await connection.execute(`DELETE FROM ${table}${where}`, params);
    }

    const [supplierOrderItemsTable] = await connection.execute(
        `SELECT 1
         FROM information_schema.tables
         WHERE table_schema = DATABASE() AND table_name = ?
         LIMIT 1`,
        ["supplier_order_items"]
    );
    if (supplierOrderItemsTable.length) {
        await connection.execute(`DELETE FROM supplier_order_items${where}`, params);
    }
}

// =============================================================================
// CATÁLOGO DE PRODUCTOS (Consultas 3FN con Joins a categorías y proveedores)
// =============================================================================

const productSelect = `
    SELECT
        p.id,
        p.product_code,
        p.sku,
        p.name,
        p.short_name,
        p.selling_price,
        p.previous_price,
        p.cost_price,
        'pieza' AS unit_of_measure,
        p.stock,
        p.minimum_stock,
        p.rating,
        p.review_count,
        p.guarantee_text,
        p.image_path,
        p.status,
        p.supplier_id,
        c.code AS category_code,
        c.name AS category_name,
        s.name AS supplier_name
    FROM products p
    INNER JOIN categories c ON c.id = p.category_id
    LEFT JOIN suppliers s ON s.id = p.supplier_id
`;

function toFrontendProduct(row) {
    const price = Number(row.selling_price);
    const previousPrice = row.previous_price === null ? null : Number(row.previous_price);
    const stock = Number(row.stock);
    const minimumStock = Number(row.minimum_stock);
    const discount = previousPrice > price
        ? `-${Math.round((1 - price / previousPrice) * 100)}%`
        : null;

    return {
        id: row.product_code,
        dbId: row.id,
        sku: row.sku,
        nombre: row.name,
        nombreCorto: row.short_name || row.name,
        categoria: row.category_code,
        cat: row.category_code,
        categoriaTxt: row.category_name,
        precio: price,
        precioAnt: previousPrice,
        descuento: discount,
        costo: Number(row.cost_price),
        unidad: row.unit_of_measure,
        stock,
        stockMin: minimumStock,
        proveedor: row.supplier_name || "",
        proveedorId: row.supplier_id === null ? "" : String(row.supplier_id),
        rating: row.rating === null ? "4.8" : String(row.rating),
        opiniones: Number(row.review_count),
        garantia: row.guarantee_text || "Producto disponible en tienda",
        imagen: row.image_path || "",
        imagePath: row.image_path || "",
        estado: row.status === "inactive" ? "inactive" : getStockStatus(stock, minimumStock)
    };
}

async function getCategoryId(connection, code) {
    const [rows] = await connection.execute(
        "SELECT id FROM categories WHERE code = ? AND is_active = TRUE LIMIT 1",
        [code]
    );
    if (!rows.length) throw new HttpError(400, "La categoría seleccionada no existe o está inactiva.");
    return rows[0].id;
}

async function getSupplierId(connection, supplierId) {
    if (supplierId === null || supplierId === undefined || supplierId === "" || supplierId === "null") return null;
    if (!isNaN(Number(supplierId))) {
        const id = Number(supplierId);
        const [rows] = await connection.execute(
            "SELECT id FROM suppliers WHERE id = ? AND status <> 'inactive' LIMIT 1",
            [id]
        );
        if (rows.length) return rows[0].id;
    }
    const [nameRows] = await connection.execute(
        "SELECT id FROM suppliers WHERE name = ? AND status <> 'inactive' LIMIT 1",
        [String(supplierId).trim()]
    );
    if (nameRows.length) return nameRows[0].id;
    return null;
}

async function readProduct(connection, productCode) {
    const [rows] = await connection.execute(
        `${productSelect} WHERE (p.product_code = ? OR p.id = ?) AND p.status <> 'inactive' LIMIT 1`,
        [productCode, isNaN(Number(productCode)) ? -1 : Number(productCode)]
    );
    if (!rows.length) throw new HttpError(404, "El producto no existe o está inactivo.");
    return toFrontendProduct(rows[0]);
}

async function getUserId(connection, identifier) {
    const value = normalizeText(String(identifier || ""), "identificador de usuario", 254);
    const isId = /^\d+$/.test(value);
    const [rows] = await connection.execute(
        `SELECT id, is_active FROM users WHERE ${isId ? "id = ?" : "email = ?"} LIMIT 1`,
        [isId ? Number(value) : value.toLowerCase()]
    );
    if (!rows.length) throw new HttpError(404, "Usuario no encontrado.");
    if (!rows[0].is_active) throw new HttpError(403, "Esta cuenta ha sido desactivada.");
    return rows[0].id;
}

function createSessionToken(userId) {
    const payload = Buffer.from(JSON.stringify({
        id: String(userId),
        exp: Math.floor(Date.now() / 1000) + 12 * 60 * 60
    })).toString("base64url");
    const signature = crypto.createHmac("sha256", sessionSecret).update(payload).digest("base64url");
    return `${payload}.${signature}`;
}

function getSessionUser(req) {
    const match = /^Bearer ([\w.-]+)$/.exec(req.get("authorization") || "");
    if (!match) throw new HttpError(401, "Inicia sesión para continuar.");
    const parts = match[1].split(".");
    if (parts.length !== 2 || !parts[0] || !parts[1]) throw new HttpError(401, "La sesión no es válida.");
    const [payload, signature] = parts;
    const expected = crypto.createHmac("sha256", sessionSecret).update(payload).digest();
    let received;
    try {
        received = Buffer.from(signature, "base64url");
    } catch (error) {
        throw new HttpError(401, "La sesión no es válida.");
    }
    if (received.length !== expected.length || !crypto.timingSafeEqual(received, expected)) {
        throw new HttpError(401, "La sesión no es válida.");
    }
    try {
        const user = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
        if (!user.id || !Number.isFinite(user.exp) || user.exp <= Math.floor(Date.now() / 1000)) {
            throw new HttpError(401, "La sesión expiró. Inicia sesión nuevamente.");
        }
        return user;
    } catch (error) {
        if (error instanceof HttpError) throw error;
        throw new HttpError(401, "La sesión no es válida.");
    }
}

async function getAuthenticatedUserId(req, connection, identifier) {
    const sessionUser = getSessionUser(req);
    const requestedUserId = await getUserId(connection, identifier);
    if (String(requestedUserId) !== String(sessionUser.id)) {
        throw new HttpError(403, "No puedes acceder a los datos de otra cuenta.");
    }
    return requestedUserId;
}

// =============================================================================
// RUTAS: DIAGNÓSTICO Y CONECTIVIDAD
// =============================================================================

app.get("/api/status", asyncRoute(async (req, res) => {
    const [result] = await pool.query("SELECT 1 AS ok");
    const [tables] = await pool.query("SHOW TABLES");
    res.json({
        online: true,
        mysql_conectado: true,
        database: process.env.DB_NAME,
        tablas_detectadas: tables.length
    });
}));

// =============================================================================
// RUTAS: AUTENTICACIÓN Y USUARIOS (Persistencia 100% en MySQL)
// =============================================================================

app.post("/api/auth/register", asyncRoute(async (req, res) => {
    const fullName = normalizeText(req.body.nombre || req.body.full_name, "nombre completo", 150);
    const email = normalizeText(req.body.email, "correo electrónico", 254).toLowerCase();
    const rawPassword = normalizeText(req.body.password, "contraseña", 255);
    const phone = normalizeText(req.body.telefono || req.body.phone, "teléfono", 30, false);
    const avatarUrl = req.body.avatar_url || req.body.avatar || null;
    const rol = normalizeText(req.body.rol || "cliente", "rol", 30, false) || "cliente";

    const user = await withTransaction(async connection => {
        // Verificar si correo existe
        const [existing] = await connection.execute(
            "SELECT id FROM users WHERE email = ? LIMIT 1",
            [email]
        );
        if (existing.length) {
            throw new HttpError(409, "El correo electrónico ya está registrado.");
        }

        // Obtener rol
        const [roles] = await connection.execute(
            "SELECT id FROM roles WHERE name = ? LIMIT 1",
            [rol]
        );
        const roleId = roles.length ? roles[0].id : 1;

        const pHash = hashPassword(rawPassword);
        const [insertRes] = await connection.execute(
            `INSERT INTO users (role_id, full_name, email, password_hash, phone, avatar_url)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [roleId, fullName, email, pHash, phone, avatarUrl]
        );
        const userId = insertRes.insertId;

        // Domicilio inicial si fue suministrado
        let addressId = null;
        if (req.body.datos_entrega || req.body.calle) {
            const de = req.body.datos_entrega || req.body;
            const street = normalizeText(de.calle || de.street, "calle", 180, false);
            const col = normalizeText(de.colonia || de.neighborhood, "colonia", 120, false);
            const cp = normalizeText(de.cp || de.postal_code, "código postal", 12, false);
            const city = normalizeText(de.ciudad || de.city, "ciudad", 120, false) || "Toluca";
            const tel = normalizeText(de.telefono || phone, "teléfono de entrega", 30, false) || "7225550192";
            const refs = normalizeText(de.referencias || de.references_text, "referencias", 500, false);

            if (street && col && cp) {
                const [addrRes] = await connection.execute(
                    `INSERT INTO addresses (user_id, recipient_name, phone, street, neighborhood, postal_code, city, references_text, is_default)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, TRUE)`,
                    [userId, fullName, tel, street, col, cp, city, refs]
                );
                addressId = addrRes.insertId;
            }
        }

        return {
            id: userId,
            nombre: fullName,
            email,
            telefono: phone,
            avatar_url: avatarUrl,
            rol,
            addressId
        };
    });

    res.status(201).json({ user, mensaje: "Usuario registrado con éxito en base de datos." });
}));

app.post("/api/auth/recovery/verify-email", asyncRoute(async (req, res) => {
    const email = normalizeText(req.body.email, "correo electrónico", 254).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new HttpError(400, "El correo electrónico no es válido.");
    }

    const [rows] = await pool.execute(
        "SELECT full_name, email, is_active FROM users WHERE email = ? LIMIT 1",
        [email]
    );
    if (!rows.length) {
        throw new HttpError(404, "No hay una cuenta registrada con ese correo.");
    }
    if (!rows[0].is_active) {
        throw new HttpError(403, "Esta cuenta ha sido desactivada.");
    }

    const now = Date.now();
    for (const [challengeEmail, challenge] of passwordRecoveryChallenges) {
        if (challenge.expiresAt <= now) passwordRecoveryChallenges.delete(challengeEmail);
    }
    const code = String(crypto.randomInt(100000, 1000000));
    passwordRecoveryChallenges.set(email, {
        codeHash: crypto.createHash("sha256").update(code).digest("hex"),
        expiresAt: now + 10 * 60 * 1000,
        attempts: 0,
        resetTokenHash: null
    });

    res.json({
        usuario: {
            nombre: rows[0].full_name,
            email: rows[0].email
        },
        codigo: code
    });
}));

app.post("/api/auth/recovery/verify-code", asyncRoute(async (req, res) => {
    const email = normalizeText(req.body.email, "correo electrónico", 254).toLowerCase();
    const code = normalizeText(req.body.code, "código de verificación", 6);
    if (!/^\d{6}$/.test(code)) throw new HttpError(400, "El código debe tener 6 dígitos.");

    const challenge = passwordRecoveryChallenges.get(email);
    if (!challenge || challenge.expiresAt <= Date.now() || !challenge.codeHash) {
        passwordRecoveryChallenges.delete(email);
        throw new HttpError(400, "El código expiró. Solicita uno nuevo.");
    }
    if (challenge.attempts >= 5) {
        passwordRecoveryChallenges.delete(email);
        throw new HttpError(429, "Se agotaron los intentos. Solicita un código nuevo.");
    }

    challenge.attempts += 1;
    const codeHash = crypto.createHash("sha256").update(code).digest("hex");
    const codeIsValid = crypto.timingSafeEqual(
        Buffer.from(codeHash, "hex"),
        Buffer.from(challenge.codeHash, "hex")
    );
    if (!codeIsValid) {
        if (challenge.attempts >= 5) passwordRecoveryChallenges.delete(email);
        throw new HttpError(400, "El código ingresado es incorrecto.");
    }

    const resetToken = crypto.randomBytes(32).toString("hex");
    challenge.codeHash = null;
    challenge.resetTokenHash = crypto.createHash("sha256").update(resetToken).digest("hex");
    challenge.expiresAt = Date.now() + 10 * 60 * 1000;
    res.json({ resetToken });
}));

app.post("/api/auth/recovery/reset-password", asyncRoute(async (req, res) => {
    const email = normalizeText(req.body.email, "correo electrónico", 254).toLowerCase();
    const password = normalizeText(req.body.password, "contraseña", 255);
    const resetToken = normalizeText(req.body.resetToken, "token de recuperación", 128);
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
        throw new HttpError(400, "La contraseña debe tener al menos 8 caracteres, una letra y un número.");
    }

    const challenge = passwordRecoveryChallenges.get(email);
    if (!challenge || challenge.expiresAt <= Date.now() || !challenge.resetTokenHash) {
        passwordRecoveryChallenges.delete(email);
        throw new HttpError(401, "La verificación expiró. Inicia de nuevo la recuperación.");
    }
    const tokenHash = crypto.createHash("sha256").update(resetToken).digest("hex");
    if (!crypto.timingSafeEqual(
        Buffer.from(tokenHash, "hex"),
        Buffer.from(challenge.resetTokenHash, "hex")
    )) {
        throw new HttpError(401, "La verificación de recuperación no es válida.");
    }

    const [result] = await pool.execute(
        "UPDATE users SET password_hash = ? WHERE email = ? AND is_active = TRUE",
        [hashPassword(password), email]
    );
    if (!result.affectedRows) throw new HttpError(404, "No se pudo actualizar la contraseña de esta cuenta.");

    passwordRecoveryChallenges.delete(email);
    res.json({ ok: true, mensaje: "La contraseña se actualizó correctamente." });
}));

app.post("/api/auth/login", asyncRoute(async (req, res) => {
    const email = normalizeText(req.body.email, "correo", 254).toLowerCase();
    const password = normalizeText(req.body.password, "contraseña", 255);

    const [rows] = await pool.execute(
        `SELECT u.id, u.full_name, u.email, u.password_hash, u.phone, u.avatar_url, u.is_active, r.name AS rol
         FROM users u
         INNER JOIN roles r ON r.id = u.role_id
         WHERE u.email = ? LIMIT 1`,
        [email]
    );

    if (!rows.length) {
        throw new HttpError(401, "Credenciales incorrectas. El usuario no está registrado.");
    }

    const userRow = rows[0];
    if (!userRow.is_active) {
        throw new HttpError(403, "Esta cuenta ha sido desactivada.");
    }

    if (!verifyPassword(password, userRow.password_hash)) {
        throw new HttpError(401, "Credenciales incorrectas. Contraseña no coincide.");
    }

    // Obtener dirección predeterminada
    const [addrRows] = await pool.execute(
        `SELECT id, recipient_name, phone, street, neighborhood, postal_code, city, references_text
         FROM addresses WHERE user_id = ? AND is_default = TRUE LIMIT 1`,
        [userRow.id]
    );

    let datosEntrega = null;
    if (addrRows.length) {
        const a = addrRows[0];
        datosEntrega = {
            id: a.id,
            calle: a.street,
            colonia: a.neighborhood,
            cp: a.postal_code,
            ciudad: a.city,
            telefono: a.phone,
            referencias: a.references_text || ""
        };
    }

    // Obtener membresía de club
    const [clubRows] = await pool.execute(
        `SELECT membership_code, plan, status, points, accumulated_savings, expires_at
         FROM club_memberships WHERE user_id = ? LIMIT 1`,
        [userRow.id]
    );

    const club = clubRows.length ? {
        codigo: clubRows[0].membership_code,
        plan: clubRows[0].plan,
        activo: clubRows[0].status === "active",
        puntos: Number(clubRows[0].points),
        ahorro: Number(clubRows[0].accumulated_savings),
        vence: clubRows[0].expires_at
    } : null;

    res.json({
        usuario: {
            id: userRow.id,
            nombre: userRow.full_name,
            email: userRow.email,
            telefono: userRow.phone,
            avatar_url: userRow.avatar_url || "",
            rol: userRow.rol,
            datos_entrega: datosEntrega,
            club,
            token: createSessionToken(userRow.id)
        }
    });
}));

app.get("/api/users/profile", asyncRoute(async (req, res) => {
    const email = req.query.email ? String(req.query.email).trim().toLowerCase() : null;
    const id = req.query.id ? Number(req.query.id) : null;

    if (!email && !id) throw new HttpError(400, "Se requiere id o email de usuario.");
    await getAuthenticatedUserId(req, pool, id || email);

    const [rows] = await pool.execute(
        `SELECT u.id, u.full_name, u.email, u.phone, u.avatar_url, r.name AS rol
         FROM users u
         INNER JOIN roles r ON r.id = u.role_id
         WHERE ${id ? "u.id = ?" : "u.email = ?"} LIMIT 1`,
        [id || email]
    );

    if (!rows.length) throw new HttpError(404, "Usuario no encontrado.");
    const user = rows[0];

    const [addrs] = await pool.execute(
        `SELECT id, recipient_name, phone, street, neighborhood, postal_code, city, references_text, is_default
         FROM addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC`,
        [user.id]
    );

    res.json({
        usuario: {
            id: user.id,
            nombre: user.full_name,
            email: user.email,
            telefono: user.phone,
            avatar_url: user.avatar_url || "",
            rol: user.rol,
            direcciones: addrs.map(a => ({
                id: a.id,
                nombre: a.recipient_name,
                calle: a.street,
                colonia: a.neighborhood,
                cp: a.postal_code,
                ciudad: a.city,
                telefono: a.phone,
                referencias: a.references_text || "",
                predeterminada: Boolean(a.is_default)
            }))
        }
    });
}));


app.put("/api/users/profile", asyncRoute(async (req, res) => {
    const email = normalizeText(req.body.email, "correo", 254).toLowerCase();
    await getAuthenticatedUserId(req, pool, email);
    const fullName = normalizeText(req.body.nombre || req.body.full_name, "nombre completo", 150);
    const phone = normalizeText(req.body.telefono || req.body.phone, "teléfono", 30, false);
    const avatarUrl = req.body.avatar_url || req.body.avatar || null;

    const [uRows] = await pool.execute("SELECT id FROM users WHERE email = ? LIMIT 1", [email]);
    if (!uRows.length) throw new HttpError(404, "Usuario no encontrado.");
    const userId = uRows[0].id;

    await pool.execute(
        "UPDATE users SET full_name = ?, phone = ?, avatar_url = COALESCE(?, avatar_url) WHERE id = ?",
        [fullName, phone, avatarUrl, userId]
    );

    const [updated] = await pool.execute(
        "SELECT id, full_name, email, phone, avatar_url FROM users WHERE id = ?",
        [userId]
    );

    res.json({
        ok: true,
        mensaje: "Perfil actualizado correctamente en la base de datos.",
        usuario: {
            id: updated[0].id,
            nombre: updated[0].full_name,
            email: updated[0].email,
            telefono: updated[0].phone,
            avatar_url: updated[0].avatar_url || ""
        }
    });
}));

app.post("/api/users/address", asyncRoute(async (req, res) => {
    const email = normalizeText(req.body.email, "correo", 254).toLowerCase();
    await getAuthenticatedUserId(req, pool, email);
    const calle = normalizeText(req.body.calle, "calle", 180);
    const colonia = normalizeText(req.body.colonia, "colonia", 120);
    const cp = normalizeText(req.body.cp, "código postal", 12);
    const ciudad = normalizeText(req.body.ciudad, "ciudad", 120, false) || "Toluca";
    const telefono = normalizeText(req.body.telefono, "teléfono", 30, false) || "7225550192";
    const referencias = normalizeText(req.body.referencias, "referencias", 500, false);

    const [uRows] = await pool.execute("SELECT id, full_name FROM users WHERE email = ? LIMIT 1", [email]);
    if (!uRows.length) throw new HttpError(404, "Usuario no encontrado.");
    const userId = uRows[0].id;
    const recipientName = uRows[0].full_name;

    await withTransaction(async connection => {
        await connection.execute("UPDATE addresses SET is_default = FALSE WHERE user_id = ?", [userId]);
        await connection.execute(
            `INSERT INTO addresses (user_id, recipient_name, phone, street, neighborhood, postal_code, city, references_text, is_default)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, TRUE)`,
            [userId, recipientName, telefono, calle, colonia, cp, ciudad, referencias]
        );
    });

    res.json({ ok: true, mensaje: "Dirección guardada exitosamente en la base de datos." });
}));

app.get("/api/users/:identifier/cart", asyncRoute(async (req, res) => {
    const userId = await getAuthenticatedUserId(req, pool, req.params.identifier);
    const [carts] = await pool.execute("SELECT id FROM carts WHERE user_id = ? LIMIT 1", [userId]);
    if (!carts.length) return res.json({ existe: false, items: [] });

    const [rows] = await pool.execute(
        `SELECT p.product_code AS id, ci.quantity AS cant
         FROM cart_items ci
         INNER JOIN products p ON p.id = ci.product_id
         WHERE ci.cart_id = ?
         ORDER BY ci.added_at`,
        [carts[0].id]
    );
    res.json({ existe: true, items: rows.map(item => ({ id: item.id, cant: Number(item.cant) })) });
}));

app.put("/api/users/:identifier/cart", asyncRoute(async (req, res) => {
    if (!Array.isArray(req.body.items) || req.body.items.length > 100) {
        throw new HttpError(400, "El carrito debe ser una lista de hasta 100 productos.");
    }

    const items = req.body.items.map((item, index) => {
        const productCode = normalizeText(String(item?.id || item?.productCode || ""), `producto ${index + 1}`, 40);
        const quantity = normalizeProductQuantity(item?.cant ?? item?.quantity, `cantidad del producto ${index + 1}`, "kg");
        if (quantity <= 0) {
            throw new HttpError(400, `La cantidad del producto ${index + 1} debe ser mayor que cero.`);
        }
        return { productCode, quantity };
    });
    if (new Set(items.map(item => item.productCode)).size !== items.length) {
        throw new HttpError(400, "No repitas productos en el carrito.");
    }

    await withTransaction(async connection => {
        const userId = await getAuthenticatedUserId(req, connection, req.params.identifier);
        await connection.execute(
            "INSERT INTO carts (user_id) VALUES (?) ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)",
            [userId]
        );
        const [carts] = await connection.execute("SELECT id FROM carts WHERE user_id = ? LIMIT 1", [userId]);
        const cartId = carts[0].id;
        await connection.execute("DELETE FROM cart_items WHERE cart_id = ?", [cartId]);

        for (const item of items) {
            const [products] = await connection.execute(
                "SELECT id, unit_of_measure FROM products WHERE product_code = ? AND status <> 'inactive' LIMIT 1",
                [item.productCode]
            );
            if (!products.length) throw new HttpError(404, `El producto ${item.productCode} no existe o está inactivo.`);
            const quantity = normalizeProductQuantity(item.quantity, "cantidad del carrito", products[0].unit_of_measure);
            await connection.execute(
                "INSERT INTO cart_items (cart_id, product_id, quantity) VALUES (?, ?, ?)",
                [cartId, products[0].id, quantity]
            );
        }
    });

    res.json({ ok: true, mensaje: "Carrito guardado en MySQL." });
}));

app.get("/api/users/:identifier/favorites", asyncRoute(async (req, res) => {
    const userId = await getAuthenticatedUserId(req, pool, req.params.identifier);
    const [rows] = await pool.execute(
        `SELECT p.product_code
         FROM favorites f
         INNER JOIN products p ON p.id = f.product_id
         WHERE f.user_id = ?
         ORDER BY f.created_at`,
        [userId]
    );
    res.json({ productCodes: rows.map(row => row.product_code) });
}));

app.put("/api/users/:identifier/favorites", asyncRoute(async (req, res) => {
    if (!Array.isArray(req.body.productCodes) || req.body.productCodes.length > 200) {
        throw new HttpError(400, "Favoritos debe ser una lista de hasta 200 productos.");
    }
    const productCodes = req.body.productCodes.map((code, index) =>
        normalizeText(String(code || ""), `producto favorito ${index + 1}`, 40)
    );
    if (new Set(productCodes).size !== productCodes.length) {
        throw new HttpError(400, "No repitas productos en favoritos.");
    }

    await withTransaction(async connection => {
        const userId = await getAuthenticatedUserId(req, connection, req.params.identifier);
        await connection.execute("DELETE FROM favorites WHERE user_id = ?", [userId]);
        for (const productCode of productCodes) {
            const [products] = await connection.execute(
                "SELECT id FROM products WHERE product_code = ? AND status <> 'inactive' LIMIT 1",
                [productCode]
            );
            if (!products.length) throw new HttpError(404, `El producto ${productCode} no existe o está inactivo.`);
            await connection.execute(
                "INSERT INTO favorites (user_id, product_id) VALUES (?, ?)",
                [userId, products[0].id]
            );
        }
    });

    res.json({ ok: true, mensaje: "Favoritos guardados en MySQL." });
}));

// =============================================================================
// RUTAS: PRODUCTOS E INVENTARIO
// =============================================================================

app.get("/api/products", asyncRoute(async (req, res) => {
    const [rows] = await pool.query(`${productSelect} WHERE p.status <> 'inactive' ORDER BY p.name`);
    res.json({ products: rows.map(toFrontendProduct) });
}));

app.post("/api/products", asyncRoute(async (req, res) => {
    const name = normalizeText(req.body.name, "nombre", 180);
    const sku = normalizeText(req.body.sku, "SKU", 80);
    const shortName = normalizeText(req.body.shortName, "nombre corto", 120, false);
    const categoryCode = normalizeText(req.body.categoryCode, "categoría", 40);
    const unitOfMeasure = normalizeProductUnit(req.body.unitOfMeasure);
    const sellingPrice = normalizeNumber(req.body.sellingPrice, "precio");
    const previousPrice = normalizeNumber(req.body.previousPrice, "precio anterior", { nullable: true });
    const costPrice = normalizeNumber(req.body.costPrice, "costo");
    const stock = normalizeProductQuantity(req.body.stock, "existencia", unitOfMeasure);
    const minimumStock = normalizeProductQuantity(req.body.minimumStock, "stock mínimo", unitOfMeasure);
    const supplierId = req.body.supplierId === "" ? null : req.body.supplierId;
    const rating = normalizeNumber(req.body.rating ?? 4.8, "calificación");
    const reviewCount = normalizeNumber(req.body.reviewCount ?? 0, "opiniones", { integer: true });
    const guaranteeText = normalizeText(req.body.guaranteeText || "", "garantía", 180, false);
    const imagePath = req.body.imagen || req.body.imagePath || req.body.image_path || null;

    const productCode = `prod-${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
    const product = await withTransaction(async connection => {
        const categoryId = await getCategoryId(connection, categoryCode);
        const suppId = await getSupplierId(connection, supplierId);
        const status = getStockStatus(stock, minimumStock);

        const [result] = await connection.execute(
            `INSERT INTO products
                (product_code, sku, category_id, supplier_id, name, short_name, unit_of_measure,
                 selling_price, previous_price, cost_price, stock, minimum_stock,
                 rating, review_count, guarantee_text, image_path, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [productCode, sku, categoryId, suppId, name, shortName, unitOfMeasure, sellingPrice, previousPrice, costPrice, stock, minimumStock, rating, reviewCount, guaranteeText, imagePath, status]
        );

        if (stock > 0) {
            await connection.execute(
                `INSERT INTO stock_movements (product_id, movement_type, quantity_change, quantity_before, quantity_after, notes)
                 VALUES (?, 'restock', ?, 0, ?, 'Existencia inicial de producto')`,
                [result.insertId, stock, stock]
            );
        }
        return readProduct(connection, productCode);
    });
    res.status(201).json({ product });
}));

app.put("/api/products/:productCode", asyncRoute(async (req, res) => {
    const productCode = normalizeText(req.params.productCode, "código de producto", 40);
    const name = normalizeText(req.body.name, "nombre", 180);
    const sku = normalizeText(req.body.sku, "SKU", 80);
    const shortName = normalizeText(req.body.shortName, "nombre corto", 120, false);
    const categoryCode = normalizeText(req.body.categoryCode, "categoría", 40);
    const unitOfMeasure = normalizeProductUnit(req.body.unitOfMeasure);
    const sellingPrice = normalizeNumber(req.body.sellingPrice, "precio");
    const previousPrice = normalizeNumber(req.body.previousPrice, "precio anterior", { nullable: true });
    const costPrice = normalizeNumber(req.body.costPrice, "costo");
    const stock = normalizeProductQuantity(req.body.stock, "existencia", unitOfMeasure);
    const minimumStock = normalizeProductQuantity(req.body.minimumStock, "stock mínimo", unitOfMeasure);
    const supplierId = req.body.supplierId === "" ? null : req.body.supplierId;
    const imagePath = req.body.imagen || req.body.imagePath || req.body.image_path || null;

    const product = await withTransaction(async connection => {
        const [current] = await connection.execute(
            "SELECT id, product_code, stock FROM products WHERE (product_code = ? OR id = ?) AND status <> 'inactive' FOR UPDATE",
            [productCode, isNaN(Number(productCode)) ? -1 : Number(productCode)]
        );
        if (!current.length) throw new HttpError(404, "El producto no existe o está inactivo.");

        const categoryId = await getCategoryId(connection, categoryCode);
        const suppId = await getSupplierId(connection, supplierId);
        const currentStock = Number(current[0].stock);
        const status = getStockStatus(stock, minimumStock);

        await connection.execute(
            `UPDATE products
             SET sku = ?, category_id = ?, supplier_id = ?, name = ?, short_name = ?, unit_of_measure = ?,
                 selling_price = ?, previous_price = ?, cost_price = ?, stock = ?,
                 minimum_stock = ?, image_path = COALESCE(?, image_path), status = ?
             WHERE id = ?`,
            [sku, categoryId, suppId, name, shortName, unitOfMeasure, sellingPrice, previousPrice, costPrice, stock, minimumStock, imagePath, status, current[0].id]
        );

        if (stock !== currentStock) {
            await connection.execute(
                `INSERT INTO stock_movements (product_id, movement_type, quantity_change, quantity_before, quantity_after, notes)
                 VALUES (?, 'adjustment', ?, ?, ?, 'Ajuste desde panel de inventario')`,
                [current[0].id, stock - currentStock, currentStock, stock]
            );
        }
        return readProduct(connection, current[0].product_code);
    });
    res.json({ product });
}));

app.patch("/api/products/:productCode/stock", asyncRoute(async (req, res) => {
    const productCode = normalizeText(req.params.productCode, "código de producto", 40);
    const delta = Number(req.body?.delta);
    const notes = normalizeText(req.body?.notes || "Ajuste manual de inventario", "nota", 500, false);

    const product = await withTransaction(async connection => {
        const [rows] = await connection.execute(
            "SELECT id, product_code, unit_of_measure, stock, minimum_stock FROM products WHERE (product_code = ? OR id = ?) AND status <> 'inactive' FOR UPDATE",
            [productCode, isNaN(Number(productCode)) ? -1 : Number(productCode)]
        );
        if (!rows.length) throw new HttpError(404, "El producto no existe o está inactivo.");

        const quantityDelta = normalizeProductQuantity(delta, "ajuste de existencias", rows[0].unit_of_measure, { allowNegative: true });
        if (quantityDelta === 0) throw new HttpError(400, "El ajuste de existencias no puede ser cero.");
        const before = Number(rows[0].stock);
        const after = Number((before + quantityDelta).toFixed(2));
        if (after < 0) throw new HttpError(409, "El ajuste dejaría el inventario en negativo.");

        const status = getStockStatus(after, Number(rows[0].minimum_stock));
        await connection.execute("UPDATE products SET stock = ?, status = ? WHERE id = ?", [after, status, rows[0].id]);
        await connection.execute(
            `INSERT INTO stock_movements (product_id, movement_type, quantity_change, quantity_before, quantity_after, notes)
             VALUES (?, 'adjustment', ?, ?, ?, ?)`,
            [rows[0].id, quantityDelta, before, after, notes]
        );
        return readProduct(connection, rows[0].product_code);
    });
    res.json({ product });
}));

app.delete("/api/products", asyncRoute(async (req, res) => {
    const deletedCount = await withTransaction(async connection => {
        await deleteProductRelations(connection);
        const [result] = await connection.execute("DELETE FROM products");
        return result.affectedRows;
    });
    res.json({
        ok: true,
        deletedAll: true,
        deletedCount,
        message: "Todos los productos han sido borrados de la base de datos MySQL."
    });
}));

app.delete("/api/products/:productCode", asyncRoute(async (req, res) => {
    const productCode = normalizeText(req.params.productCode, "código de producto", 40);
    const result = await withTransaction(async connection => {
        const [products] = await connection.execute(
            "SELECT id, product_code FROM products WHERE (product_code = ? OR id = ?) LIMIT 1",
            [productCode, isNaN(Number(productCode)) ? -1 : Number(productCode)]
        );
        if (!products.length) throw new HttpError(404, "El producto no existe.");

        const productId = products[0].id;
        await deleteProductRelations(connection, productId);
        const [result] = await connection.execute("DELETE FROM products WHERE id = ?", [productId]);

        return { deleted: result.affectedRows === 1, productId };
    });

    res.json(result);
}));

// =============================================================================
// RUTAS: PROVEEDORES (suppliers)
// =============================================================================

app.get("/api/suppliers", asyncRoute(async (req, res) => {
    const [rows] = await pool.query(
        `SELECT id, name, contact_name, business_category, phone, email, payment_terms, status
         FROM suppliers WHERE status = 'active' ORDER BY name`
    );
    res.json({
        suppliers: rows.map(s => ({
            id: s.id,
            nombre: s.name,
            contacto: s.contact_name,
            categoria: s.business_category,
            telefono: s.phone,
            email: s.email,
            terminoPago: s.payment_terms || "Crédito 15 días",
            estado: s.status === "active" ? "activo" : "inactivo"
        }))
    });
}));


app.delete("/api/suppliers/:id", asyncRoute(async (req, res) => {
    const id = Number(req.params.id);
    if (!id) throw new HttpError(400, "ID de proveedor inválido.");
    await pool.execute("UPDATE suppliers SET status = 'inactive' WHERE id = ?", [id]);
    invalidateCache("suppliers");
    res.status(204).send();
}));

app.put("/api/suppliers/:id", asyncRoute(async (req, res) => {
    const id = Number(req.params.id);
    if (!id) throw new HttpError(400, "ID de proveedor inválido.");
    const name = normalizeText(req.body.nombre || req.body.name, "nombre de proveedor", 180);
    const contact = normalizeText(req.body.contacto || req.body.contact_name, "contacto", 150);
    const category = normalizeText(req.body.categoria || req.body.business_category, "categoría", 120);
    const phone = normalizeText(req.body.telefono || req.body.phone, "teléfono", 30);
    const email = normalizeText(req.body.email, "correo", 254).toLowerCase();
    const terms = normalizeText(req.body.terminoPago || req.body.payment_terms, "términos de pago", 100, false) || "Crédito 15 días";

    const [result] = await pool.execute(
        `UPDATE suppliers 
         SET name = ?, contact_name = ?, business_category = ?, phone = ?, email = ?, payment_terms = ?
         WHERE id = ?`,
        [name, contact, category, phone, email, terms, id]
    );
    if (!result.affectedRows) throw new HttpError(404, "Proveedor no encontrado.");
    invalidateCache("suppliers");
    res.json({ ok: true, mensaje: "Proveedor actualizado con éxito en MySQL." });
}));

app.post("/api/suppliers", asyncRoute(async (req, res) => {
    const name = normalizeText(req.body.nombre || req.body.name, "nombre de proveedor", 180);
    const contact = normalizeText(req.body.contacto || req.body.contact_name, "contacto", 150);
    const category = normalizeText(req.body.categoria || req.body.business_category, "categoría", 120);
    const phone = normalizeText(req.body.telefono || req.body.phone, "teléfono", 30);
    const email = normalizeText(req.body.email, "correo", 254).toLowerCase();
    const terms = normalizeText(req.body.terminoPago || req.body.payment_terms, "términos de pago", 100, false) || "Crédito 15 días";

    const [resInsert] = await pool.execute(
        `INSERT INTO suppliers (name, contact_name, business_category, phone, email, payment_terms, status)
         VALUES (?, ?, ?, ?, ?, ?, 'active')`,
        [name, contact, category, phone, email, terms]
    );

    res.status(201).json({
        supplier: {
            id: resInsert.insertId,
            nombre: name,
            contacto: contact,
            categoria: category,
            telefono: phone,
            email,
            terminoPago: terms,
            estado: "activo"
        }
    });
}));

// =============================================================================
// RUTAS: SOLICITUDES DE ABASTECIMIENTO A PROVEEDORES
// =============================================================================

app.get("/api/supplier-orders", asyncRoute(async (req, res) => {
    const [rows] = await pool.query(
        `SELECT
            so.order_number,
            so.expected_delivery_date,
            DATE_FORMAT(so.expected_delivery_date, '%Y-%m-%d') AS expected_delivery_date_text,
            so.status,
            so.notes,
            so.created_at,
            s.id AS supplier_id,
            s.name AS supplier_name,
            s.email AS supplier_email,
            p.product_code,
            p.sku,
            p.name AS product_name,
            soi.quantity
         FROM supplier_orders so
         INNER JOIN suppliers s ON s.id = so.supplier_id
         INNER JOIN supplier_order_items soi ON soi.supplier_order_id = so.id
         INNER JOIN products p ON p.id = soi.product_id
         ORDER BY so.created_at DESC, so.order_number, p.name`
    );

    const orders = new Map();
    rows.forEach(row => {
        let order = orders.get(row.order_number);
        if (!order) {
            order = {
                orderNumber: row.order_number,
                supplierId: String(row.supplier_id),
                supplierName: row.supplier_name,
                supplierEmail: row.supplier_email,
                expectedDeliveryDate: row.expected_delivery_date_text,
                status: row.status,
                notes: row.notes || "",
                createdAt: row.created_at,
                items: []
            };
            orders.set(row.order_number, order);
        }
        order.items.push({
            productCode: row.product_code,
            sku: row.sku,
            productName: row.product_name,
            quantity: Number(row.quantity)
        });
    });

    res.json({ orders: Array.from(orders.values()) });
}));

app.post("/api/supplier-orders", asyncRoute(async (req, res) => {
    const supplierId = normalizeNumber(req.body.supplierId, "proveedor", { integer: true });
    if (supplierId < 1) throw new HttpError(400, "Selecciona un proveedor válido.");

    const expectedDeliveryDate = normalizeText(req.body.expectedDeliveryDate, "fecha de entrega", 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(expectedDeliveryDate)) {
        throw new HttpError(400, "La fecha de entrega debe tener el formato AAAA-MM-DD.");
    }
    const parsedDate = new Date(`${expectedDeliveryDate}T00:00:00.000Z`);
    if (!Number.isFinite(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== expectedDeliveryDate) {
        throw new HttpError(400, "La fecha de entrega no es válida.");
    }

    const notes = normalizeText(req.body.notes || "", "notas", 500, false);
    if (!Array.isArray(req.body.items) || req.body.items.length === 0) {
        throw new HttpError(400, "Agrega al menos un producto a la solicitud.");
    }
    if (req.body.items.length > 100) {
        throw new HttpError(400, "La solicitud no puede contener más de 100 productos.");
    }

    const items = req.body.items.map((item, index) => {
        const productCode = normalizeText(item?.productCode, `código del producto ${index + 1}`, 40);
        const quantity = normalizeNumber(item?.quantity, `cantidad del producto ${index + 1}`, { integer: true });
        if (quantity < 1 || quantity > 2147483647) {
            throw new HttpError(400, `La cantidad del producto ${index + 1} debe ser mayor que cero.`);
        }
        return { productCode, quantity };
    });
    if (new Set(items.map(item => item.productCode)).size !== items.length) {
        throw new HttpError(400, "No repitas un producto; cambia su cantidad en una sola línea.");
    }

    const orderNumber = `SF-AB-${crypto.randomUUID().replace(/-/g, "").slice(0, 16).toUpperCase()}`;
    const order = await withTransaction(async connection => {
        const [suppliers] = await connection.execute(
            "SELECT id, name, email FROM suppliers WHERE id = ? AND status = 'active' FOR UPDATE",
            [supplierId]
        );
        if (!suppliers.length) throw new HttpError(404, "El proveedor seleccionado no existe o está inactivo.");

        const productRows = [];
        for (const item of items) {
            const [products] = await connection.execute(
                `SELECT id, product_code, sku, name
                 FROM products
                 WHERE product_code = ? AND supplier_id = ? AND status <> 'inactive'
                 FOR UPDATE`,
                [item.productCode, supplierId]
            );
            if (!products.length) {
                throw new HttpError(400, `El producto ${item.productCode} no pertenece al proveedor seleccionado o está inactivo.`);
            }
            productRows.push({ ...products[0], quantity: item.quantity });
        }

        const [insertedOrder] = await connection.execute(
            `INSERT INTO supplier_orders
                (order_number, supplier_id, expected_delivery_date, status, notes)
             VALUES (?, ?, ?, 'requested', ?)`,
            [orderNumber, supplierId, expectedDeliveryDate, notes]
        );

        for (const item of productRows) {
            await connection.execute(
                `INSERT INTO supplier_order_items (supplier_order_id, product_id, quantity)
                 VALUES (?, ?, ?)`,
                [insertedOrder.insertId, item.id, item.quantity]
            );
        }

        return {
            orderNumber,
            supplierId: String(suppliers[0].id),
            supplierName: suppliers[0].name,
            supplierEmail: suppliers[0].email,
            expectedDeliveryDate,
            status: "requested",
            notes: notes || "",
            items: productRows.map(item => ({
                productCode: item.product_code,
                sku: item.sku,
                productName: item.name,
                quantity: item.quantity
            }))
        };
    });

    res.status(201).json({ order });
}));

app.patch("/api/supplier-orders/:orderNumber/status", asyncRoute(async (req, res) => {
    const orderNumber = normalizeText(req.params.orderNumber, "número de solicitud", 50);
    const status = normalizeText(req.body.status, "estado", 20);
    if (!["received", "cancelled"].includes(status)) {
        throw new HttpError(400, "El estado debe ser received o cancelled.");
    }

    await withTransaction(async connection => {
        const [orders] = await connection.execute(
            "SELECT id, status FROM supplier_orders WHERE order_number = ? FOR UPDATE",
            [orderNumber]
        );
        if (!orders.length) throw new HttpError(404, "No se encontró la solicitud de abastecimiento.");
        if (orders[0].status !== "requested") {
            throw new HttpError(409, "Solo se pueden recibir o cancelar solicitudes pendientes.");
        }

        if (status === "received") {
            const [items] = await connection.execute(
                `SELECT p.id, p.product_code, p.name, p.stock, p.minimum_stock, p.status, soi.quantity
                 FROM supplier_order_items soi
                 INNER JOIN products p ON p.id = soi.product_id
                 WHERE soi.supplier_order_id = ?
                 FOR UPDATE`,
                [orders[0].id]
            );
            if (!items.length) throw new HttpError(409, "La solicitud no tiene productos para recibir.");

            for (const item of items) {
                const before = Number(item.stock);
                const quantity = Number(item.quantity);
                const after = before + quantity;
                if (after > 4294967295) {
                    throw new HttpError(409, `La recepción excede la capacidad de inventario para "${item.name}".`);
                }
                const productStatus = item.status === "inactive"
                    ? "inactive"
                    : getStockStatus(after, Number(item.minimum_stock));
                await connection.execute(
                    "UPDATE products SET stock = ?, status = ? WHERE id = ?",
                    [after, productStatus, item.id]
                );
                await connection.execute(
                    `INSERT INTO stock_movements
                        (product_id, movement_type, quantity_change, quantity_before, quantity_after, notes)
                     VALUES (?, 'restock', ?, ?, ?, ?)`,
                    [item.id, quantity, before, after, `Recepción de solicitud ${orderNumber}`]
                );
            }
        }

        await connection.execute(
            "UPDATE supplier_orders SET status = ? WHERE id = ?",
            [status, orders[0].id]
        );
    });

    invalidateCache();
    res.json({ ok: true, orderNumber, status });
}));

// =============================================================================
// RUTAS: PEDIDOS Y CHECKOUT (3FN: orders, order_items, payments, deliveries)
// =============================================================================

app.post("/api/orders", asyncRoute(async (req, res) => {
    const body = req.body;
    if (!body || !Array.isArray(body.articulos) || !body.articulos.length) {
        throw new HttpError(400, "El pedido debe contener al menos un artículo.");
    }

    const orderResult = await withTransaction(async connection => {
        // 1. Asociar el pedido a la cuenta autenticada
        const sessionUser = getSessionUser(req);
        const customerEmail = normalizeText(body.clienteEmail || "", "correo", 254).toLowerCase();
        const [uRows] = await connection.execute(
            "SELECT id, full_name, email, phone FROM users WHERE id = ? AND is_active = TRUE LIMIT 1",
            [sessionUser.id]
        );
        if (!uRows.length || uRows[0].email.toLowerCase() !== customerEmail) {
            throw new HttpError(403, "La sesión no corresponde al cliente del pedido.");
        }
        const userId = uRows[0].id;
        const customerName = uRows[0].full_name;
        const customerPhone = normalizeText(body.clienteTelefono || uRows[0].phone || "", "teléfono cliente", 30, false) || "7225550192";

        const [membershipRows] = await connection.execute(
            `SELECT id FROM club_memberships
             WHERE user_id = ? AND status = 'active' AND expires_at > NOW()
             LIMIT 1 FOR UPDATE`,
            [userId]
        );
        const isClubMember = membershipRows.length > 0;

        // 2. Resolver dirección o sucursal
        const fulfillmentType = body.tipoEntrega === "sucursal" ? "pickup" : "home";
        let addressId = null;
        let pickupBranchId = null;

        if (fulfillmentType === "home") {
            const street = normalizeText(body.calle || "", "calle", 180);
            const neighborhood = normalizeText(body.colonia || "", "colonia", 120);
            const postalCode = normalizeText(body.cp || "", "código postal", 12);
            const city = normalizeText(body.ciudad || "Toluca", "ciudad", 120);
            const phone = normalizeText(customerPhone, "teléfono", 30);
            const references = normalizeText(body.referencias || "", "referencias", 500, false);
            const [addrRows] = await connection.execute(
                "SELECT id FROM addresses WHERE user_id = ? AND is_default = TRUE LIMIT 1 FOR UPDATE",
                [userId]
            );
            if (addrRows.length) {
                addressId = addrRows[0].id;
                await connection.execute(
                    `UPDATE addresses
                     SET recipient_name = ?, phone = ?, street = ?, neighborhood = ?, postal_code = ?, city = ?, references_text = ?
                     WHERE id = ?`,
                    [customerName, phone, street, neighborhood, postalCode, city, references, addressId]
                );
            } else {
                const [newAddr] = await connection.execute(
                    `INSERT INTO addresses (user_id, recipient_name, phone, street, neighborhood, postal_code, city, references_text, is_default)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, TRUE)`,
                    [userId, customerName, phone, street, neighborhood, postalCode, city, references]
                );
                addressId = newAddr.insertId;
            }
        } else {
            const [branchRows] = await connection.execute(
                "SELECT id FROM pickup_branches WHERE is_active = TRUE LIMIT 1"
            );
            if (branchRows.length) pickupBranchId = branchRows[0].id;
        }

        // 3. Validar disponibilidad y costo de productos
        let subtotalCalculado = 0;
        let costoTotalCalculado = 0;
        const itemsToInsert = [];

        for (const item of body.articulos) {
            const codeOrId = String(item.id || item.productCode || "").trim();
            const requestedQuantity = item.cant ?? item.cantidad ?? item.qty ?? 1;

            const [pRows] = await connection.execute(
                `SELECT id, product_code, name, sku, unit_of_measure, selling_price, cost_price, stock, minimum_stock
                 FROM products
                 WHERE (product_code = ? OR id = ?) AND status <> 'inactive'
                 FOR UPDATE`,
                [codeOrId, isNaN(Number(codeOrId)) ? 0 : Number(codeOrId)]
            );

            if (!pRows.length) {
                throw new HttpError(404, `El producto "${item.nombre || codeOrId}" ya no se encuentra en el catálogo.`);
            }

            const prod = pRows[0];
            const qty = normalizeProductQuantity(requestedQuantity, `cantidad de ${prod.name}`, prod.unit_of_measure);
            if (qty <= 0) throw new HttpError(400, `La cantidad de "${prod.name}" debe ser mayor que cero.`);
            const stockActual = Number(prod.stock);
            if (stockActual < qty) {
                throw new HttpError(409, `Existencias insuficientes para "${prod.name}". Disponibles: ${stockActual}.`);
            }

            const nuevoStock = stockActual - qty;
            const newStatus = getStockStatus(nuevoStock, Number(prod.minimum_stock));

            // Actualizar stock de producto
            await connection.execute("UPDATE products SET stock = ?, status = ? WHERE id = ?", [nuevoStock, newStatus, prod.id]);

            // Kardex (stock_movements)
            await connection.execute(
                `INSERT INTO stock_movements (product_id, changed_by, movement_type, quantity_change, quantity_before, quantity_after, notes)
                 VALUES (?, ?, 'sale', ?, ?, ?, ?)`,
                [prod.id, userId, -qty, stockActual, nuevoStock, `Venta en orden ${body.id || "web"}`]
            );

            const unitPrice = Number(prod.selling_price);
            const unitCost = Number(prod.cost_price);
            const lineTotal = Number((unitPrice * qty).toFixed(2));

            subtotalCalculado += lineTotal;
            costoTotalCalculado += unitCost * qty;

            itemsToInsert.push({
                productId: prod.id,
                unitOfMeasure: prod.unit_of_measure,
                quantity: qty,
                unitPrice,
                unitCost,
                lineTotal
            });
        }

        // 4. Calcular importes finales
        const requestedClubDiscount = normalizeNumber(body.descuentoClub || 0, "descuento Club");
        const requestedDiscount = normalizeNumber(body.descuento || 0, "descuento");
        const clubDiscount = isClubMember ? Math.min(subtotalCalculado, requestedClubDiscount) : 0;
        const discountTotal = Math.min(
            Math.max(0, subtotalCalculado - clubDiscount),
            Math.max(0, requestedDiscount - requestedClubDiscount)
        );
        const freeShippingMinimum = isClubMember ? 299 : 499;
        const shippingCost = fulfillmentType === "pickup" || subtotalCalculado >= freeShippingMinimum ? 0 : 35.00;
        const totalFinal = Math.max(0, subtotalCalculado - discountTotal - clubDiscount + shippingCost);
        const orderNumber = (body.id && String(body.id).startsWith("SF-")) ? body.id : `SF-${Math.floor(10000 + Math.random() * 90000)}`;
        const deliveryWindow = fulfillmentType === "home"
            ? normalizeText(body.deliveryWindow || "", "horario de entrega", 80, false)
            : null;

        // 5. Insertar orden (orders)
        const [orderRes] = await connection.execute(
            `INSERT INTO orders
                (order_number, user_id, fulfillment_type, delivery_window, address_id, pickup_branch_id,
                 status, subtotal, discount_total, club_discount, shipping_cost,
                 total, total_cost, club_member_at_purchase, club_savings, points_earned, notes)
             VALUES (?, ?, ?, ?, ?, ?, 'pendiente', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                orderNumber, userId, fulfillmentType, deliveryWindow, addressId, pickupBranchId,
                subtotalCalculado, discountTotal, clubDiscount, shippingCost,
                totalFinal, costoTotalCalculado, isClubMember,
                isClubMember ? normalizeNumber(body.ahorroClub || 0, "ahorro Club") : 0,
                isClubMember ? Math.floor(totalFinal / 10) * 2 : 0,
                normalizeText(body.referencias || "", "notas", 500, false)
            ]
        );
        const orderId = orderRes.insertId;

        // 6. Insertar detalle de artículos (order_items)
        for (const it of itemsToInsert) {
            await connection.execute(
                `INSERT INTO order_items (order_id, product_id, unit_of_measure, quantity, unit_price, unit_cost, discount_amount, line_total)
                 VALUES (?, ?, ?, ?, ?, ?, 0.00, ?)`,
                [orderId, it.productId, it.unitOfMeasure, it.quantity, it.unitPrice, it.unitCost, it.lineTotal]
            );
        }

        // 7. Insertar pago (payments)
        let method = "card";
        if (body.metodoPago === "Efectivo" || body.metodoPago === "contraentrega") method = "cash_on_delivery";
        if (body.metodoPago === "PayPal" || body.metodoPago === "paypal") method = "paypal";

        await connection.execute(
            `INSERT INTO payments (order_id, payment_method, status, amount, transaction_reference, paid_at)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [orderId, method, body.pagado ? "paid" : "pending", totalFinal, body.paypalOrderId || `TX-${crypto.randomUUID().slice(0, 10)}`, body.pagado ? new Date() : null]
        );

        // 8. Crear registro de logística (deliveries)
        await connection.execute(
            `INSERT INTO deliveries (order_id, status) VALUES (?, 'waiting')`,
            [orderId]
        );

        // 9. Actualizar puntos del club si aplica
        if (isClubMember) {
            const pts = Math.floor(totalFinal / 10) * 2;
            const savings = normalizeNumber(body.ahorroClub || 0, "ahorro Club");
            await connection.execute(
                `UPDATE club_memberships
                 SET points = points + ?, accumulated_savings = accumulated_savings + ?
                 WHERE user_id = ?`,
                [pts, savings, userId]
            );
        }

        const [carts] = await connection.execute("SELECT id FROM carts WHERE user_id = ? LIMIT 1", [userId]);
        if (carts.length) {
            await connection.execute("DELETE FROM cart_items WHERE cart_id = ?", [carts[0].id]);
        }

        return {
            id: orderNumber,
            dbId: orderId,
            total: totalFinal,
            estado: "pendiente",
            fecha: new Date().toISOString()
        };
    });

    res.status(201).json({ order: orderResult, mensaje: "Pedido guardado y procesado en la base de datos." });
}));

app.get("/api/orders", asyncRoute(async (req, res) => {
    const [rows] = await pool.query(
        `SELECT * FROM v_orders_full ORDER BY placed_at DESC`
    );

    // Obtener artículos para cada pedido
    const ordersWithItems = await Promise.all(rows.map(async o => {
        const [items] = await pool.execute(
            `SELECT oi.id, oi.unit_of_measure, oi.quantity, oi.unit_price, oi.line_total, p.product_code, p.name
             FROM order_items oi
             INNER JOIN products p ON p.id = oi.product_id
             WHERE oi.order_id = ?`,
            [o.id]
        );

        return {
            id: o.order_number,
            dbId: o.id,
            fecha: o.placed_at,
            clienteNombre: o.customer_name,
            clienteEmail: o.customer_email,
            clienteTelefono: o.customer_phone,
            direccion: o.delivery_address,
            referencias: o.delivery_references,
            estado: o.status,
            tipoEntrega: o.fulfillment_type === "pickup" ? "sucursal" : "domicilio",
            horarioEntrega: o.delivery_window,
            metodoPago: o.payment_method === "cash_on_delivery" ? "Efectivo" : (o.payment_method === "paypal" ? "PayPal" : "Tarjeta"),
            pagado: o.payment_status === "paid",
            total: Number(o.total),
            costo: Number(o.total_cost),
            ganancia: Number(o.profit),
            membresiaClub: Boolean(o.club_member_at_purchase),
            descuentoClub: Number(o.club_discount),
            ahorroClub: Number(o.club_savings),
            puntos: Number(o.points_earned),
            articulos: items.map(i => ({
                id: i.product_code,
                nombre: i.name,
                unidad: i.unit_of_measure,
                cant: Number(i.quantity),
                precio: Number(i.unit_price),
                lineTotal: Number(i.line_total)
            }))
        };
    }));

    res.json({ orders: ordersWithItems });
}));

app.get("/api/orders/user/:identifier", asyncRoute(async (req, res) => {
    const ident = req.params.identifier.trim().toLowerCase();
    await getAuthenticatedUserId(req, pool, ident);
    const isId = !isNaN(Number(ident));

    const [rows] = await pool.execute(
        `SELECT * FROM v_orders_full WHERE ${isId ? "user_id = ?" : "customer_email = ?"} ORDER BY placed_at DESC`,
        [isId ? Number(ident) : ident]
    );

    const orders = await Promise.all(rows.map(async o => {
        const [items] = await pool.execute(
            `SELECT oi.quantity, oi.unit_of_measure, oi.unit_price, oi.line_total, p.product_code, p.name
             FROM order_items oi
             INNER JOIN products p ON p.id = oi.product_id
             WHERE oi.order_id = ?`,
            [o.id]
        );

        return {
            id: o.order_number,
            fecha: o.placed_at,
            clienteNombre: o.customer_name,
            clienteEmail: o.customer_email,
            direccion: o.delivery_address,
            referencias: o.delivery_references,
            estado: o.status,
            tipoEntrega: o.fulfillment_type === "pickup" ? "sucursal" : "domicilio",
            horarioEntrega: o.delivery_window,
            metodoPago: o.payment_method === "cash_on_delivery" ? "Efectivo" : (o.payment_method === "paypal" ? "PayPal" : "Tarjeta"),
            pagado: o.payment_status === "paid",
            total: Number(o.total),
            articulos: items.map(i => ({
                id: i.product_code,
                nombre: i.name,
                unidad: i.unit_of_measure,
                cant: Number(i.quantity),
                precio: Number(i.unit_price)
            }))
        };
    }));

    res.json({ orders });
}));

app.patch("/api/orders/:orderNumber/status", asyncRoute(async (req, res) => {
    const orderNumber = req.params.orderNumber.trim();
    const nuevoEstado = normalizeText(req.body.estado, "estado", 40);

    const validos = ["pendiente", "preparando", "en_camino", "en_reparto", "entregado", "cancelado"];
    if (!validos.includes(nuevoEstado)) {
        throw new HttpError(400, `Estado no válido. Opciones: ${validos.join(", ")}`);
    }

    await withTransaction(async connection => {
        const [rows] = await connection.execute(
            "SELECT id FROM orders WHERE order_number = ? LIMIT 1 FOR UPDATE",
            [orderNumber]
        );
        if (!rows.length) throw new HttpError(404, "El pedido no fue encontrado.");

        const orderId = rows[0].id;
        await connection.execute("UPDATE orders SET status = ? WHERE id = ?", [nuevoEstado, orderId]);

        // Mapear estado de logística
        let delivStatus = "waiting";
        if (nuevoEstado === "preparando") delivStatus = "assigned";
        if (nuevoEstado === "en_camino" || nuevoEstado === "en_reparto") delivStatus = "in_transit";
        if (nuevoEstado === "entregado") delivStatus = "delivered";
        if (nuevoEstado === "cancelado") delivStatus = "cancelled";

        await connection.execute(
            "UPDATE deliveries SET status = ?, delivered_at = ? WHERE order_id = ?",
            [delivStatus, nuevoEstado === "entregado" ? new Date() : null, orderId]
        );
    });

    res.json({ ok: true, mensaje: `Orden ${orderNumber} actualizada a ${nuevoEstado} en base de datos.` });
}));

// =============================================================================
// RUTAS: QUEJAS Y RECLAMACIONES (complaints)
// =============================================================================

app.post("/api/complaints", asyncRoute(async (req, res) => {
    const tipo = normalizeText(req.body.tipo || req.body.tipoReporte, "motivo del reporte", 120);
    const desc = normalizeText(req.body.descripcion || req.body.descripcionQueja, "descripción", 2000);
    const email = normalizeText(req.body.email || req.body.emailContacto, "correo electrónico", 254).toLowerCase();
    const nombre = normalizeText(req.body.nombre || req.body.nombreContacto, "nombre completo", 150);
    const orderNum = normalizeText(req.body.pedidoAsociado || req.body.orderNumber || "", "pedido asociado", 50, false);

    const ticketNumber = `TKT-${Math.floor(1000 + Math.random() * 9000)}`;

    const complaint = await withTransaction(async connection => {
        // Encontrar o crear usuario
        const [uRows] = await connection.execute("SELECT id FROM users WHERE email = ? LIMIT 1", [email]);
        let userId = null;
        if (uRows.length) {
            userId = uRows[0].id;
        } else {
            const [uNew] = await connection.execute(
                "INSERT INTO users (role_id, full_name, email, password_hash) VALUES (1, ?, ?, ?)",
                [nombre, email, hashPassword("12345678")]
            );
            userId = uNew.insertId;
        }

        // Buscar pedido si fue provisto
        let orderId = null;
        if (orderNum && orderNum !== "Sin pedido específico") {
            const cleanNum = orderNum.replace("#", "").trim();
            const [oRows] = await connection.execute("SELECT id FROM orders WHERE order_number = ? LIMIT 1", [cleanNum]);
            if (oRows.length) orderId = oRows[0].id;
        }

        await connection.execute(
            `INSERT INTO complaints (ticket_number, user_id, order_id, complaint_type, description, status)
             VALUES (?, ?, ?, ?, ?, 'recibida')`,
            [ticketNumber, userId, orderId, tipo, desc]
        );

        return {
            folio: ticketNumber,
            tipo,
            descripcion: desc,
            clienteNombre: nombre,
            clienteEmail: email,
            pedidoAsociado: orderNum || "Sin pedido específico",
            estado: "recibida",
            fecha: new Date().toISOString()
        };
    });

    res.status(201).json({ queja: complaint, mensaje: "Queja registrada exitosamente en base de datos." });
}));

app.get("/api/complaints", asyncRoute(async (req, res) => {
    const [rows] = await pool.query("SELECT * FROM v_complaints_full ORDER BY created_at DESC");
    res.json({
        quejas: rows.map(q => ({
            id: q.id,
            folio: q.ticket_number,
            clienteNombre: q.customer_name,
            clienteEmail: q.customer_email,
            pedidoAsociado: q.order_number || "Sin pedido específico",
            tipo: q.complaint_type,
            descripcion: q.description,
            estado: q.status,
            respuesta: q.response || "",
            respondidoPor: q.responded_by_name || "",
            fecha: q.created_at,
            fechaRespuesta: q.responded_at
        }))
    });
}));

app.patch("/api/complaints/:ticketNumber/response", asyncRoute(async (req, res) => {
    const ticket = req.params.ticketNumber.trim();
    const status = normalizeText(req.body.estado, "estado", 40);
    const responseText = normalizeText(req.body.respuesta, "respuesta", 2000, false);

    const [adminRows] = await pool.execute("SELECT id FROM users WHERE role_id = 2 LIMIT 1");
    const adminId = adminRows.length ? adminRows[0].id : null;

    const numId = !isNaN(Number(ticket)) ? Number(ticket) : -1;
    const [result] = await pool.execute(
        `UPDATE complaints
         SET status = ?, response = ?, responded_by = ?, responded_at = NOW()
         WHERE ticket_number = ? OR id = ?`,
        [status, responseText, adminId, ticket, numId]
    );

    if (!result.affectedRows) throw new HttpError(404, "Ticket de queja no encontrado.");
    res.json({ ok: true, mensaje: "Respuesta guardada en base de datos." });
}));

app.delete("/api/complaints/:id", asyncRoute(async (req, res) => {
    const id = req.params.id.trim();
    const numId = !isNaN(Number(id)) ? Number(id) : -1;
    const [result] = await pool.execute(
        `DELETE FROM complaints WHERE id = ? OR ticket_number = ?`,
        [numId, id]
    );
    if (!result.affectedRows) throw new HttpError(404, "Ticket de queja no encontrado.");
    res.json({ ok: true, mensaje: "Queja eliminada de la base de datos MySQL." });
}));

// =============================================================================
// RUTAS: REPORTES, VENTAS Y DASHBOARD (Datos 100% reales calculados de la BD)
// =============================================================================

app.get("/api/reports/sales", asyncRoute(async (req, res) => {
    const [rows] = await pool.query(
        `SELECT 
            o.id,
            o.order_number,
            o.placed_at,
            u.full_name AS customer_name,
            p.payment_method,
            o.total,
            o.total_cost,
            (o.total - o.total_cost) AS profit
         FROM orders o
         INNER JOIN users u ON u.id = o.user_id
         LEFT JOIN payments p ON p.order_id = o.id
         WHERE o.status <> 'cancelado'
         ORDER BY o.placed_at DESC`
    );

    let totalIngresos = 0;
    let totalCostos = 0;
    let totalGanancia = 0;

    const ventas = rows.map(r => {
        const tot = Number(r.total);
        const cost = Number(r.total_cost);
        const gan = Number(r.profit);

        totalIngresos += tot;
        totalCostos += cost;
        totalGanancia += gan;

        return {
            id: `VENTA-${r.order_number.replace("SF-", "")}`,
            ordenId: r.order_number,
            fecha: new Date(r.placed_at).toISOString().split("T")[0],
            cliente: r.customer_name,
            metodo: r.payment_method === "cash_on_delivery" ? "Efectivo" : (r.payment_method === "paypal" ? "PayPal" : "Tarjeta"),
            total: tot,
            costo: cost,
            ganancia: gan
        };
    });

    res.json({
        ventas,
        kpis: {
            totalIngresos,
            totalCostos,
            totalGanancia,
            promedioTicket: ventas.length ? totalIngresos / ventas.length : 0,
            totalVentas: ventas.length
        }
    });
}));

app.get("/api/reports/dashboard", asyncRoute(async (req, res) => {
    // 1. Ventas del día
    const [salesToday] = await pool.query(
        `SELECT COALESCE(SUM(total), 0) AS ventas_hoy
         FROM orders
         WHERE DATE(placed_at) = CURDATE() AND status <> 'cancelado'`
    );

    // 2. Pedidos pendientes y activos
    const [pendingOrders] = await pool.query(
        `SELECT COUNT(*) AS total_pendientes
         FROM orders WHERE status IN ('pendiente', 'preparando', 'en_camino', 'en_reparto')`
    );

    // 3. Productos críticos
    const [lowStock] = await pool.query(
        `SELECT COUNT(*) AS criticos FROM products WHERE stock <= minimum_stock AND status <> 'inactive'`
    );

    // 4. Últimos pedidos
    const [recent] = await pool.query(
        `SELECT o.order_number, u.full_name, o.total, o.status
         FROM orders o
         INNER JOIN users u ON u.id = o.user_id
         ORDER BY o.placed_at DESC LIMIT 5`
    );

    res.json({
        ventasHoy: Number(salesToday[0].ventas_hoy),
        pedidosPendientes: Number(pendingOrders[0].total_pendientes),
        stockCritico: Number(lowStock[0].criticos),
        ultimosPedidos: recent.map(r => ({
            id: r.order_number,
            clienteNombre: r.full_name,
            total: Number(r.total),
            estado: r.status
        }))
    });
}));

// =============================================================================
// RUTAS: MEMBRESÍA CLUB SÚPERFRESKO
// =============================================================================

app.get("/api/club/:identifier", asyncRoute(async (req, res) => {
    const ident = req.params.identifier.trim().toLowerCase();
    await getAuthenticatedUserId(req, pool, ident);
    const isId = !isNaN(Number(ident));

    const [rows] = await pool.execute(
        `SELECT cm.*, u.full_name, u.email
         FROM club_memberships cm
         INNER JOIN users u ON u.id = cm.user_id
         WHERE ${isId ? "cm.user_id = ?" : "u.email = ?"} LIMIT 1`,
        [isId ? Number(ident) : ident]
    );

    if (!rows.length) {
        return res.json({ activo: false, puntos: 0, ahorro: 0, ahorroMes: 0, pruebaUtilizada: false });
    }

    const c = rows[0];
    const [savingsRows] = await pool.execute(
        `SELECT COALESCE(SUM(club_savings), 0) AS savings_this_month
         FROM orders
         WHERE user_id = ? AND placed_at >= DATE_FORMAT(CURDATE(), '%Y-%m-01')`,
        [c.user_id]
    );
    res.json({
        activo: c.status === "active" && new Date(c.expires_at).getTime() > Date.now(),
        codigo: c.membership_code,
        plan: c.plan,
        puntos: Number(c.points),
        ahorro: Number(c.accumulated_savings),
        ahorroMes: Number(savingsRows[0].savings_this_month),
        vence: c.expires_at,
        inicio: c.started_at,
        pruebaUtilizada: Boolean(c.trial_used)
    });
}));

app.post("/api/club/activate", asyncRoute(async (req, res) => {
    const email = normalizeText(req.body.email, "correo", 254).toLowerCase();
    await getAuthenticatedUserId(req, pool, email);
    const membership = await withTransaction(async connection => {
        const [uRows] = await connection.execute("SELECT id FROM users WHERE email = ? LIMIT 1", [email]);
        if (!uRows.length) throw new HttpError(404, "Usuario no encontrado.");
        const userId = uRows[0].id;
        const [existing] = await connection.execute(
            "SELECT membership_code, plan, status, points, accumulated_savings, trial_used, started_at, expires_at FROM club_memberships WHERE user_id = ? FOR UPDATE",
            [userId]
        );
        if (existing.length && existing[0].status === "active" && new Date(existing[0].expires_at).getTime() > Date.now()) {
            const current = existing[0];
            return {
                codigo: current.membership_code,
                plan: current.plan,
                activo: true,
                puntos: Number(current.points),
                ahorro: Number(current.accumulated_savings),
                inicio: current.started_at,
                vence: current.expires_at,
                pruebaUtilizada: Boolean(current.trial_used)
            };
        }
        if (existing.length && existing[0].trial_used) {
            throw new HttpError(409, "La prueba gratuita de esta cuenta ya fue utilizada.");
        }

        const membershipCode = `CLUB-SF-${userId}-${crypto.randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase()}`;
        if (existing.length) {
            await connection.execute(
                `UPDATE club_memberships
                 SET membership_code = ?, plan = 'trial', status = 'active', trial_used = TRUE,
                     started_at = NOW(), expires_at = DATE_ADD(NOW(), INTERVAL 30 DAY)
                 WHERE user_id = ?`,
                [membershipCode, userId]
            );
        } else {
            await connection.execute(
                `INSERT INTO club_memberships
                    (user_id, membership_code, plan, status, points, accumulated_savings, trial_used, started_at, expires_at)
                 VALUES (?, ?, 'trial', 'active', 50, 0.00, TRUE, NOW(), DATE_ADD(NOW(), INTERVAL 30 DAY))`,
                [userId, membershipCode]
            );
        }
        const [created] = await connection.execute(
            "SELECT membership_code, plan, status, points, accumulated_savings, trial_used, started_at, expires_at FROM club_memberships WHERE user_id = ?",
            [userId]
        );
        const current = created[0];
        return {
            codigo: current.membership_code,
            plan: current.plan,
            activo: current.status === "active",
            puntos: Number(current.points),
            ahorro: Number(current.accumulated_savings),
            inicio: current.started_at,
            vence: current.expires_at,
            pruebaUtilizada: Boolean(current.trial_used)
        };
    });

    res.json({ ok: true, membresia: membership, mensaje: "Membresía guardada en MySQL." });
}));

// =============================================================================
// RUTAS: REPARTIDOR Y LOGÍSTICA
// =============================================================================

app.patch("/api/deliveries/:orderNumber/location", asyncRoute(async (req, res) => {
    const orderNumber = req.params.orderNumber.trim();
    const lat = normalizeNumber(req.body.lat, "latitud");
    const lng = normalizeNumber(req.body.lng, "longitud");

    const [oRows] = await pool.execute("SELECT id FROM orders WHERE order_number = ? LIMIT 1", [orderNumber]);
    if (!oRows.length) throw new HttpError(404, "Orden no encontrada.");

    await pool.execute(
        "UPDATE deliveries SET latitude = ?, longitude = ?, updated_at = NOW() WHERE order_id = ?",
        [lat, lng, oRows[0].id]
    );

    res.json({ ok: true });
}));

// =============================================================================
// SERVIR FRONTEND Y MANEJO DE ERRORES
// =============================================================================

app.use("/api", (req, res) => {
    res.status(404).json({ error: "Ruta de API no encontrada." });
});

app.use(express.static(projectRoot, { dotfiles: "deny", maxAge: "2h", etag: true }));

app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error.code === "ER_DUP_ENTRY") {
        return res.status(409).json({ error: "El registro ya existe (duplicado en base de datos)." });
    }
    if (error.code === "ER_NO_REFERENCED_ROW_2") {
        return res.status(400).json({ error: "Clave foránea no válida (la referencia no existe en la base de datos)." });
    }
    if (error.status) return res.status(error.status).json({ error: error.message });
        console.error("Error en backend SúperFresko:", error);
    const mensajeReal = error.sqlMessage || error.message || "Ocurrió un error al procesar la operación en MySQL.";
    return res.status(500).json({ error: mensajeReal });
});

async function start() {
    try {
        await pool.query("SELECT 1");
        console.log("Conexión con MySQL establecida correctamente.");
    } catch (error) {
        console.error("No se pudo conectar a MySQL con los datos de .env:", error.message);
    }

    app.listen(port, "127.0.0.1", () => {
        console.log(`SúperFresko en ejecución en: http://localhost:${port}`);
        console.log(`API REST disponible en: http://localhost:${port}/api`);
    });
}

start();

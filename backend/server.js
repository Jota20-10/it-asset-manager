
const express = require("express");
const pool = require("./db");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());


/* =====================================
   MODO DEMOSTRACIÓN - SOLO LECTURA
   ===================================== */

const DEMO_MODE = process.env.DEMO_MODE === "true";

app.use("/api", (req, res, next) => {
    const readOnlyMethod =
        req.method === "GET" ||
        req.method === "HEAD" ||
        req.method === "OPTIONS";

    if (DEMO_MODE && !readOnlyMethod) {
        return res.status(403).json({
            error: "Modo demostración: los cambios están deshabilitados."
        });
    }

    next();
});


// Estados que pueden establecerse directamente desde el inventario.
// "Asignado" se gestiona mediante el módulo de asignaciones.
// "Retirado" se gestiona mediante la ruta de retiro.
const EDITABLE_STATUSES = ["Disponible", "Mantenimiento"];

class ApiError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

function validId(value) {
    const id = Number(value);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function validateAsset(body) {
    const { name, type, status } = body || {};

    if (
        typeof name !== "string" || !name.trim() ||
        typeof type !== "string" || !type.trim() ||
        typeof status !== "string" || !status.trim()
    ) {
        throw new ApiError(400, "Todos los campos son obligatorios");
    }

    const clean = {
        name: name.trim(),
        type: type.trim(),
        status: status.trim()
    };

    if (clean.name.length > 150 || clean.type.length > 50) {
        throw new ApiError(
            400,
            "El nombre o el tipo supera la longitud permitida"
        );
    }

    if (!EDITABLE_STATUSES.includes(clean.status)) {
        throw new ApiError(
            400,
            "Utiliza Gestión de asignaciones para asignar equipos y Retirar para darles de baja"
        );
    }

    return clean;
}

// Ejecutar operaciones relacionadas dentro de una transacción.
async function withTransaction(callback) {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const result = await callback(client);

        await client.query("COMMIT");

        return result;
    } catch (error) {
        try {
            await client.query("ROLLBACK");
        } catch (rollbackError) {
            console.error(
                "Error al revertir transacción:",
                rollbackError
            );
        }

        throw error;
    } finally {
        client.release();
    }
}

// Gestionar errores de la API.
function sendError(res, error, fallback) {
    if (error instanceof ApiError) {
        return res.status(error.status).json({
            error: error.message
        });
    }

    console.error(fallback, error);

    if (error.code === "23503") {
        return res.status(409).json({
            error: "El registro tiene relaciones que impiden esta operación"
        });
    }

    if (error.code === "23505") {
        return res.status(409).json({
            error: "Ya existe un registro que entra en conflicto con esta operación"
        });
    }

    if (error.code === "23514" || error.code === "22001") {
        return res.status(400).json({
            error: "Los datos enviados no cumplen las restricciones de PostgreSQL"
        });
    }

    return res.status(500).json({
        error: fallback
    });
}

/* =====================================
   HEALTH - Comprobar servidor
   ===================================== */

app.get("/api/health", (req, res) => {
    res.json({
        status: "ok",
        message: "IT Asset Manager API funcionando"
    });
});

/* =====================================
   GET - Consultar inventario
   ===================================== */

app.get("/api/assets", async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT * FROM assets ORDER BY id"
        );

        res.json(result.rows);
    } catch (error) {
        sendError(res, error, "Error al consultar los equipos");
    }
});

/* =====================================
   POST - Registrar equipo
   ===================================== */

app.post("/api/assets", async (req, res) => {
    try {
        const { name, type, status } = validateAsset(req.body);

        const result = await pool.query(
            `INSERT INTO assets (name, type, status)
             VALUES ($1, $2, $3)
             RETURNING *`,
            [name, type, status]
        );

        res.status(201).json(result.rows[0]);
    } catch (error) {
        sendError(res, error, "Error al registrar el equipo");
    }
});

/* =====================================
   PUT - Actualizar equipo
   ===================================== */

app.put("/api/assets/:id", async (req, res) => {
    try {
        const id = validId(req.params.id);

        if (id === null) {
            throw new ApiError(400, "ID inválido");
        }

        const { name, type, status } = validateAsset(req.body);

        const asset = await withTransaction(async (client) => {
            const current = await client.query(
                `SELECT id, status, retired_at
                 FROM assets
                 WHERE id = $1
                 FOR UPDATE`,
                [id]
            );

            if (current.rows.length === 0) {
                throw new ApiError(404, "Equipo no encontrado");
            }

            if (
                current.rows[0].retired_at !== null ||
                current.rows[0].status === "Retirado"
            ) {
                throw new ApiError(
                    409,
                    "No puedes editar un equipo retirado."
                );
            }

            const active = await client.query(
                `SELECT id
                 FROM assignments
                 WHERE asset_id = $1
                   AND returned_at IS NULL
                 LIMIT 1`,
                [id]
            );

            if (active.rows.length > 0) {
                throw new ApiError(
                    409,
                    "No puedes editar un equipo con una asignación activa. Registra primero su devolución."
                );
            }

            const updated = await client.query(
                `UPDATE assets
                 SET name = $1,
                     type = $2,
                     status = $3
                 WHERE id = $4
                 RETURNING *`,
                [name, type, status, id]
            );

            return updated.rows[0];
        });

        res.json({
            message: "Equipo actualizado correctamente",
            asset
        });
    } catch (error) {
        sendError(res, error, "Error al actualizar el equipo");
    }
});

/* =====================================
   DELETE - Eliminar equipo sin historial
   ===================================== */

app.delete("/api/assets/:id", async (req, res) => {
    try {
        const id = validId(req.params.id);

        if (id === null) {
            throw new ApiError(400, "ID inválido");
        }

        const asset = await withTransaction(async (client) => {
            const current = await client.query(
                `SELECT id, status, retired_at
                 FROM assets
                 WHERE id = $1
                 FOR UPDATE`,
                [id]
            );

            if (current.rows.length === 0) {
                throw new ApiError(404, "Equipo no encontrado");
            }

            if (
                current.rows[0].retired_at !== null ||
                current.rows[0].status === "Retirado"
            ) {
                throw new ApiError(
                    409,
                    "No puedes eliminar un equipo retirado."
                );
            }

            const history = await client.query(
                `SELECT id
                 FROM assignments
                 WHERE asset_id = $1
                 LIMIT 1`,
                [id]
            );

            if (history.rows.length > 0) {
                throw new ApiError(
                    409,
                    "No puedes eliminar un equipo con historial de asignaciones."
                );
            }

            const deleted = await client.query(
                `DELETE FROM assets
                 WHERE id = $1
                 RETURNING *`,
                [id]
            );

            return deleted.rows[0];
        });

        res.json({
            message: "Equipo eliminado correctamente",
            asset
        });
    } catch (error) {
        sendError(res, error, "Error al eliminar el equipo");
    }
});

/* =====================================
   GET - Consultar asignaciones activas
   ===================================== */

app.get("/api/assignments", async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT
                a.id AS assignment_id,
                a.asset_id,
                ast.name AS equipment,
                a.employee_id,
                e.full_name AS employee,
                e.department,
                a.assigned_at
             FROM assignments a
             JOIN assets ast
                 ON a.asset_id = ast.id
             JOIN employees e
                 ON a.employee_id = e.id
             WHERE a.returned_at IS NULL
             ORDER BY a.assigned_at DESC, a.id DESC`
        );

        res.json(result.rows);
    } catch (error) {
        sendError(
            res,
            error,
            "Error al consultar las asignaciones"
        );
    }
});

/* =====================================
   POST - Asignar equipo
   ===================================== */

app.post("/api/assignments", async (req, res) => {
    try {
        const { asset_id, employee_id } = req.body || {};

        if (
            !Number.isSafeInteger(asset_id) ||
            asset_id <= 0 ||
            !Number.isSafeInteger(employee_id) ||
            employee_id <= 0
        ) {
            throw new ApiError(
                400,
                "Los ID del equipo y empleado deben ser válidos"
            );
        }

        const assignment = await withTransaction(async (client) => {
            const result = await client.query(
                `SELECT id, status, retired_at
                 FROM assets
                 WHERE id = $1
                 FOR UPDATE`,
                [asset_id]
            );

            if (result.rows.length === 0) {
                throw new ApiError(404, "Equipo no encontrado");
            }

            const asset = result.rows[0];

            if (
                asset.retired_at !== null ||
                asset.status === "Retirado"
            ) {
                throw new ApiError(
                    409,
                    "No puedes asignar un equipo retirado del inventario."
                );
            }

            if (asset.status !== "Disponible") {
                throw new ApiError(
                    409,
                    "El equipo no está disponible para asignación."
                );
            }

            const employee = await client.query(
                `SELECT id
                 FROM employees
                 WHERE id = $1`,
                [employee_id]
            );

            if (employee.rows.length === 0) {
                throw new ApiError(404, "Empleado no encontrado");
            }

            const inserted = await client.query(
                `INSERT INTO assignments (
                    asset_id,
                    employee_id
                 )
                 VALUES ($1, $2)
                 RETURNING *`,
                [asset_id, employee_id]
            );

            await client.query(
                `UPDATE assets
                 SET status = 'Asignado'
                 WHERE id = $1`,
                [asset_id]
            );

            return inserted.rows[0];
        });

        res.status(201).json({
            message: "Equipo asignado correctamente",
            assignment
        });
    } catch (error) {
        sendError(res, error, "Error al asignar el equipo");
    }
});

/* =====================================
   PUT - Registrar devolución
   ===================================== */

app.put("/api/assignments/:id/return", async (req, res) => {
    try {
        const id = validId(req.params.id);

        if (id === null) {
            throw new ApiError(
                400,
                "ID de asignación inválido"
            );
        }

        const assignment = await withTransaction(async (client) => {
            const lookup = await client.query(
                `SELECT asset_id
                 FROM assignments
                 WHERE id = $1`,
                [id]
            );

            if (lookup.rows.length === 0) {
                throw new ApiError(
                    404,
                    "Asignación no encontrada"
                );
            }

            const assetId = lookup.rows[0].asset_id;

            // Bloquear primero el equipo y después la asignación.
            const lockedAsset = await client.query(
                `SELECT id
                 FROM assets
                 WHERE id = $1
                 FOR UPDATE`,
                [assetId]
            );

            if (lockedAsset.rows.length === 0) {
                throw new ApiError(
                    404,
                    "Equipo no encontrado"
                );
            }

            const active = await client.query(
                `SELECT id, returned_at
                 FROM assignments
                 WHERE id = $1
                 FOR UPDATE`,
                [id]
            );

            if (active.rows.length === 0) {
                throw new ApiError(
                    404,
                    "Asignación no encontrada"
                );
            }

            if (active.rows[0].returned_at !== null) {
                throw new ApiError(
                    409,
                    "Este equipo ya fue devuelto"
                );
            }

            const returned = await client.query(
                `UPDATE assignments
                 SET returned_at = CURRENT_TIMESTAMP
                 WHERE id = $1
                 RETURNING *`,
                [id]
            );

            await client.query(
                `UPDATE assets
                 SET status = 'Disponible'
                 WHERE id = $1`,
                [assetId]
            );

            return returned.rows[0];
        });

        res.json({
            message: "Equipo devuelto correctamente",
            assignment
        });
    } catch (error) {
        sendError(
            res,
            error,
            "No se pudo registrar la devolución"
        );
    }
});

/* =====================================
   GET - Consultar empleados
   ===================================== */

app.get("/api/employees", async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT
                id,
                full_name,
                email,
                department
             FROM employees
             ORDER BY full_name`
        );

        res.json(result.rows);
    } catch (error) {
        sendError(
            res,
            error,
            "No se pudieron consultar los empleados"
        );
    }
});

/* =====================================
   PUT - Retirar equipo
   ===================================== */

app.put("/api/assets/:id/retire", async (req, res) => {
    try {
        const id = validId(req.params.id);

        if (id === null) {
            throw new ApiError(
                400,
                "ID de equipo inválido"
            );
        }

        const asset = await withTransaction(async (client) => {
            const current = await client.query(
                `SELECT id, status, retired_at
                 FROM assets
                 WHERE id = $1
                 FOR UPDATE`,
                [id]
            );

            if (current.rows.length === 0) {
                throw new ApiError(
                    404,
                    "Equipo no encontrado"
                );
            }

            if (
                current.rows[0].retired_at !== null ||
                current.rows[0].status === "Retirado"
            ) {
                throw new ApiError(
                    409,
                    "Este equipo ya está retirado"
                );
            }

            const active = await client.query(
                `SELECT id
                 FROM assignments
                 WHERE asset_id = $1
                   AND returned_at IS NULL
                 LIMIT 1`,
                [id]
            );

            if (active.rows.length > 0) {
                throw new ApiError(
                    409,
                    "No puedes retirar un equipo asignado. Registra primero su devolución."
                );
            }

            const updated = await client.query(
                `UPDATE assets
                 SET status = 'Retirado',
                     retired_at = CURRENT_TIMESTAMP
                 WHERE id = $1
                 RETURNING *`,
                [id]
            );

            return updated.rows[0];
        });

        res.json({
            message: "Equipo retirado correctamente",
            asset
        });
    } catch (error) {
        sendError(
            res,
            error,
            "No se pudo retirar el equipo"
        );
    }
});

/* =====================================
   GET - Historial de asignaciones
   ===================================== */

app.get("/api/assignments/history", async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT
                a.id AS assignment_id,
                a.asset_id,
                ast.name AS equipment,
                e.full_name AS employee,
                e.department,
                a.assigned_at,
                a.returned_at
             FROM assignments a
             JOIN assets ast
                 ON a.asset_id = ast.id
             JOIN employees e
                 ON a.employee_id = e.id
             ORDER BY a.assigned_at DESC, a.id DESC`
        );

        res.json(result.rows);
    } catch (error) {
        sendError(
            res,
            error,
            "No se pudo consultar el historial"
        );
    }
});

/* =====================================
   INICIAR SERVIDOR
   ===================================== */

app.listen(PORT, () => {
    console.log(
        `Servidor ejecutándose en http://localhost:${PORT}`
    );
});


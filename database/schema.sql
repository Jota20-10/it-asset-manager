
-- IT Asset Manager
-- PostgreSQL Database Schema

-- =====================================
-- EQUIPOS
-- =====================================

CREATE TABLE IF NOT EXISTS assets (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    type VARCHAR(50) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'Disponible',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    retired_at TIMESTAMP NULL
);

-- =====================================
-- EMPLEADOS
-- =====================================

CREATE TABLE IF NOT EXISTS employees (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    full_name VARCHAR(150) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    department VARCHAR(100) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =====================================
-- ASIGNACIONES
-- =====================================

CREATE TABLE IF NOT EXISTS assignments (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    asset_id INTEGER NOT NULL
        REFERENCES assets(id) ON DELETE RESTRICT,
    employee_id INTEGER NOT NULL
        REFERENCES employees(id) ON DELETE RESTRICT,
    assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    returned_at TIMESTAMP NULL,
    CONSTRAINT valid_return_date
        CHECK (
            returned_at IS NULL
            OR returned_at >= assigned_at
        )
);

-- Impedir que un equipo tenga dos
-- asignaciones activas simultáneamente.

CREATE UNIQUE INDEX IF NOT EXISTS
    unique_active_asset_assignment
ON assignments (asset_id)
WHERE returned_at IS NULL;


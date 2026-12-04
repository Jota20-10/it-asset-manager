
-- =========================================
-- IT Asset Manager - Datos de demostración
-- Ejecutar únicamente en una base nueva
-- después de schema.sql.
-- =========================================

BEGIN;

-- Evitar cargar los datos sobre una base
-- que ya contiene registros.
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM assets)
       OR EXISTS (SELECT 1 FROM employees)
       OR EXISTS (SELECT 1 FROM assignments)
    THEN
        RAISE EXCEPTION
            'La base de datos no está vacía. Se cancela la carga.';
    END IF;
END $$;

-- EMPLEADOS FICTICIOS

INSERT INTO employees
    (full_name, email, department)
VALUES
    ('Ana Martínez', 'ana.martinez@example.com', 'IT'),
    ('Luis Herrera', 'luis.herrera@example.com', 'Administración'),
    ('Sofía Vargas', 'sofia.vargas@example.com', 'Recursos Humanos');

-- EQUIPOS FICTICIOS

INSERT INTO assets
    (name, type, status, retired_at)
VALUES
    ('Dell Latitude 5440', 'Laptop', 'Asignado', NULL),
    ('HP ProDesk 600', 'Desktop', 'Disponible', NULL),
    ('Monitor LG 27', 'Monitor', 'Mantenimiento', NULL),
    ('Lenovo ThinkPad E14', 'Laptop', 'Disponible', NULL),
    ('Impresora HP LaserJet', 'Impresora', 'Retirado',
     CURRENT_TIMESTAMP - INTERVAL '7 days');

-- ASIGNACIÓN ACTIVA

INSERT INTO assignments
    (asset_id, employee_id, assigned_at)
VALUES (
    (SELECT id FROM assets WHERE name = 'Dell Latitude 5440'),
    (SELECT id FROM employees WHERE email = 'ana.martinez@example.com'),
    CURRENT_TIMESTAMP - INTERVAL '3 days'
);

-- ASIGNACIÓN HISTÓRICA (DEVUELTA)

INSERT INTO assignments
    (asset_id, employee_id, assigned_at, returned_at)
VALUES (
    (SELECT id FROM assets WHERE name = 'Lenovo ThinkPad E14'),
    (SELECT id FROM employees WHERE email = 'sofia.vargas@example.com'),
    CURRENT_TIMESTAMP - INTERVAL '10 days',
    CURRENT_TIMESTAMP - INTERVAL '5 days'
);

COMMIT;


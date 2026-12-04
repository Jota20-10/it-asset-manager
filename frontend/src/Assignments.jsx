
import { useEffect, useState } from "react";

const IS_DEMO = import.meta.env.VITE_DEMO_MODE === "true";

function Assignments({ onInventoryChange }) {
    const [employees, setEmployees] = useState([]);
    const [assets, setAssets] = useState([]);
    const [assignments, setAssignments] = useState([]);

    const [assetId, setAssetId] = useState("");
    const [employeeId, setEmployeeId] = useState("");

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [returningId, setReturningId] = useState(null);

    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    useEffect(() => {
        if (!message) return;

        const timer = setTimeout(() => {
            setMessage("");
        }, 4000);

        return () => clearTimeout(timer);
    }, [message]);

    // Consultar empleados, equipos y asignaciones
    async function loadData() {
        try {
            setLoading(true);
            setError("");

            const responses = await Promise.all([
                fetch("/api/employees"),
                fetch("/api/assets"),
                fetch("/api/assignments")
            ]);

            if (responses.some((response) => !response.ok)) {
                throw new Error("No se pudieron consultar los datos");
            }

            const [employeesData, assetsData, assignmentsData] =
                await Promise.all(
                    responses.map((response) => response.json())
                );

            setEmployees(employeesData);
            setAssets(assetsData);
            setAssignments(assignmentsData);

        } catch (err) {
            console.error(err);
            setError("No se pudieron cargar las asignaciones.");
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        loadData();
    }, []);

    // Mostrar solamente equipos disponibles
    const availableAssets = assets.filter(
        (asset) => asset.status === "Disponible"
    );

    // Registrar una nueva asignación
    async function handleAssign(event) {
        event.preventDefault();

        if (IS_DEMO) return;

        if (!assetId || !employeeId) {
            setError("Selecciona un equipo y un empleado.");
            return;
        }

        try {
            setSaving(true);
            setError("");
            setMessage("");

            const response = await fetch("/api/assignments", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    asset_id: Number(assetId),
                    employee_id: Number(employeeId)
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.error || "No se pudo asignar el equipo"
                );
            }

            setAssetId("");
            setEmployeeId("");
            setMessage("Equipo asignado correctamente.");

            await loadData();
            await onInventoryChange?.();

        } catch (err) {
            console.error(err);
            setError(err.message);
        } finally {
            setSaving(false);
        }
    }

    // Registrar la devolución de un equipo
    async function handleReturn(assignment) {
        if (IS_DEMO) return;

        const confirmed = window.confirm(
            `¿Registrar la devolución de ${assignment.equipment}?`
        );

        if (!confirmed) return;

        try {
            setReturningId(assignment.assignment_id);
            setError("");
            setMessage("");

            const response = await fetch(
                `/api/assignments/${assignment.assignment_id}/return`,
                { method: "PUT" }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.error || "No se pudo registrar la devolución"
                );
            }

            setMessage("Devolución registrada correctamente.");

            await loadData();
            await onInventoryChange?.();

        } catch (err) {
            console.error(err);
            setError(err.message);
        } finally {
            setReturningId(null);
        }
    }

    const busy = saving || returningId !== null;

    return (
        <section className="assignments-card">

            <div className="assignments-header">
                <div>
                    <h3>Gestión de asignaciones</h3>
                    <p>
                        Entrega y devolución de equipos tecnológicos.
                    </p>
                </div>

                <button
                    className="refresh-button"
                    type="button"
                    onClick={loadData}
                    disabled={loading || busy}
                >
                    Actualizar
                </button>
            </div>

            {/* Aviso exclusivo del modo demostración */}
            {IS_DEMO && (
                <div
                    className="assignment-hint"
                    style={{
                        margin: "0 25px 25px",
                        padding: "16px",
                        background: "#101a2e",
                        border: "1px solid #334155",
                        borderRadius: "9px"
                    }}
                >
                    <strong>Modo demostración: solo lectura.</strong>
                    <p style={{ margin: "8px 0 0" }}>
                        Puedes consultar las asignaciones y el historial.
                        La entrega y devolución de equipos están
                        deshabilitadas en esta versión pública.
                    </p>
                </div>
            )}

            {/* Formulario disponible solo en modo local */}
            {!IS_DEMO && (
                <form
                    className="assignment-form"
                    onSubmit={handleAssign}
                >
                    <h4>Nueva asignación</h4>

                    <div className="assignment-fields">
                        <div className="form-field">
                            <label htmlFor="assignment-asset">
                                Equipo disponible
                            </label>

                            <select
                                id="assignment-asset"
                                value={assetId}
                                onChange={(event) =>
                                    setAssetId(event.target.value)
                                }
                                required
                                disabled={loading || busy}
                            >
                                <option value="">
                                    Seleccionar equipo
                                </option>

                                {availableAssets.map((asset) => (
                                    <option
                                        key={asset.id}
                                        value={asset.id}
                                    >
                                        #{asset.id} - {asset.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="form-field">
                            <label htmlFor="assignment-employee">
                                Empleado
                            </label>

                            <select
                                id="assignment-employee"
                                value={employeeId}
                                onChange={(event) =>
                                    setEmployeeId(event.target.value)
                                }
                                required
                                disabled={loading || busy}
                            >
                                <option value="">
                                    Seleccionar empleado
                                </option>

                                {employees.map((employee) => (
                                    <option
                                        key={employee.id}
                                        value={employee.id}
                                    >
                                        {employee.full_name} -{" "}
                                        {employee.department}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <button
                        className="primary-button"
                        type="submit"
                        disabled={
                            loading ||
                            busy ||
                            availableAssets.length === 0
                        }
                    >
                        {saving ? "Asignando..." : "Asignar equipo"}
                    </button>

                    {!loading && availableAssets.length === 0 && (
                        <p className="assignment-hint">
                            No hay equipos disponibles para asignar.
                        </p>
                    )}
                </form>
            )}

            {error && (
                <p className="assignment-error" role="alert">
                    {error}
                </p>
            )}

            {message && (
                <p className="assignment-success" role="status">
                    {message}
                </p>
            )}

            {/* Lista de asignaciones: visible en ambos modos */}
            <div className="assignments-list">
                <h4>Asignaciones activas</h4>

                {loading ? (
                    <p className="assignment-hint">
                        Cargando asignaciones...
                    </p>
                ) : assignments.length === 0 ? (
                    <p className="assignment-hint">
                        No hay asignaciones activas.
                    </p>
                ) : (
                    <div className="table-wrapper">
                        <table>
                            <thead>
                                <tr>
                                    <th>Equipo</th>
                                    <th>Empleado</th>
                                    <th>Departamento</th>

                                    {!IS_DEMO && (
                                        <th>Acción</th>
                                    )}
                                </tr>
                            </thead>

                            <tbody>
                                {assignments.map((assignment) => (
                                    <tr key={assignment.assignment_id}>
                                        <td>{assignment.equipment}</td>
                                        <td>{assignment.employee}</td>
                                        <td>{assignment.department}</td>

                                        {!IS_DEMO && (
                                            <td>
                                                <button
                                                    className="return-button"
                                                    type="button"
                                                    onClick={() =>
                                                        handleReturn(assignment)
                                                    }
                                                    disabled={loading || busy}
                                                >
                                                    {returningId ===
                                                    assignment.assignment_id
                                                        ? "Devolviendo..."
                                                        : "Registrar devolución"}
                                                </button>
                                            </td>
                                        )}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </section>
    );
}

export default Assignments;


import { useEffect, useState } from "react";


function AssignmentHistory({ refreshKey }) {

    const [history, setHistory] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [filter, setFilter] = useState("Todos");

    async function loadHistory() {
        try {
            setLoading(true);
            setError("");

            const response = await fetch("/api/assignments/history");

            if (!response.ok) {
                throw new Error("No se pudo consultar el historial");
            }

            const data = await response.json();

            if (!Array.isArray(data)) {
                throw new Error("La respuesta del servidor es inválida");
            }

            setHistory(data);
        } catch (err) {
            console.error(err);
            setError("No se pudo cargar el historial de asignaciones.");
        } finally {
            setLoading(false);
        }
    }


    useEffect(() => {
        loadHistory();
    }, [refreshKey]);



    function formatDate(date) {
        if (!date) return "—";

        return new Date(date).toLocaleString("es-CR", {
            dateStyle: "short",
            timeStyle: "short"
        });
    }

    const filteredHistory = history.filter((item) => {
        if (filter === "Activas") {
            return item.returned_at === null;
        }

        if (filter === "Devueltas") {
            return item.returned_at !== null;
        }

        return true;
    });

    const activeCount = history.filter(
        (item) => item.returned_at === null
    ).length;

    const returnedCount = history.filter(
        (item) => item.returned_at !== null
    ).length;

    return (
        <section className="history-card">
            <div className="history-header">
                <div>
                    <h3>Historial de asignaciones</h3>
                    <p>
                        Consulta las entregas y devoluciones de equipos.
                    </p>
                </div>

                <button
                    type="button"
                    className="refresh-button"
                    onClick={loadHistory}
                    disabled={loading}
                >
                    {loading ? "Cargando..." : "Actualizar"}
                </button>
            </div>

            <div className="history-summary">
                <div>
                    <span>Total de asignaciones</span>
                    <strong>{history.length}</strong>
                </div>

                <div>
                    <span>Activas</span>
                    <strong>{activeCount}</strong>
                </div>

                <div>
                    <span>Devueltas</span>
                    <strong>{returnedCount}</strong>
                </div>
            </div>

            <div className="history-filters">
                <label htmlFor="history-filter">
                    Filtrar historial
                </label>

                <select
                    id="history-filter"
                    value={filter}
                    onChange={(event) => setFilter(event.target.value)}
                >
                    <option value="Todos">Todos los movimientos</option>
                    <option value="Activas">Asignaciones activas</option>
                    <option value="Devueltas">Equipos devueltos</option>
                </select>

                <span>
                    {filteredHistory.length} registros
                </span>
            </div>

            {error && (
                <p className="history-error" role="alert">
                    {error}
                </p>
            )}

            <div className="table-wrapper">
                <table className="history-table">
                    <thead>
                        <tr>
                            <th>ID</th>
                            <th>Equipo</th>
                            <th>Empleado</th>
                            <th>Departamento</th>
                            <th>Entrega</th>
                            <th>Devolución</th>
                            <th>Estado</th>
                        </tr>
                    </thead>

                    <tbody>
                        {loading ? (
                            <tr>
                                <td colSpan="7" className="empty-message">
                                    Cargando historial...
                                </td>
                            </tr>
                        ) : filteredHistory.length === 0 ? (
                            <tr>
                                <td colSpan="7" className="empty-message">
                                    No hay movimientos para mostrar.
                                </td>
                            </tr>
                        ) : (
                            filteredHistory.map((item) => (
                                <tr key={item.assignment_id}>
                                    <td>#{item.assignment_id}</td>

                                    <td>{item.equipment}</td>

                                    <td>{item.employee}</td>

                                    <td>{item.department}</td>

                                    <td>{formatDate(item.assigned_at)}</td>

                                    <td>{formatDate(item.returned_at)}</td>

                                    <td>
                                        <span
                                            className={`history-status ${item.returned_at === null
                                                ? "history-active"
                                                : "history-returned"
                                                }`}
                                        >
                                            {item.returned_at === null
                                                ? "Activa"
                                                : "Devuelta"}
                                        </span>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
        </section>
    );
}

export default AssignmentHistory;

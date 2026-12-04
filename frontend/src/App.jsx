
import { useEffect, useState } from "react";
import "./App.css";
import Assignments from "./Assignments";
import AssignmentHistory from "./AssignmentHistory";


const IS_DEMO =
  import.meta.env.VITE_DEMO_MODE === "true";


const initialForm = {
  name: "",
  type: "Laptop",
  status: "Disponible"
};

function App() {
  const [assets, setAssets] = useState([]);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("Todos");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(initialForm);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [formError, setFormError] = useState("");

  const [historyRefreshKey, setHistoryRefreshKey] = useState(0);


  // Obtener los equipos desde PostgreSQL
  async function loadAssets() {
    try {
      setLoading(true);
      setError("");

      const response = await fetch("/api/assets");

      if (!response.ok) {
        throw new Error("No se pudo consultar el inventario");
      }

      const data = await response.json();

      if (!Array.isArray(data)) {
        throw new Error("Respuesta inválida del servidor");
      }

      setAssets(data);
    } catch (err) {
      console.error(err);
      setError("No se pudieron cargar los equipos.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAssets();
  }, []);

  // Abrir el formulario para crear un equipo
  function openCreateForm() {
    setEditingId(null);
    setForm(initialForm);
    setFormError("");
    setShowForm(true);
  }

  // Abrir el formulario para editar un equipo

  function openEditForm(asset) {
    setEditingId(asset.id);

    const editableStatus =
      asset.status === "Disponible" ||
        asset.status === "Mantenimiento"
        ? asset.status
        : "Disponible";

    setForm({
      name: asset.name,
      type: asset.type,
      status: editableStatus
    });

    setFormError("");
    setShowForm(true);
  }


  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setForm(initialForm);
    setFormError("");
  }

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value
    }));
  }

  // Crear o actualizar un equipo
  async function handleSubmit(event) {
    event.preventDefault();

    if (!form.name.trim()) {
      setFormError("Escribe el nombre del equipo.");
      return;
    }

    const isEditing = editingId !== null;

    try {
      setSaving(true);
      setFormError("");

      const url = isEditing
        ? `/api/assets/${editingId}`
        : "/api/assets";

      const response = await fetch(url, {
        method: isEditing ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          name: form.name.trim(),
          type: form.type,
          status: form.status
        })
      });


      if (!response.ok) {
        const data = await response.json().catch(() => ({}));

        throw new Error(
          data.error ||
          (isEditing
            ? "No se pudo actualizar el equipo"
            : "No se pudo registrar el equipo")
        );
      }




      closeForm();
      await loadAssets();
    } catch (err) {
      console.error(err);

      setFormError(err.message);

    } finally {
      setSaving(false);
    }
  }

  // Eliminar un equipo
  async function handleDelete(asset) {
    const confirmed = window.confirm(
      `¿Estás seguro de eliminar "${asset.name}"? Esta acción no se puede deshacer.`
    );

    if (!confirmed) {
      return;
    }

    try {
      setDeletingId(asset.id);
      setError("");

      const response = await fetch(
        `/api/assets/${asset.id}`,
        { method: "DELETE" }
      );


      if (!response.ok) {
        const data = await response.json().catch(() => ({}));

        throw new Error(
          data.error || "No se pudo eliminar el equipo"
        );
      }




      // Si estábamos editando este equipo, cerrar formulario
      if (editingId === asset.id) {
        closeForm();
      }

      await loadAssets();
    } catch (err) {
      console.error(err);

      setError(err.message);

    } finally {
      setDeletingId(null);
    }
  }


  const filteredAssets = assets.filter((asset) => {
    const searchText = search.toLowerCase().trim();

    const matchesSearch =
      asset.name.toLowerCase().includes(searchText) ||
      asset.type.toLowerCase().includes(searchText);

    const matchesStatus =
      statusFilter === "Todos" ||
      asset.status === statusFilter;

    return matchesSearch && matchesStatus;
  });


  async function handleRetire(asset) {
    const confirmed = window.confirm(
      `¿Estás seguro de retirar "${asset.name}" del inventario?`
    );

    if (!confirmed) return;

    try {
      setError("");

      const response = await fetch(
        `/api/assets/${asset.id}/retire`,
        { method: "PUT" }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || "No se pudo retirar el equipo."
        );
      }

      await loadAssets();

    } catch (err) {
      console.error(err);
      setError(err.message);
    }
  }



  const total = assets.length;

  const available = assets.filter(
    (asset) => asset.status === "Disponible"
  ).length;

  const assigned = assets.filter(
    (asset) => asset.status === "Asignado"
  ).length;

  const maintenance = assets.filter(
    (asset) => asset.status === "Mantenimiento"
  ).length;

  return (
    <div className="app">
      <header className="topbar">
        <div>
          <h1>IT Asset Manager</h1>
          <p>Control de inventario tecnológico</p>
        </div>

        <span className="topbar-label">
          {IS_DEMO ? "Modo demostración" : "Panel de administración"}
        </span>
      </header>

      <main className="container">
        <section className="page-heading">
          <h2>Dashboard</h2>
          <p>Consulta el estado de los equipos registrados.</p>
        </section>

        <section className="stats">
          <div className="stat-card">
            <span>Total de equipos</span>
            <strong>{total}</strong>
          </div>

          <div className="stat-card">
            <span>Disponibles</span>
            <strong>{available}</strong>
          </div>

          <div className="stat-card">
            <span>Asignados</span>
            <strong>{assigned}</strong>
          </div>

          <div className="stat-card">
            <span>En mantenimiento</span>
            <strong>{maintenance}</strong>
          </div>
        </section>

        <section className="inventory-card">
          <div className="inventory-header">
            <div>
              <h3>Inventario de equipos</h3>
              <p>Equipos registrados en PostgreSQL.</p>
            </div>

            <div className="inventory-actions">
              <button
                className="refresh-button"
                onClick={loadAssets}
                disabled={loading || saving || deletingId !== null}
              >
                {loading ? "Cargando..." : "Actualizar"}
              </button>


              {!IS_DEMO && (
                <button
                  className="primary-button"
                  onClick={showForm ? closeForm : openCreateForm}
                  disabled={saving}
                >
                  {showForm ? "Cancelar" : "+ Nuevo equipo"}
                </button>
              )}

            </div>
          </div>

          {showForm && (
            <form className="asset-form" onSubmit={handleSubmit}>
              <h3>
                {editingId !== null
                  ? `Editar equipo #${editingId}`
                  : "Registrar equipo"}
              </h3>

              <div className="form-grid">
                <div className="form-field">
                  <label htmlFor="asset-name">
                    Nombre del equipo
                  </label>
                  <input
                    id="asset-name"
                    name="name"
                    value={form.name}
                    onChange={handleChange}
                    placeholder="Ej. Lenovo ThinkPad T14"
                    maxLength={150}
                    required
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="asset-type">Tipo</label>
                  <select
                    id="asset-type"
                    name="type"
                    value={form.type}
                    onChange={handleChange}
                  >
                    <option value="Laptop">Laptop</option>
                    <option value="Desktop">Desktop</option>
                    <option value="Monitor">Monitor</option>
                    <option value="Impresora">Impresora</option>
                    <option value="Otro">Otro</option>
                  </select>
                </div>

                <div className="form-field">
                  <label htmlFor="asset-status">Estado</label>
                  <select
                    id="asset-status"
                    name="status"
                    value={form.status}
                    onChange={handleChange}
                  >
                    <option value="Disponible">
                      Disponible
                    </option>
                    <option value="Mantenimiento">
                      Mantenimiento
                    </option>
                  </select>
                </div>
              </div>

              {formError && (
                <p className="error-message">
                  {formError}
                </p>
              )}

              <button
                className="primary-button"
                type="submit"
                disabled={saving}
              >
                {saving
                  ? "Guardando..."
                  : editingId !== null
                    ? "Guardar cambios"
                    : "Guardar equipo"}
              </button>
            </form>
          )}

          {error && (
            <p className="error-message">{error}</p>
          )}


          <div className="inventory-filters">
            <input
              type="search"
              placeholder="Buscar por nombre o tipo..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="Buscar equipos"
            />

            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              aria-label="Filtrar por estado"
            >
              <option value="Todos">Todos los estados</option>
              <option value="Disponible">Disponibles</option>
              <option value="Asignado">Asignados</option>
              <option value="Mantenimiento">En mantenimiento</option>
            </select>

            <span className="filter-count">
              {filteredAssets.length} de {assets.length} equipos
            </span>
          </div>


          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Equipo</th>
                  <th>Tipo</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>

              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan="5" className="empty-message">
                      Cargando equipos...
                    </td>
                  </tr>
                ) : assets.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="empty-message">
                      No hay equipos para mostrar.
                    </td>
                  </tr>
                ) : (
                  assets.map((asset) => (
                    <tr key={asset.id}>
                      <td>#{asset.id}</td>
                      <td>{asset.name}</td>
                      <td>{asset.type}</td>
                      <td>
                        <span

                          className={`status ${asset.status === "Disponible"
                            ? "available"
                            : asset.status === "Asignado"
                              ? "assigned"
                              : asset.status === "Retirado"
                                ? "retired"
                                : "maintenance"
                            }`}


                        >
                          {asset.status}
                        </span>
                      </td>
                      <td>

                        <div className="row-actions">

                          {IS_DEMO || asset.status === "Retirado" ? (


                            <span className="retired-label">
                              {IS_DEMO ? "Solo lectura" : "Equipo retirado"}
                            </span>

                          ) : (
                            <>
                              <button
                                className="edit-button"
                                onClick={() => openEditForm(asset)}
                                disabled={saving || deletingId !== null}
                              >
                                Editar
                              </button>

                              <button
                                className="delete-button"
                                onClick={() => handleDelete(asset)}
                                disabled={saving || deletingId !== null}
                              >
                                {deletingId === asset.id
                                  ? "Eliminando..."
                                  : "Eliminar"}
                              </button>

                              <button
                                className="retire-button"
                                onClick={() => handleRetire(asset)}
                                disabled={saving || deletingId !== null}
                              >
                                Retirar
                              </button>
                            </>
                          )}
                        </div>

                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <Assignments
          onInventoryChange={async () => {
            await loadAssets();
            setHistoryRefreshKey((previous) => previous + 1);
          }}
        />

        <AssignmentHistory refreshKey={historyRefreshKey} />



      </main>
    </div>
  );
}

export default App;

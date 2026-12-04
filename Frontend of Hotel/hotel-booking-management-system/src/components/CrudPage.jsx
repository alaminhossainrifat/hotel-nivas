import { useEffect, useState } from "react";
import { apiGet, apiPost, apiPut, apiDelete } from "../api/client.js";

export default function CrudPage({
  endpoint,
  idKey,
  title,
  subtitle,
  fields = [],
  columns = [],
  children,
}) {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({});
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showPwd, setShowPwd] = useState(false);

  // Auto-generate columns from fields if not explicitly passed
  const displayColumns =
    columns && columns.length > 0
      ? columns
      : (fields || []).map((f) => ({ key: f.key, label: f.label }));

  async function load() {
    setLoading(true);
    setError("");
    try {
      const d = await apiGet(endpoint);
      const list = Array.isArray(d) ? d : [];
      setItems(list);
      // Auto open form if empty so user can add first record
      if (list.length === 0) {
        setShowForm(true);
      }
    } catch (e) {
      setError("Failed to load records from backend: " + e.message);
    } finally {
      setLoading(false);
    }
  }

  function buildInitialForm() {
    const f = {};
    (fields || []).forEach((fd) => {
      if (fd.defaultValue !== undefined) {
        f[fd.key] = fd.defaultValue;
      } else if (fd.type === "checkbox") {
        f[fd.key] = false;
      }
    });
    return f;
  }

  useEffect(() => {
    load();
    setForm(buildInitialForm());
    setEditingId(null);
    setShowForm(false);
    setSearch("");
  }, [endpoint]);

  function resolveMin(fd, fObj) {
    if (!fd.min) return undefined;
    return typeof fd.min === "function" ? fd.min(fObj) : fd.min;
  }

  function handleChange(key, value) {
    setForm((prev) => {
      let next = { ...prev, [key]: value };
      const fd = (fields || []).find((item) => item.key === key);
      if (fd && typeof fd.onChange === "function") {
        next = fd.onChange(value, next) || next;
      }
      return next;
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSuccess("");

    for (const fd of fields || []) {
      if (fd.key === "password" && editingId !== null) continue;
      const v = form[fd.key];
      if (fd.required && (v === "" || v === undefined || v === null)) {
        setError(fd.label + " is required.");
        return;
      }
      if (fd.type === "date" && v) {
        const minVal = resolveMin(fd, form);
        if (minVal && (editingId === null || fd.enforceMinOnEdit) && v < minVal) {
          setError(`${fd.label} cannot be earlier than ${minVal}.`);
          return;
        }
      }
    }

    const payload = {};
    (fields || []).forEach((fd) => {
      const v = form[fd.key];
      if (fd.type === "checkbox") {
        payload[fd.key] = Boolean(v);
      } else if (v === "" || v === undefined) {
        payload[fd.key] = null;
      } else if (fd.type === "number") {
        payload[fd.key] = Number(v);
      } else {
        payload[fd.key] = v;
      }
    });

    if (editingId !== null) {
      if ("password" in payload && !payload.password) delete payload.password;
      try {
        await apiPut(endpoint + "/" + editingId, payload);
        setSuccess(`Record #${editingId} updated successfully.`);
      } catch (err) {
        setError("Could not update record: " + err.message);
        return;
      }
    } else {
      try {
        await apiPost(endpoint, payload);
        setSuccess("New record added successfully to the database.");
      } catch (err) {
        setError("Could not save record: " + err.message);
        return;
      }
    }

    setForm(buildInitialForm());
    setEditingId(null);
    setShowForm(false);
    load();
    setTimeout(() => setSuccess(""), 5000);
  }

  function startEdit(item) {
    const f = {};
    (fields || []).forEach((fd) => {
      if (fd.type === "checkbox") {
        f[fd.key] = Boolean(item[fd.key]);
      } else {
        f[fd.key] = item[fd.key] ?? "";
      }
      if (fd.key === "password") f[fd.key] = "";
    });
    setForm(f);
    setEditingId(item[idKey]);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelEdit() {
    setForm(buildInitialForm());
    setEditingId(null);
    setShowForm(false);
    setError("");
  }

  async function handleDelete(id) {
    if (!window.confirm(`Are you sure you want to delete record #${id}?`)) return;
    try {
      await apiDelete(endpoint + "/" + id);
      setSuccess(`Record #${id} deleted.`);
      load();
      setTimeout(() => setSuccess(""), 4000);
    } catch (e) {
      setError("Could not delete record: " + e.message);
    }
  }

  function fieldOptions(fd) {
    return (fd.options || []).map((o) =>
      typeof o === "string" ? { value: o, label: o } : o
    );
  }

  function renderField(fd) {
    const value = form[fd.key] ?? "";
    if (fd.type === "select") {
      return (
        <select
          className="input"
          value={value}
          onChange={(e) => handleChange(fd.key, e.target.value)}
        >
          <option value="" disabled>Select {fd.label}...</option>
          {fieldOptions(fd).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      );
    }
    if (fd.type === "checkbox") {
      return (
        <label style={{ display: "inline-flex", alignItems: "center", gap: 8, paddingTop: 6, cursor: "pointer" }}>
          <input
            type="checkbox"
            checked={Boolean(form[fd.key])}
            onChange={(e) => handleChange(fd.key, e.target.checked)}
            style={{ width: 18, height: 18 }}
          />
          <span style={{ fontSize: 14 }}>{fd.checkboxLabel || "Enabled"}</span>
        </label>
      );
    }
    if (fd.type === "textarea") {
      return (
        <textarea
          className="input"
          rows="3"
          value={value}
          onChange={(e) => handleChange(fd.key, e.target.value)}
          placeholder={fd.placeholder || ""}
        />
      );
    }
    if (fd.key === "password") {
      return (
        <div className="input-with-eye">
          <input
            className="input"
            type={showPwd ? "text" : "password"}
            value={value}
            onChange={(e) => handleChange(fd.key, e.target.value)}
            placeholder={
              editingId !== null
                ? "Leave empty to keep current password"
                : fd.placeholder || ""
            }
            autoComplete="new-password"
          />
          <button
            type="button"
            className="eye-btn"
            onClick={() => setShowPwd(!showPwd)}
            aria-label="Show or hide password"
          >
            {showPwd ? "🙈" : "👁️"}
          </button>
        </div>
      );
    }
    const minAttr =
      fd.type === "date" && (editingId === null || fd.enforceMinOnEdit)
        ? resolveMin(fd, form)
        : fd.min && typeof fd.min !== "function"
        ? fd.min
        : undefined;

    return (
      <input
        className="input"
        type={fd.type || "text"}
        value={value}
        min={minAttr}
        onChange={(e) => handleChange(fd.key, e.target.value)}
        placeholder={fd.placeholder || ""}
      />
    );
  }

  // Filter items based on real-time search query
  const filteredItems = items.filter((item) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return Object.values(item).some((val) =>
      String(val ?? "").toLowerCase().includes(q)
    );
  });

  // Render badge for status / condition strings
  function renderCellValue(c, item) {
    if (c.render) return c.render(item);
    const val = item[c.key];
    if (val === null || val === undefined || val === "") return <span style={{ color: "var(--muted)" }}>—</span>;

    const str = String(val);
    const upper = str.toUpperCase();

    if (["BOOKED", "ACTIVE", "CONFIRMED", "CLEAN", "AVAILABLE", "PAID"].includes(upper)) {
      return <span className="badge badge-success">{str}</span>;
    }
    if (["CHECKED_IN", "PENDING", "IN_PROGRESS", "OCCUPIED"].includes(upper)) {
      return <span className="badge badge-warning">{str}</span>;
    }
    if (["CANCELLED", "DIRTY", "MAINTENANCE", "FAILED", "OUT_OF_SERVICE"].includes(upper)) {
      return <span className="badge badge-danger">{str}</span>;
    }
    if (["CHECKED_OUT"].includes(upper)) {
      return <span className="badge">{str}</span>;
    }

    return str;
  }

  return (
    <div className="crud-page-container fade-up">
      {/* Page Header with Action Button */}
      <div className="crud-header-wrap">
        <div>
          <h1 className="page-title">{title}</h1>
          {subtitle && <p className="section-subtitle">{subtitle}</p>}
        </div>

        <div className="crud-header-actions">
          <button
            type="button"
            className={showForm ? "btn btn-outline" : "btn btn-primary"}
            onClick={() => {
              if (showForm && editingId !== null) cancelEdit();
              else setShowForm(!showForm);
            }}
          >
            {showForm
              ? editingId !== null
                ? "✕ Cancel Editing"
                : "✕ Close Form"
              : "+ Add Record"}
          </button>
        </div>
      </div>

      {/* Global Alerts */}
      {error && (
        <div className="error-box" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span>⚠️ {error}</span>
          <button type="button" className="alert-close" onClick={() => setError("")}>✕</button>
        </div>
      )}
      {success && (
        <div className="success-box" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span>✅ {success}</span>
          <button type="button" className="alert-close" onClick={() => setSuccess("")}>✕</button>
        </div>
      )}

      {/* Collapsible Form Card */}
      {showForm && (
        <div className="form-card card crud-form-card fade-up">
          <div className="crud-form-header">
            <h3>{editingId !== null ? `✏️ Edit Record #${editingId}` : "➕ Add New Record"}</h3>
            <span className="form-meta-note">Fill required fields and click save to update database.</span>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="form-grid">
              {(fields || []).map((fd) => (
                <div className="form-group" key={fd.key}>
                  <label className="form-label" htmlFor={fd.key}>
                    {fd.label}{fd.required ? " *" : ""}
                  </label>
                  {renderField(fd)}
                </div>
              ))}
            </div>

            <div className="crud-form-actions">
              <button className="btn btn-primary" type="submit">
                {editingId !== null ? "Update Changes" : "Save to Database"}
              </button>
              <button
                className="btn btn-outline"
                type="button"
                onClick={cancelEdit}
                style={{ marginLeft: 10 }}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Optional page specific children widgets (e.g. Total Calculator in Bookings) */}
      {children}

      {/* Search and Table Toolbar */}
      <div className="crud-table-toolbar card">
        <div className="crud-search-box">
          <span className="search-icon">🔍</span>
          <input
            type="text"
            className="input search-input"
            placeholder={`Search across ${title.toLowerCase()}...`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button
              type="button"
              className="search-clear-btn"
              onClick={() => setSearch("")}
            >
              ✕
            </button>
          )}
        </div>

        <div className="crud-stats-chip">
          <span>Total: <strong>{items.length}</strong> records</span>
          {search && (
            <span className="filtered-sub"> · Matching: {filteredItems.length}</span>
          )}
        </div>
      </div>

      {/* Main Data Table */}
      {loading ? (
        <div className="crud-loading card">
          <div className="spinner" />
          <p>Loading {title.toLowerCase()} from database...</p>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="card empty-banner">
          <div className="empty-icon">📂</div>
          <h4>No {title.toLowerCase()} found</h4>
          <p>
            {search
              ? "No records matched your search query."
              : `There are currently no records in the ${title.toLowerCase()} table.`}
          </p>
          {!showForm && (
            <button
              type="button"
              className="btn btn-primary btn-small"
              onClick={() => setShowForm(true)}
            >
              + Create First Record
            </button>
          )}
        </div>
      ) : (
        <div className="table-wrap crud-table-wrap">
          <table className="crud-table">
            <thead>
              <tr>
                <th style={{ width: 60 }}>#</th>
                {(displayColumns || []).map((c) => (
                  <th key={c.key}>{c.label}</th>
                ))}
                <th style={{ textAlign: "right", minWidth: 140 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.map((item, idx) => (
                <tr key={item[idKey] ?? idx} className={editingId === item[idKey] ? "row-editing" : ""}>
                  <td className="row-num">
                    <span className="num-pill">{item[idKey] ?? idx + 1}</span>
                  </td>
                  {(displayColumns || []).map((c) => (
                    <td key={c.key}>{renderCellValue(c, item)}</td>
                  ))}
                  <td style={{ textAlign: "right" }}>
                    <div className="table-action-btns">
                      <button
                        className="btn btn-outline btn-small action-edit-btn"
                        type="button"
                        onClick={() => startEdit(item)}
                        title="Edit record"
                      >
                        ✏️ Edit
                      </button>
                      <button
                        className="btn btn-danger btn-small action-del-btn"
                        type="button"
                        onClick={() => handleDelete(item[idKey])}
                        title="Delete record"
                      >
                        🗑️ Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

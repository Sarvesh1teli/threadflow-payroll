import React, { useState, useEffect } from "react";
import { FilterX, Printer, Download, Upload, Plus } from "lucide-react";
import { api, money, date } from "../api";
import {
  Field,
  Select,
  Modal,
  Notice,
  Stats,
  SuccessToast,
  Table,
  Submit,
  ActionMenu,
} from "../ui";
import { today, request, Badge } from "./common";
import {
  downloadCsv,
  isPdfFile,
  isSpreadsheetFile,
  parseSpreadsheetRows,
  readImageOrPdfForAi,
} from "./fileImport";

const DEFAULT_WORK_EFFECTIVE_DATE = "2026-01-01";

export function Master({ canWrite }) {
  const [rows, setRows] = useState([]),
    [list, setList] = useState({ summary: {}, total: 0 }),
    [paging, setPaging] = useState({ page: 1, sort: "code", direction: "asc" }),
    [search, setSearch] = useState(""),
    [status, setStatus] = useState(""),
    [form, setForm] = useState(null),
    [history, setHistory] = useState(null),
    [message, setMessage] = useState(""),
    [success, setSuccess] = useState(""),
    [statusTarget, setStatusTarget] = useState(null),
    [busy, setBusy] = useState(false),
    [revision, setRevision] = useState(0),
    [importModal, setImportModal] = useState(null),
    [printRows, setPrintRows] = useState(null);
  useEffect(() => {
    let current = true;
    api("/work-types?" + new URLSearchParams({ search, status, ...paging }))
      .then((r) => {
        if (current) {
          setRows(r.data);
          setList(r);
          if (r.page !== paging.page) setPaging({ ...paging, page: r.page });
        }
      })
      .catch((e) => setMessage(e.message));
    return () => {
      current = false;
    };
  }, [revision, search, status, paging]);
  const filtered = rows;
  async function edit(row) {
    try {
      const rates = await api("/work-types/" + row.id + "/rates");
      setForm({
        ...row,
        requestId: request(),
        rate: row.rate ?? rates.data[0]?.rate ?? "",
        effective_date:
          row.effective_date ??
          rates.data[0]?.effective_date ??
          DEFAULT_WORK_EFFECTIVE_DATE,
      });
    } catch (e) {
      setMessage(e.message);
    }
  }
  async function showHistory(row) {
    try {
      setHistory({
        name: row.name,
        ...(await api("/work-types/" + row.id + "/rates")),
      });
    } catch (e) {
      setMessage(e.message);
    }
  }
  async function save(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await api("/work-types", "POST", form);
      setForm(null);
      setRevision((x) => x + 1);
      setMessage("");
      setSuccess("Work type saved.");
    } catch (e) {
      setMessage(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function changeStatus() {
    setBusy(true);
    setMessage("");
    try {
      const result = await api(
        "/work-types/" + statusTarget.id + "/status",
        "POST",
        {
          active: !statusTarget.active,
          version: statusTarget.version,
          requestId: request(),
        },
      );
      setStatusTarget(null);
      setRevision((value) => value + 1);
      setSuccess(result.message);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Notice message={message} />
      {success && (
        <SuccessToast message={success} onClose={() => setSuccess("")} />
      )}
      <div className="filters master-list-filters">
        <Field
          label="Search work"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPaging({ ...paging, page: 1 });
          }}
        />
        <Select
          label="Status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPaging({ ...paging, page: 1 });
          }}
        >
          <option value="">All statuses</option>
          <option value="true">Active</option>
          <option value="false">Inactive</option>
        </Select>
        <button
          onClick={() => {
            setPaging({ ...paging, page: 1 });
            setStatus("");
            setSearch("");
          }}
        >
          <FilterX size={15} />
          Clear Filters
        </button>
        <button
          type="button"
          onClick={async () => {
            try {
              const all = await api(
                "/work-types?" + new URLSearchParams({ search, status, sort: paging.sort, direction: paging.direction }),
              );
              setPrintRows(all.data || rows);
            } catch (err) {
              setMessage(err.message);
            }
          }}
        >
          <Printer size={15} />
          Print
        </button>
        <button
          type="button"
          onClick={async () => {
            try {
              const all = await api(
                "/work-types?" + new URLSearchParams({ search, status, sort: paging.sort, direction: paging.direction }),
              );
              const items = all.data || rows;
              downloadCsv(
                "work-master.csv",
                ["Code", "Work Name", "Unit", "Rate", "Effective From", "Status"],
                items.map((r) => [
                  r.code,
                  r.name,
                  r.unit,
                  r.rate ?? "",
                  r.effective_date || "",
                  r.active ? "Active" : "Inactive",
                ]),
              );
            } catch (err) {
              setMessage(err.message);
            }
          }}
        >
          <Download size={15} />
          Download CSV
        </button>
        <button
          disabled={!canWrite}
          onClick={() =>
            setImportModal({
              image: "",
              isPdf: false,
              fileName: "",
              effectiveDate: DEFAULT_WORK_EFFECTIVE_DATE,
              defaultUnit: "Piece",
              duplicateAction: "skip",
              items: [],
              extracting: false,
              saving: false,
              error: "",
              provider: "",
            })
          }
        >
          <Upload size={15} />
          Import (AI / Excel)
        </button>
        <button
          className="primary"
          disabled={!canWrite}
          onClick={() =>
            setForm({
              name: "",
              code: "",
              description: "",
              unit: "Piece",
              rate: "",
              effective_date: DEFAULT_WORK_EFFECTIVE_DATE,
              active: true,
              reason: "",
              requestId: request(),
            })
          }
        >
          <Plus size={16} />
          Add Work Type
        </button>
      </div>
      <Stats
        className="staff-summary-row"
        items={[
          ["Work types", list.total],
          ["Active", list.summary.active],
          ["Inactive", list.summary.inactive],
        ]}
      />
      <Table
        title="Work Master"
        total={list.total}
        page={paging.page}
        onPage={(page) => setPaging({ ...paging, page })}
        onSort={(sort, direction) =>
          setPaging({
            page: 1,
            sort,
            direction: direction === 1 ? "asc" : "desc",
          })
        }
        columns={[
          { key: "code", label: "Code" },
          { key: "name", label: "Work name" },
          { key: "unit", label: "Unit" },
          {
            key: "rate",
            label: "Current rate",
            render: (r) =>
              r.rate == null ? "No rate for today" : money(r.rate),
          },
          {
            key: "effective_date",
            label: "Effective from",
            render: (r) => date(r.effective_date),
          },
          {
            key: "active",
            label: "Status",
            render: (r) => <Badge value={r.active ? "Active" : "Inactive"} />,
          },
        ]}
        rows={filtered}
        actions={(r) => (
          <ActionMenu
            label={"Actions for " + r.name}
            items={[
              {
                label: "Edit / Set Rate",
                disabled: !canWrite,
                action: () => edit(r),
              },
              { label: "Rate History", action: () => showHistory(r) },
              {
                label: r.active ? "Deactivate" : "Activate",
                disabled: !canWrite,
                action: () => {
                  setMessage("");
                  setStatusTarget(r);
                },
              },
            ]}
          />
        )}
      />
      {form && (
        <Modal
          title={form.id ? "Edit Work Type / Rate" : "Add Work Type"}
          onClose={() => setForm(null)}
        >
          <form onSubmit={save}>
            <div className="form-grid work-master-form">
              <Field
                label="Work code"
                placeholder="Auto if blank"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
              />
              <Field
                label="Work name"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
              <Select
                label="Unit"
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
              >
                <option>Piece</option>
                <option>Meter</option>
              </Select>
              <Field
                label="Rate per unit"
                type="number"
                min="0"
                step="0.01"
                required
                value={form.rate}
                onChange={(e) => setForm({ ...form, rate: e.target.value })}
              />
              <Field
                label="Effective date"
                type="date"
                required
                value={form.effective_date}
                onChange={(e) =>
                  setForm({ ...form, effective_date: e.target.value })
                }
              />
              <Select
                label="Status"
                value={String(form.active)}
                onChange={(e) =>
                  setForm({ ...form, active: e.target.value === "true" })
                }
              >
                <option value="true">Active</option>
                <option value="false">Inactive</option>
              </Select>
              <div className="master-field-wide">
                <Field
                  label="Description (optional)"
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                />
              </div>
              {form.id && (
                <div className="master-field-wide">
                  <Field
                    label="Reason for correcting an existing rate"
                    value={form.reason || ""}
                    onChange={(e) =>
                      setForm({ ...form, reason: e.target.value })
                    }
                  />
                </div>
              )}
            </div>
            <Notice message={message} />
            <div className="actions">
              <button type="button" onClick={() => setForm(null)}>
                Cancel
              </button>
              <Submit busy={busy}>Save Work Type</Submit>
            </div>
          </form>
        </Modal>
      )}
      {statusTarget && (
        <Modal
          title={
            statusTarget.active
              ? "Deactivate work type?"
              : "Activate work type?"
          }
          compact
          onClose={() => setStatusTarget(null)}
        >
          <p>{statusTarget.name}</p>
          <p>Existing work entries and their saved rates stay unchanged.</p>
          <Notice message={message} />
          <div className="actions">
            <button type="button" onClick={() => setStatusTarget(null)}>
              Cancel
            </button>
            <button className="primary" disabled={busy} onClick={changeStatus}>
              {statusTarget.active ? "Deactivate" : "Activate"}
            </button>
          </div>
        </Modal>
      )}
      {history && (
        <Modal
          title={history.name + " · Rate History"}
          onClose={() => setHistory(null)}
        >
          <Table
            title="Effective Rates"
            rows={history.data}
            columns={[
              {
                key: "effective_date",
                label: "Effective date",
                render: (r) => date(r.effective_date),
              },
              { key: "rate", label: "Rate", render: (r) => money(r.rate) },
            ]}
          />
          <Table
            title="Change History"
            rows={history.events}
            columns={[
              {
                key: "created_at",
                label: "Date",
                render: (r) => date(r.created_at),
              },
              {
                key: "details",
                label: "Change",
                render: (r) => (
                  <span className="audit-details">
                    {r.action === "WorkTypeStatusChanged" ? (
                      `Status: ${r.details.active ? "Active" : "Inactive"}`
                    ) : (
                      <>
                        {r.details.effectiveDate} ·{" "}
                        {money(r.details.previousRate)} →{" "}
                        {money(r.details.newRate)} ·{" "}
                        {r.details.reason || "Saved"}
                      </>
                    )}
                  </span>
                ),
              },
            ]}
          />
        </Modal>
      )}
      {importModal && (
        <Modal
          title="Import Work Master (Image, PDF, Excel, CSV)"
          onClose={() => !importModal.extracting && !importModal.saving && setImportModal(null)}
        >
          <div style={{ display: "grid", gap: 12 }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "flex-end" }}>
              <label style={{ flex: "1 1 240px" }}>
                Rate sheet (Image, PDF, Excel, or CSV)
                <input
                  type="file"
                  accept="image/*,application/pdf,.pdf,.csv,.xlsx,.xls"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      if (isSpreadsheetFile(file)) {
                        const rawRows = await parseSpreadsheetRows(file);
                        const byName = new Map(
                          rows.map((r) => [String(r.name || "").trim().toLowerCase(), r]),
                        );
                        const parsed = rawRows
                          .map((r, idx) => {
                            const norm = Object.fromEntries(
                              Object.entries(r).map(([k, v]) => [k.trim().toLowerCase(), v]),
                            );
                            const name = String(
                              norm["work name"] || norm["work type"] || norm["item name"] || norm["name"] || "",
                            ).trim();
                            const rateVal = Number(
                              norm["rate"] ?? norm["amount"] ?? norm["price"] ?? norm["rate per unit"] ?? "",
                            );
                            if (!name || !Number.isFinite(rateVal) || rateVal < 0) return null;
                            const unitRaw = String(norm["unit"] || "").trim();
                            const unit = ["Piece", "Meter"].includes(unitRaw) ? unitRaw : importModal.defaultUnit;
                            const match = byName.get(name.toLowerCase()) || null;
                            return {
                              key: `csv-${idx}-${Date.now()}`,
                              selected: !match || importModal.duplicateAction === "update",
                              name,
                              rate: String(Math.round(rateVal * 100) / 100),
                              unit,
                              description: String(norm["section"] || norm["remarks"] || norm["description"] || "").trim(),
                              existing: match ? { id: match.id, code: match.code, rate: Number(match.rate) } : null,
                            };
                          })
                          .filter(Boolean);
                        setImportModal((m) =>
                          m
                            ? {
                                ...m,
                                image: "",
                                isPdf: false,
                                fileName: file.name,
                                items: parsed,
                                error: parsed.length
                                  ? ""
                                  : "No valid rows found. Include columns: Work Name, Rate (and optional Unit, Section).",
                              }
                            : m,
                        );
                      } else {
                        const dataUrl = await readImageOrPdfForAi(file);
                        setImportModal((m) =>
                          m
                            ? {
                                ...m,
                                image: dataUrl,
                                isPdf: isPdfFile(file),
                                fileName: file.name,
                                error: "",
                              }
                            : m,
                        );
                      }
                    } catch (err) {
                      setImportModal((m) =>
                        m ? { ...m, error: err.message } : m,
                      );
                    }
                  }}
                />
              </label>
              <button
                type="button"
                onClick={() =>
                  downloadCsv(
                    "work-master-sample.csv",
                    ["Work Name", "Rate", "Unit", "Section"],
                    [
                      ["BACK RICE - O/L", "0.60", "Piece", "BACK PARTS"],
                      ["SIDE O/L", "1.60", "Piece", "ASSEMBLY"],
                    ],
                  )
                }
              >
                Sample CSV
              </button>
              <button
                type="button"
                className="primary"
                disabled={!importModal.image || importModal.extracting || importModal.saving}
                onClick={async () => {
                  setImportModal((m) =>
                    m ? { ...m, extracting: true, error: "" } : m,
                  );
                  try {
                    const res = await api("/work-types/extract-image", "POST", {
                      image: importModal.image,
                    });
                    const items = (res.items || []).map((item, idx) => ({
                      key: `${idx}-${Date.now()}`,
                      selected: !item.existing || importModal.duplicateAction === "update",
                      name: item.name,
                      rate: String(item.rate),
                      unit: item.unit || importModal.defaultUnit,
                      description: item.section || "",
                      existing: item.existing || null,
                    }));
                    setImportModal((m) =>
                      m
                        ? {
                            ...m,
                            extracting: false,
                            provider: res.provider || "",
                            items,
                            error: items.length
                              ? ""
                              : "No work items with numeric rates were found in this file.",
                          }
                        : m,
                    );
                  } catch (err) {
                    setImportModal((m) =>
                      m
                        ? { ...m, extracting: false, error: err.message }
                        : m,
                    );
                  }
                }}
              >
                {importModal.extracting ? "Extracting..." : "Extract Rates with AI"}
              </button>
            </div>

            {(importModal.image || importModal.items.length > 0) && (
              <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
                {importModal.image &&
                  (importModal.isPdf ? (
                    <span style={{ padding: "8px 12px", background: "#dbeafe", color: "#1e3a8a", borderRadius: 6, fontSize: 12.5, fontWeight: 700 }}>
                      PDF ready: {importModal.fileName}
                    </span>
                  ) : (
                    <img
                      src={importModal.image}
                      alt="Rate sheet preview"
                      style={{
                        maxHeight: 110,
                        maxWidth: 180,
                        borderRadius: 6,
                        border: "1px solid #cbd5e1",
                        objectFit: "contain",
                      }}
                    />
                  ))}
                <div className="form-grid" style={{ flex: "1 1 320px", margin: 0 }}>
                  <Field
                    label="Effective from"
                    type="date"
                    value={importModal.effectiveDate}
                    onChange={(e) =>
                      setImportModal((m) =>
                        m ? { ...m, effectiveDate: e.target.value } : m,
                      )
                    }
                  />
                  <Select
                    label="Default unit"
                    value={importModal.defaultUnit}
                    onChange={(e) => {
                      const u = e.target.value;
                      setImportModal((m) =>
                        m
                          ? {
                              ...m,
                              defaultUnit: u,
                              items: m.items.map((r) => ({ ...r, unit: u })),
                            }
                          : m,
                      );
                    }}
                  >
                    <option>Piece</option>
                    <option>Meter</option>
                  </Select>
                  <Select
                    label="If name already exists"
                    value={importModal.duplicateAction}
                    onChange={(e) => {
                      const act = e.target.value;
                      setImportModal((m) =>
                        m ? { ...m, duplicateAction: act } : m,
                      );
                    }}
                  >
                    <option value="skip">Skip existing</option>
                    <option value="update">Update rate</option>
                  </Select>
                </div>
              </div>
            )}

            <Notice message={importModal.error} />

            {importModal.items.length > 0 && (
              <div style={{ maxHeight: "42vh", overflowY: "auto", border: "1px solid #e2e8f0", borderRadius: 8 }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                  <thead>
                    <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0" }}>
                      <th style={{ padding: 6, width: 32 }}>
                        <input
                          type="checkbox"
                          checked={importModal.items.every((r) => r.selected)}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setImportModal((m) =>
                              m
                                ? {
                                    ...m,
                                    items: m.items.map((r) => ({ ...r, selected: checked })),
                                  }
                                : m,
                            );
                          }}
                        />
                      </th>
                      <th style={{ padding: 6, textAlign: "left" }}>Work name</th>
                      <th style={{ padding: 6, width: 95, textAlign: "left" }}>Rate (₹)</th>
                      <th style={{ padding: 6, width: 95, textAlign: "left" }}>Unit</th>
                      <th style={{ padding: 6, textAlign: "left" }}>Section / Remarks</th>
                      <th style={{ padding: 6, width: 110, textAlign: "left" }}>Status</th>
                      <th style={{ padding: 6, width: 65 }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {importModal.items.map((row) => (
                      <tr key={row.key} style={{ borderBottom: "1px solid #f1f5f9" }}>
                        <td style={{ padding: 6, textAlign: "center" }}>
                          <input
                            type="checkbox"
                            checked={row.selected}
                            onChange={(e) =>
                              setImportModal((m) =>
                                m
                                  ? {
                                      ...m,
                                      items: m.items.map((r) =>
                                        r.key === row.key
                                          ? { ...r, selected: e.target.checked }
                                          : r,
                                      ),
                                    }
                                  : m,
                              )
                            }
                          />
                        </td>
                        <td style={{ padding: 4 }}>
                          <input
                            value={row.name}
                            onChange={(e) =>
                              setImportModal((m) =>
                                m
                                  ? {
                                      ...m,
                                      items: m.items.map((r) =>
                                        r.key === row.key ? { ...r, name: e.target.value } : r,
                                      ),
                                    }
                                  : m,
                              )
                            }
                          />
                        </td>
                        <td style={{ padding: 4 }}>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={row.rate}
                            onChange={(e) =>
                              setImportModal((m) =>
                                m
                                  ? {
                                      ...m,
                                      items: m.items.map((r) =>
                                        r.key === row.key ? { ...r, rate: e.target.value } : r,
                                      ),
                                    }
                                  : m,
                              )
                            }
                          />
                        </td>
                        <td style={{ padding: 4 }}>
                          <select
                            value={row.unit}
                            onChange={(e) =>
                              setImportModal((m) =>
                                m
                                  ? {
                                      ...m,
                                      items: m.items.map((r) =>
                                        r.key === row.key ? { ...r, unit: e.target.value } : r,
                                      ),
                                    }
                                  : m,
                              )
                            }
                          >
                            <option>Piece</option>
                            <option>Meter</option>
                          </select>
                        </td>
                        <td style={{ padding: 4 }}>
                          <input
                            value={row.description}
                            onChange={(e) =>
                              setImportModal((m) =>
                                m
                                  ? {
                                      ...m,
                                      items: m.items.map((r) =>
                                        r.key === row.key
                                          ? { ...r, description: e.target.value }
                                          : r,
                                      ),
                                    }
                                  : m,
                              )
                            }
                          />
                        </td>
                        <td style={{ padding: 6, fontSize: 12 }}>
                          {row.existing ? (
                            <span style={{ color: "#b45309", fontWeight: 600 }}>
                              Exists ({money(row.existing.rate)})
                            </span>
                          ) : (
                            <span style={{ color: "#15803d", fontWeight: 600 }}>New</span>
                          )}
                        </td>
                        <td style={{ padding: 4 }}>
                          <button
                            type="button"
                            onClick={() =>
                              setImportModal((m) =>
                                m
                                  ? {
                                      ...m,
                                      items: m.items.filter((r) => r.key !== row.key),
                                    }
                                  : m,
                              )
                            }
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="actions" style={{ justifyContent: "space-between" }}>
              <button
                type="button"
                disabled={importModal.saving}
                onClick={() =>
                  setImportModal((m) =>
                    m
                      ? {
                          ...m,
                          items: [
                            ...m.items,
                            {
                              key: `manual-${Date.now()}`,
                              selected: true,
                              name: "",
                              rate: "",
                              unit: m.defaultUnit,
                              description: "",
                              existing: null,
                            },
                          ],
                        }
                      : m,
                  )
                }
              >
                + Add Row
              </button>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  type="button"
                  disabled={importModal.saving}
                  onClick={() => setImportModal(null)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="primary"
                  disabled={
                    importModal.saving ||
                    !importModal.items.some((r) => r.selected && r.name.trim())
                  }
                  onClick={async () => {
                    const chosen = importModal.items.filter(
                      (r) => r.selected && r.name.trim(),
                    );
                    if (!chosen.length) return;
                    setImportModal((m) =>
                      m ? { ...m, saving: true, error: "" } : m,
                    );
                    try {
                      const res = await api("/work-types/bulk", "POST", {
                        requestId: request(),
                        effective_date:
                          importModal.effectiveDate || DEFAULT_WORK_EFFECTIVE_DATE,
                        duplicate_action: importModal.duplicateAction,
                        items: chosen.map((r) => ({
                          name: r.name.trim(),
                          rate: Number(r.rate),
                          unit: r.unit,
                          description: r.description.trim(),
                        })),
                      });
                      setImportModal(null);
                      setRevision((x) => x + 1);
                      setSuccess(res.message || "Work types imported.");
                    } catch (err) {
                      setImportModal((m) =>
                        m ? { ...m, saving: false, error: err.message } : m,
                      );
                    }
                  }}
                >
                  {importModal.saving
                    ? "Importing..."
                    : `Import ${importModal.items.filter((r) => r.selected && r.name.trim()).length} Work Types`}
                </button>
              </div>
            </div>
          </div>
        </Modal>
      )}
      {printRows && (
        <Modal
          title="Print Work Master"
          onClose={() => setPrintRows(null)}
        >
          <div className="actions no-print" style={{ justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <span style={{ fontSize: 12, color: "#64748b" }}>Showing {printRows.length} work types</span>
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" className="primary" onClick={() => window.print()}>
                Print Now
              </button>
              <button type="button" onClick={() => setPrintRows(null)}>
                Close
              </button>
            </div>
          </div>
          <article className="sheet payroll-print" style={{ padding: 14, borderRadius: 10, border: "1px solid #cbd5e1", background: "#fff" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingBottom: 8, borderBottom: "2px solid #0f172a", marginBottom: 10 }}>
              <strong style={{ fontSize: 15, color: "#0f172a" }}>Work Master Rate List</strong>
              <span style={{ fontSize: 11.5, color: "#475569" }}>Printed: {date(today())} · {printRows.length} items</span>
            </div>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
              <thead>
                <tr>
                  <th style={{ background: "#1e3a8a", color: "#fff", textAlign: "left", padding: "7px 8px", fontSize: 10.5 }}>WORK CODE</th>
                  <th style={{ background: "#1e3a8a", color: "#fff", textAlign: "left", padding: "7px 8px", fontSize: 10.5 }}>WORK TYPE</th>
                  <th style={{ background: "#1e3a8a", color: "#fff", textAlign: "left", padding: "7px 8px", fontSize: 10.5 }}>UNIT</th>
                  <th style={{ background: "#1e3a8a", color: "#fff", textAlign: "left", padding: "7px 8px", fontSize: 10.5 }}>PRICE</th>
                  <th style={{ background: "#1e3a8a", color: "#fff", textAlign: "left", padding: "7px 8px", fontSize: 10.5 }}>STATUS</th>
                </tr>
              </thead>
              <tbody>
                {printRows.map((r) => (
                  <tr key={r.id}>
                    <td style={{ padding: "6px 8px", borderBottom: "1px solid #e2e8f0" }}><strong>{r.code}</strong></td>
                    <td style={{ padding: "6px 8px", borderBottom: "1px solid #e2e8f0" }}>{r.name}</td>
                    <td style={{ padding: "6px 8px", borderBottom: "1px solid #e2e8f0" }}>{r.unit}</td>
                    <td style={{ padding: "6px 8px", borderBottom: "1px solid #e2e8f0", fontWeight: 700 }}>{r.rate == null ? "—" : money(r.rate)}</td>
                    <td style={{ padding: "6px 8px", borderBottom: "1px solid #e2e8f0" }}>{r.active ? "Active" : "Inactive"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </article>
        </Modal>
      )}
    </>
  );
}

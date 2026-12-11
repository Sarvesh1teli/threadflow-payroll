import React, { useState, useEffect } from "react";
import {
  Mic,
  Plus,
  Trash2,
  FilterX,
  Printer,
  Download,
  Upload,
} from "lucide-react";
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
import { today, staffCode, request, Badge, loadPhoto } from "./common";
import { VoiceStaffModal } from "./VoiceStaffModal";
import {
  downloadCsv,
  isPdfFile,
  isSpreadsheetFile,
  parseSpreadsheetRows,
  readImageOrPdfForAi,
} from "./fileImport";
export function StaffPage({ canWrite }) {
  const [staff, setStaff] = useState([]),
    [list, setList] = useState({ summary: {}, total: 0 }),
    [paging, setPaging] = useState({
      page: 1,
      sort: "number",
      direction: "asc",
    }),
    [types, setTypes] = useState([]),
    [search, setSearch] = useState(""),
    [status, setStatus] = useState(""),
    [message, setMessage] = useState(""),
    [saved, setSaved] = useState(false),
    [form, setForm] = useState(null),
    [printStaffRows, setPrintStaffRows] = useState(null),
    [showLoginCodesInPrint, setShowLoginCodesInPrint] = useState(false),
    [importStaffModal, setImportStaffModal] = useState(null),
    [view, setView] = useState(null),
    [confirm, setConfirm] = useState(null),
    [secret, setSecret] = useState(""),
    [busy, setBusy] = useState(false),
    [revision, setRevision] = useState(0),
    [code, setCode] = useState("");
  useEffect(() => {
    let active = true;
    api("/staff?" + new URLSearchParams({ search, status, ...paging }))
      .then((r) => {
        if (active) {
          setStaff(r.data);
          setList(r);
          if (r.page !== paging.page) setPaging({ ...paging, page: r.page });
        }
      })
      .catch((e) => setMessage(e.message));
    return () => {
      active = false;
    };
  }, [search, status, revision, paging]);
  useEffect(() => {
    api("/work-types")
      .then((r) => setTypes(r.data))
      .catch((e) => setMessage(e.message));
    api("/business")
      .then((r) => setCode(r.data.garment_id))
      .catch((e) => setMessage(e.message));
  }, []);
  const refresh = () => setRevision((x) => x + 1);
  async function edit(row) {
    try {
      setForm((await api("/staff/" + row.id)).data);
    } catch (e) {
      setMessage(e.message);
    }
  }
  async function execute(action, row, payload = {}) {
    setBusy(true);
    try {
      const url =
        action === "status"
          ? "/staff/" + row.id + "/status"
          : action === "login"
            ? "/staff/" + row.id + "/login"
            : "/staff-accounts/" +
              row.login_id +
              "/" +
              (action === "statusLogin" ? "status" : action);
      const result = await api(url, "POST", payload);
      setMessage(result.message);
      setConfirm(null);
      if (result.temporaryPassword)
        setSecret({ password: result.temporaryPassword, mobile: row.mobile });
      refresh();
    } catch (e) {
      setMessage(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Notice message={message} />
      {saved && (
        <SuccessToast
          message="Staff profile saved."
          onClose={() => setSaved(false)}
        />
      )}
      <div className="filters staff-list-filters">
        <Field
          label="Search staff"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPaging({ ...paging, page: 1 });
          }}
        />
        <Select
          label="Employment status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPaging({ ...paging, page: 1 });
          }}
        >
          <option value="">All statuses</option>
          {["Active", "Inactive", "Left"].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </Select>
        <button
          onClick={() => {
            setPaging({ ...paging, page: 1 });
            setSearch("");
            setStatus("");
          }}
        >
          <FilterX size={15} />
          Clear Filters
        </button>
        <button
          onClick={async () => {
            try {
              const all = await api(
                "/staff?" +
                  new URLSearchParams({
                    search,
                    status,
                    sort: paging.sort,
                    direction: paging.direction,
                  }),
              );
              setPrintStaffRows(all.data || staff);
            } catch (err) {
              setMessage(err.message);
            }
          }}
        >
          <Printer size={15} />
          Print
        </button>
        <button
          onClick={async () => {
            try {
              const all = await api(
                "/staff?" +
                  new URLSearchParams({
                    search,
                    status,
                    sort: paging.sort,
                    direction: paging.direction,
                  }),
              );
              const items = all.data || staff;
              downloadCsv(
                "staff-directory.csv",
                [
                  "Staff ID",
                  "Name",
                  "Mobile",
                  "Salary Type",
                  "Rate / Salary",
                  "Joining Date",
                  "Status",
                  "Login Code",
                ],
                items.map((r) => [
                  staffCode(r.number),
                  r.name,
                  r.mobile || "",
                  r.salary_type,
                  r.salary_type === "Daily Wage"
                    ? r.daily_rate ?? ""
                    : r.salary_type === "Fixed Monthly"
                      ? r.monthly_salary ?? ""
                      : "",
                  r.joining_date || "",
                  r.status,
                  r.login_code || "",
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
            setImportStaffModal({
              file: "",
              isPdf: false,
              fileName: "",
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
          onClick={() => setForm({})}
        >
          <Plus size={16} />
          Add Staff
        </button>
      </div>
      <Stats
        className="staff-summary-row"
        items={[
          ["Staff", list.total],
          ["Active", list.summary.active],
          ["Login enabled", list.summary.login_enabled],
        ]}
      />
      <Table
        title="Staff"
        hideTitle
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
          {
            key: "number",
            label: "Staff ID",
            render: (r) => staffCode(r.number),
          },
          { key: "name", label: "Name" },
          { key: "mobile", label: "Mobile" },
          { key: "salary_type", label: "Salary Type" },
          {
            key: "status",
            label: "Employment",
            render: (r) => <Badge value={r.status} />,
          },
          {
            key: "login_enabled",
            label: "Login",
            render: (r) =>
              r.login_enabled
                ? "Enabled"
                : r.login_id
                  ? "Disabled"
                  : "Not created",
          },
        ]}
        rows={staff}
        actions={(row) => (
          <ActionMenu
            label={"Actions for " + row.name}
            items={[
              { label: "View Profile", action: () => setView(row) },
              { label: "Edit", disabled: !canWrite, action: () => edit(row) },
              {
                disabled: !canWrite,
                label:
                  row.status === "Active"
                    ? "Deactivate"
                    : "Reactivate / Rejoin",
                action: () =>
                  setConfirm({
                    action: "status",
                    row,
                    status: row.status === "Active" ? "Inactive" : "Active",
                  }),
              },
              ...(row.status !== "Left"
                ? [
                    {
                      label: "Mark as Left",
                      disabled: !canWrite,
                      action: () =>
                        setConfirm({ action: "status", row, status: "Left" }),
                    },
                  ]
                : []),
              ...(!row.login_id
                ? [
                    {
                      label: "Enable Login",
                      disabled: !canWrite || row.status !== "Active",
                      action: () => setConfirm({ action: "login", row }),
                    },
                  ]
                : [
                    {
                      label: "Reset Login",
                      disabled: !canWrite || row.status !== "Active",
                      action: () => setConfirm({ action: "reset", row }),
                    },
                    {
                      disabled: !canWrite,
                      label: row.login_enabled
                        ? "Disable Login"
                        : "Enable Login",
                      action: () => setConfirm({ action: "loginStatus", row }),
                    },
                  ]),
            ]}
          />
        )}
      />
      {form && (
        <StaffForm
          initial={form}
          types={types}
          onClose={() => setForm(null)}
          onSaved={() => {
            setForm(null);
            refresh();
            setMessage("");
            setSaved(true);
          }}
        />
      )}
      {view && <StaffDetails staff={view} onClose={() => setView(null)} />}
      {confirm && (
        <StaffConfirmation
          value={confirm}
          busy={busy}
          message={message}
          onClose={() => setConfirm(null)}
          onConfirm={(body) =>
            execute(
              confirm.action === "loginStatus" ? "statusLogin" : confirm.action,
              confirm.row,
              body,
            )
          }
        />
      )}
      {secret && (
        <Modal
          title="Temporary Staff Password"
          compact
          onClose={() => setSecret("")}
        >
          <p>
            Garment ID · {code}
            <br />
            Mobile · {secret.mobile}
          </p>
          <code>{secret.password}</code>
          <p>Expires in 48 hours. Staff must change it at first login.</p>
          <button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(`ThreadFlow Payroll
Garment ID: ${code}
Mobile: ${secret.mobile}
Temporary password: ${secret.password}
Open ${location.origin} and choose Staff Sign In.`);
                setMessage("Login details copied.");
              } catch {
                setMessage("Select and copy the displayed details.");
              }
            }}
          >
            Copy Login Details
          </button>
          <button onClick={() => setSecret("")}>Close</button>
        </Modal>
      )}
      {printStaffRows && (
        <Modal
          title="Print Staff Directory"
          onClose={() => setPrintStaffRows(null)}
        >
          <div
            className="actions no-print"
            style={{
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 8,
              marginBottom: 10,
            }}
          >
            <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
              <span style={{ fontSize: 12, color: "#64748b" }}>
                Showing {printStaffRows.length} staff
              </span>
              <label style={{ display: "inline-flex", gap: 6, alignItems: "center", fontSize: 12.5, fontWeight: 600 }}>
                <input
                  type="checkbox"
                  checked={showLoginCodesInPrint}
                  onChange={(e) => setShowLoginCodesInPrint(e.target.checked)}
                />
                Include Login Codes
              </label>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button
                type="button"
                className="primary"
                onClick={() => window.print()}
              >
                Print Now
              </button>
              <button type="button" onClick={() => setPrintStaffRows(null)}>
                Close
              </button>
            </div>
          </div>
          <article
            className="sheet payroll-print"
            style={{
              padding: 14,
              borderRadius: 10,
              border: "1px solid #cbd5e1",
              background: "#fff",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                paddingBottom: 8,
                borderBottom: "2px solid #0f172a",
                marginBottom: 10,
              }}
            >
              <strong style={{ fontSize: 15, color: "#0f172a" }}>
                Staff Directory
              </strong>
              <span style={{ fontSize: 11.5, color: "#475569" }}>
                Printed: {date(today())} · {printStaffRows.length} staff
              </span>
            </div>
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                fontSize: 12,
              }}
            >
              <thead>
                <tr>
                  <th style={{ background: "#1e3a8a", color: "#fff", textAlign: "left", padding: "7px 8px", fontSize: 10.5 }}>
                    STAFF ID
                  </th>
                  <th style={{ background: "#1e3a8a", color: "#fff", textAlign: "left", padding: "7px 8px", fontSize: 10.5 }}>
                    NAME
                  </th>
                  <th style={{ background: "#1e3a8a", color: "#fff", textAlign: "left", padding: "7px 8px", fontSize: 10.5 }}>
                    MOBILE
                  </th>
                  <th style={{ background: "#1e3a8a", color: "#fff", textAlign: "left", padding: "7px 8px", fontSize: 10.5 }}>
                    SALARY TYPE
                  </th>
                  <th style={{ background: "#1e3a8a", color: "#fff", textAlign: "left", padding: "7px 8px", fontSize: 10.5 }}>
                    STATUS
                  </th>
                  {showLoginCodesInPrint && (
                    <th style={{ background: "#1e3a8a", color: "#fff", textAlign: "left", padding: "7px 8px", fontSize: 10.5 }}>
                      LOGIN CODE
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {printStaffRows.map((r) => (
                  <tr key={r.id}>
                    <td style={{ padding: "6px 8px", borderBottom: "1px solid #e2e8f0" }}>
                      <strong>{staffCode(r.number)}</strong>
                    </td>
                    <td style={{ padding: "6px 8px", borderBottom: "1px solid #e2e8f0" }}>
                      {r.name}
                    </td>
                    <td style={{ padding: "6px 8px", borderBottom: "1px solid #e2e8f0" }}>
                      {r.mobile || "—"}
                    </td>
                    <td style={{ padding: "6px 8px", borderBottom: "1px solid #e2e8f0" }}>
                      {r.salary_type}
                    </td>
                    <td style={{ padding: "6px 8px", borderBottom: "1px solid #e2e8f0" }}>
                      {r.status}
                    </td>
                    {showLoginCodesInPrint && (
                      <td style={{ padding: "6px 8px", borderBottom: "1px solid #e2e8f0", fontWeight: 700, letterSpacing: 1 }}>
                        {r.login_code || "—"}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </article>
        </Modal>
      )}
      {importStaffModal && (
        <Modal
          title="Import Staff (Image, PDF, Excel, CSV)"
          onClose={() =>
            !importStaffModal.extracting &&
            !importStaffModal.saving &&
            setImportStaffModal(null)
          }
        >
          <div style={{ display: "grid", gap: 12 }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "flex-end" }}>
              <label style={{ flex: "1 1 240px" }}>
                Staff sheet (Image, PDF, Excel, or CSV)
                <input
                  type="file"
                  accept="image/*,application/pdf,.pdf,.csv,.xlsx,.xls"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      if (isSpreadsheetFile(file)) {
                        const rawRows = await parseSpreadsheetRows(file);
                        const existingRes = await api("/staff");
                        const allExisting = existingRes.data || staff;
                        const byMobile = new Map(
                          allExisting
                            .filter((s) => s.mobile)
                            .map((s) => [String(s.mobile).replace(/\D+/g, ""), s]),
                        );
                        const byName = new Map(
                          allExisting.map((s) => [
                            String(s.name || "").trim().toLowerCase(),
                            s,
                          ]),
                        );
                        const parsed = rawRows
                          .map((r, idx) => {
                            const norm = Object.fromEntries(
                              Object.entries(r).map(([k, v]) => [
                                k.trim().toLowerCase(),
                                v,
                              ]),
                            );
                            const name = String(
                              norm["name"] ||
                                norm["staff name"] ||
                                norm["employee name"] ||
                                norm["employee"] ||
                                "",
                            ).trim();
                            if (!name) return null;
                            const mobileRaw = String(
                              norm["mobile"] ||
                                norm["phone"] ||
                                norm["mobile number"] ||
                                norm["contact"] ||
                                "",
                            ).replace(/\D+/g, "");
                            const mobile =
                              mobileRaw.length > 10 ? mobileRaw.slice(-10) : mobileRaw;
                            const stRaw = String(
                              norm["salary type"] || norm["salary_type"] || "Piece Rate",
                            )
                              .trim()
                              .toLowerCase();
                            const salary_type = stRaw.includes("daily")
                              ? "Daily Wage"
                              : stRaw.includes("fixed") || stRaw.includes("month")
                                ? "Fixed Monthly"
                                : "Piece Rate";
                            const rateNum = Number(
                              norm["daily rate"] ??
                                norm["monthly salary"] ??
                                norm["rate / salary"] ??
                                norm["rate"] ??
                                norm["salary"] ??
                                0,
                            );
                            const existing =
                              (mobile && byMobile.get(mobile)) ||
                              byName.get(name.toLowerCase()) ||
                              null;
                            return {
                              key: `${idx}-${Date.now()}`,
                              selected:
                                !existing ||
                                importStaffModal.duplicateAction === "update",
                              name,
                              mobile,
                              salary_type,
                              daily_rate:
                                salary_type === "Daily Wage" && Number.isFinite(rateNum) && rateNum > 0
                                  ? String(rateNum)
                                  : "",
                              monthly_salary:
                                salary_type === "Fixed Monthly" && Number.isFinite(rateNum) && rateNum > 0
                                  ? String(rateNum)
                                  : "",
                              joining_date: String(
                                norm["joining date"] || norm["joining_date"] || today(),
                              ).slice(0, 10),
                              address: String(norm["address"] || "").trim(),
                              existing: existing
                                ? {
                                    id: existing.id,
                                    name: existing.name,
                                    mobile: existing.mobile,
                                  }
                                : null,
                            };
                          })
                          .filter(Boolean);
                        setImportStaffModal((m) =>
                          m
                            ? {
                                ...m,
                                file: "",
                                isPdf: false,
                                fileName: file.name,
                                provider: "Spreadsheet",
                                items: parsed,
                                error: parsed.length
                                  ? ""
                                  : "No valid staff rows found. Include at least a Name column (plus optional Mobile, Salary Type, Rate / Salary).",
                              }
                            : m,
                        );
                      } else {
                        const dataUrl = await readImageOrPdfForAi(file);
                        setImportStaffModal((m) =>
                          m
                            ? {
                                ...m,
                                file: dataUrl,
                                isPdf: isPdfFile(file),
                                fileName: file.name,
                                error: "",
                              }
                            : m,
                        );
                      }
                    } catch (err) {
                      setImportStaffModal((m) =>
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
                    "staff-sample.csv",
                    [
                      "Name",
                      "Mobile",
                      "Salary Type",
                      "Rate / Salary",
                      "Joining Date",
                      "Address",
                    ],
                    [
                      ["Ramesh Kumar", "9876543210", "Piece Rate", "", today(), ""],
                      ["Sita Devi", "9876543211", "Daily Wage", "550", today(), ""],
                    ],
                  )
                }
              >
                Sample CSV
              </button>
              <button
                type="button"
                className="primary"
                disabled={
                  !importStaffModal.file ||
                  importStaffModal.extracting ||
                  importStaffModal.saving
                }
                onClick={async () => {
                  setImportStaffModal((m) =>
                    m ? { ...m, extracting: true, error: "" } : m,
                  );
                  try {
                    const res = await api("/staff/extract-file", "POST", {
                      file: importStaffModal.file,
                    });
                    const items = (res.items || []).map((item, idx) => ({
                      key: `${idx}-${Date.now()}`,
                      selected:
                        !item.existing ||
                        importStaffModal.duplicateAction === "update",
                      name: item.name || "",
                      mobile: item.mobile || "",
                      salary_type: item.salary_type || "Piece Rate",
                      daily_rate:
                        item.daily_rate != null ? String(item.daily_rate) : "",
                      monthly_salary:
                        item.monthly_salary != null
                          ? String(item.monthly_salary)
                          : "",
                      joining_date: item.joining_date || today(),
                      address: item.address || "",
                      existing: item.existing || null,
                    }));
                    setImportStaffModal((m) =>
                      m
                        ? {
                            ...m,
                            extracting: false,
                            provider: res.provider || "",
                            items,
                            error: items.length
                              ? ""
                              : "No staff records were found in this file.",
                          }
                        : m,
                    );
                  } catch (err) {
                    setImportStaffModal((m) =>
                      m
                        ? { ...m, extracting: false, error: err.message }
                        : m,
                    );
                  }
                }}
              >
                {importStaffModal.extracting
                  ? "Extracting..."
                  : "Extract Staff with AI"}
              </button>
            </div>

            {(importStaffModal.file || importStaffModal.items.length > 0) && (
              <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
                {importStaffModal.file &&
                  (importStaffModal.isPdf ? (
                    <span
                      style={{
                        padding: "8px 12px",
                        background: "#dbeafe",
                        color: "#1e3a8a",
                        borderRadius: 6,
                        fontSize: 12.5,
                        fontWeight: 700,
                      }}
                    >
                      PDF ready: {importStaffModal.fileName}
                    </span>
                  ) : (
                    <img
                      src={importStaffModal.file}
                      alt="Staff list preview"
                      style={{
                        maxHeight: 110,
                        maxWidth: 180,
                        borderRadius: 6,
                        border: "1px solid #cbd5e1",
                        objectFit: "contain",
                      }}
                    />
                  ))}
                <Select
                  label="If staff already exists"
                  value={importStaffModal.duplicateAction}
                  onChange={(e) => {
                    const action = e.target.value;
                    setImportStaffModal((m) =>
                      m
                        ? {
                            ...m,
                            duplicateAction: action,
                            items: m.items.map((it) => ({
                              ...it,
                              selected: it.existing
                                ? action === "update"
                                : it.selected,
                            })),
                          }
                        : m,
                    );
                  }}
                >
                  <option value="skip">Skip existing staff</option>
                  <option value="update">Update existing staff</option>
                </Select>
              </div>
            )}

            {importStaffModal.error && (
              <Notice kind="error" text={importStaffModal.error} />
            )}

            {importStaffModal.items.length > 0 && (
              <div style={{ maxHeight: 340, overflowY: "auto", border: "1px solid #e2e8f0", borderRadius: 8 }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
                  <thead>
                    <tr style={{ background: "#f8fafc", textAlign: "left" }}>
                      <th style={{ padding: 6 }}>
                        <input
                          type="checkbox"
                          checked={importStaffModal.items.every((r) => r.selected)}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setImportStaffModal((m) =>
                              m
                                ? {
                                    ...m,
                                    items: m.items.map((r) => ({
                                      ...r,
                                      selected: checked,
                                    })),
                                  }
                                : m,
                            );
                          }}
                        />
                      </th>
                      <th style={{ padding: 6 }}>Name</th>
                      <th style={{ padding: 6 }}>Mobile</th>
                      <th style={{ padding: 6 }}>Salary Type</th>
                      <th style={{ padding: 6 }}>Rate / Salary</th>
                      <th style={{ padding: 6 }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {importStaffModal.items.map((item, idx) => (
                      <tr key={item.key} style={{ borderTop: "1px solid #e2e8f0" }}>
                        <td style={{ padding: 6 }}>
                          <input
                            type="checkbox"
                            checked={item.selected}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setImportStaffModal((m) =>
                                m
                                  ? {
                                      ...m,
                                      items: m.items.map((r, i) =>
                                        i === idx ? { ...r, selected: checked } : r,
                                      ),
                                    }
                                  : m,
                              );
                            }}
                          />
                        </td>
                        <td style={{ padding: 4 }}>
                          <input
                            type="text"
                            value={item.name}
                            onChange={(e) => {
                              const val = e.target.value;
                              setImportStaffModal((m) =>
                                m
                                  ? {
                                      ...m,
                                      items: m.items.map((r, i) =>
                                        i === idx ? { ...r, name: val } : r,
                                      ),
                                    }
                                  : m,
                              );
                            }}
                            style={{ width: "100%", minWidth: 130 }}
                          />
                        </td>
                        <td style={{ padding: 4 }}>
                          <input
                            type="text"
                            value={item.mobile}
                            onChange={(e) => {
                              const val = e.target.value;
                              setImportStaffModal((m) =>
                                m
                                  ? {
                                      ...m,
                                      items: m.items.map((r, i) =>
                                        i === idx ? { ...r, mobile: val } : r,
                                      ),
                                    }
                                  : m,
                              );
                            }}
                            style={{ width: 105 }}
                          />
                        </td>
                        <td style={{ padding: 4 }}>
                          <select
                            value={item.salary_type}
                            onChange={(e) => {
                              const val = e.target.value;
                              setImportStaffModal((m) =>
                                m
                                  ? {
                                      ...m,
                                      items: m.items.map((r, i) =>
                                        i === idx ? { ...r, salary_type: val } : r,
                                      ),
                                    }
                                  : m,
                              );
                            }}
                          >
                            <option>Piece Rate</option>
                            <option>Daily Wage</option>
                            <option>Fixed Monthly</option>
                          </select>
                        </td>
                        <td style={{ padding: 4 }}>
                          {item.salary_type === "Piece Rate" ? (
                            <span style={{ fontSize: 11, color: "#64748b" }}>Piece Work</span>
                          ) : (
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={
                                item.salary_type === "Daily Wage"
                                  ? item.daily_rate
                                  : item.monthly_salary
                              }
                              onChange={(e) => {
                                const val = e.target.value;
                                setImportStaffModal((m) =>
                                  m
                                    ? {
                                        ...m,
                                        items: m.items.map((r, i) =>
                                          i === idx
                                            ? item.salary_type === "Daily Wage"
                                              ? { ...r, daily_rate: val }
                                              : { ...r, monthly_salary: val }
                                            : r,
                                        ),
                                      }
                                    : m,
                                );
                              }}
                              style={{ width: 85 }}
                            />
                          )}
                        </td>
                        <td style={{ padding: 6 }}>
                          {item.existing ? (
                            <span style={{ fontSize: 11, color: "#b45309" }}>
                              Exists
                            </span>
                          ) : (
                            <span style={{ fontSize: 11, color: "#15803d" }}>New</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="actions" style={{ justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: 12, color: "#64748b" }}>
                {importStaffModal.items.length
                  ? `${importStaffModal.items.filter((r) => r.selected).length} of ${importStaffModal.items.length} selected${importStaffModal.provider ? ` · ${importStaffModal.provider}` : ""}`
                  : "Upload an image, PDF, Excel (.xlsx/.xls), or CSV of your staff list."}
              </span>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  type="button"
                  disabled={importStaffModal.extracting || importStaffModal.saving}
                  onClick={() => setImportStaffModal(null)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="primary"
                  disabled={
                    importStaffModal.saving ||
                    !importStaffModal.items.some((r) => r.selected && r.name.trim())
                  }
                  onClick={async () => {
                    const chosen = importStaffModal.items.filter(
                      (r) => r.selected && r.name.trim(),
                    );
                    if (!chosen.length) return;
                    setImportStaffModal((m) =>
                      m ? { ...m, saving: true, error: "" } : m,
                    );
                    try {
                      const res = await api("/staff/bulk", "POST", {
                        requestId: request(),
                        duplicate_action: importStaffModal.duplicateAction,
                        items: chosen.map((r) => ({
                          name: r.name.trim(),
                          mobile: r.mobile.trim() || null,
                          salary_type: r.salary_type,
                          daily_rate:
                            r.salary_type === "Daily Wage"
                              ? Number(r.daily_rate || 0)
                              : null,
                          monthly_salary:
                            r.salary_type === "Fixed Monthly"
                              ? Number(r.monthly_salary || 0)
                              : null,
                          joining_date: r.joining_date || today(),
                          address: r.address.trim() || null,
                        })),
                      });
                      setImportStaffModal(null);
                      refresh();
                      setMessage(res.message || "Staff imported.");
                      setSaved(true);
                    } catch (err) {
                      setImportStaffModal((m) =>
                        m ? { ...m, saving: false, error: err.message } : m,
                      );
                    }
                  }}
                >
                  {importStaffModal.saving
                    ? "Importing..."
                    : `Import ${importStaffModal.items.filter((r) => r.selected && r.name.trim()).length} Staff`}
                </button>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
function StaffForm({ initial, types, onClose, onSaved }) {
  const isEdit = Boolean(initial?.id);
  const emptyRow = (overrides = {}) => ({
    key: request(),
    name: "",
    mobile: "",
    address: "",
    bank_name: "",
    ifsc_code: "",
    account_number: "",
    photo: "",
    joining_date: today(),
    salary_type: "Piece Rate",
    daily_rate: "0",
    monthly_salary: "0",
    primary_work_type_id: "",
    ...overrides,
    requestId: request(),
  });
  const [form, setForm] = useState(() => emptyRow(initial)),
    [rows, setRows] = useState(() => [emptyRow(initial)]),
    [showVoice, setShowVoice] = useState(false),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);

  const updateRow = (key, patch) => {
    setRows((prev) =>
      prev.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    );
    setMessage("");
  };

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      if (isEdit) {
        await api("/staff/" + form.id, "PUT", form);
        onSaved();
        return;
      }
      for (let i = 0; i < rows.length; i++) {
        try {
          await api("/staff", "POST", rows[i]);
        } catch (error) {
          setRows((prev) => prev.slice(i));
          throw error;
        }
      }
      onSaved();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  if (isEdit) {
    const field = (key, label, type = "text", required = false) => (
      <Field
        label={label}
        type={type}
        step={type === "number" ? "0.01" : undefined}
        required={required}
        value={form[key] ?? ""}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })}
      />
    );
    return (
      <Modal title="Edit Staff" onClose={onClose}>
        <form onSubmit={submit}>
          <div className="staff-compact-grid">
            {field("name", "Staff name", "text", true)}
            {field("mobile", "Mobile (optional)", "tel")}
            <Field
              label="Joining date"
              type="date"
              required
              max={today()}
              value={String(form.joining_date || "").slice(0, 10)}
              onChange={(e) =>
                setForm({ ...form, joining_date: e.target.value })
              }
            />
            <Select
              label="Salary type"
              value={form.salary_type}
              onChange={(e) =>
                setForm({ ...form, salary_type: e.target.value })
              }
            >
              {["Piece Rate", "Daily Wage", "Fixed Monthly"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Select>
            <Select
              label="Primary work type (opt.)"
              value={form.primary_work_type_id || ""}
              onChange={(e) =>
                setForm({ ...form, primary_work_type_id: e.target.value })
              }
            >
              <option value="">Choose when needed</option>
              {types
                .filter((t) => t.active || t.id === form.primary_work_type_id)
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.code} · {t.name}
                  </option>
                ))}
            </Select>
            {field("address", "Address")}
            {field("bank_name", "Bank name")}
            <Field
              label="IFSC code"
              type="text"
              value={form.ifsc_code ?? ""}
              onChange={(e) =>
                setForm({ ...form, ifsc_code: e.target.value.toUpperCase() })
              }
            />
            {field("account_number", "Account number")}
            <label>
              Photo (≤ 200 KB)
              <input
                className="avatar-file"
                type="file"
                accept="image/png,image/jpeg"
                onChange={async (e) => {
                  try {
                    setForm({
                      ...form,
                      photo: await loadPhoto(e.target.files[0]),
                    });
                  } catch (error) {
                    setMessage(error.message);
                  }
                }}
              />
            </label>
            {form.salary_type === "Daily Wage" &&
              field("daily_rate", "Daily rate", "number", true)}
            {form.salary_type === "Fixed Monthly" &&
              field("monthly_salary", "Monthly salary", "number", true)}
            {form.photo && (
              <div>
                <img
                  className="staff-avatar"
                  src={form.photo}
                  alt="Staff photo"
                />
                <button
                  type="button"
                  onClick={() => setForm({ ...form, photo: "" })}
                >
                  Remove Photo
                </button>
              </div>
            )}
          </div>
          <Notice message={message} />
          <div className="actions staff-form-actions">
            <button type="button" onClick={onClose}>
              Cancel
            </button>
            <Submit busy={busy}>Save Staff</Submit>
          </div>
        </form>
      </Modal>
    );
  }

  return (
    <Modal title="Add Staff" onClose={onClose}>
      <form onSubmit={submit}>
        <div
          className="staff-form-top"
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 8,
            marginBottom: 12,
            flexWrap: "wrap",
          }}
        >
          <span style={{ fontSize: 13, color: "#64748b" }}>
            Add one or more staff members, or use Voice Entry for multiple staff
            at once.
          </span>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" onClick={() => setShowVoice(true)}>
              <Mic size={15} /> Voice Entry
            </button>
            <button
              type="button"
              onClick={() => setRows((prev) => [...prev, emptyRow()])}
            >
              <Plus size={15} /> Add Row
            </button>
          </div>
        </div>

        <div style={{ display: "grid", gap: 14 }}>
          {rows.map((row, index) => (
            <div
              key={row.key}
              className="staff-form-box"
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 8,
                }}
              >
                <strong style={{ fontSize: 13 }}>Staff #{index + 1}</strong>
                {rows.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Remove row ${index + 1}`}
                    onClick={() =>
                      setRows((prev) =>
                        prev.filter((item) => item.key !== row.key),
                      )
                    }
                  >
                    <Trash2 size={14} /> Remove
                  </button>
                )}
              </div>
              <div className="staff-compact-grid">
                <Field
                  label="Staff name"
                  type="text"
                  required
                  value={row.name}
                  onChange={(e) =>
                    updateRow(row.key, { name: e.target.value })
                  }
                />
                <Field
                  label="Mobile (optional)"
                  type="tel"
                  value={row.mobile}
                  onChange={(e) =>
                    updateRow(row.key, { mobile: e.target.value })
                  }
                />
                <Field
                  label="Joining date"
                  type="date"
                  required
                  max={today()}
                  value={row.joining_date}
                  onChange={(e) =>
                    updateRow(row.key, { joining_date: e.target.value })
                  }
                />
                <Select
                  label="Salary type"
                  value={row.salary_type}
                  onChange={(e) =>
                    updateRow(row.key, { salary_type: e.target.value })
                  }
                >
                  {["Piece Rate", "Daily Wage", "Fixed Monthly"].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </Select>
                <Select
                  label="Primary work type (opt.)"
                  value={row.primary_work_type_id || ""}
                  onChange={(e) =>
                    updateRow(row.key, {
                      primary_work_type_id: e.target.value,
                    })
                  }
                >
                  <option value="">Choose when needed</option>
                  {types
                    .filter((t) => t.active)
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.code} · {t.name}
                      </option>
                    ))}
                </Select>
                <Field
                  label="Address"
                  type="text"
                  value={row.address}
                  onChange={(e) =>
                    updateRow(row.key, { address: e.target.value })
                  }
                />
                <Field
                  label="Bank name"
                  type="text"
                  value={row.bank_name}
                  onChange={(e) =>
                    updateRow(row.key, { bank_name: e.target.value })
                  }
                />
                <Field
                  label="IFSC code"
                  type="text"
                  value={row.ifsc_code}
                  onChange={(e) =>
                    updateRow(row.key, { ifsc_code: e.target.value.toUpperCase() })
                  }
                />
                <Field
                  label="Account number"
                  type="text"
                  value={row.account_number}
                  onChange={(e) =>
                    updateRow(row.key, { account_number: e.target.value })
                  }
                />
                <label>
                  Photo (≤ 200 KB)
                  <input
                    className="avatar-file"
                    type="file"
                    accept="image/png,image/jpeg"
                    onChange={async (e) => {
                      try {
                        updateRow(row.key, {
                          photo: await loadPhoto(e.target.files[0]),
                        });
                      } catch (error) {
                        setMessage(error.message);
                      }
                    }}
                  />
                </label>
                {row.salary_type === "Daily Wage" && (
                  <Field
                    label="Daily rate"
                    type="number"
                    step="0.01"
                    required
                    value={row.daily_rate}
                    onChange={(e) =>
                      updateRow(row.key, { daily_rate: e.target.value })
                    }
                  />
                )}
                {row.salary_type === "Fixed Monthly" && (
                  <Field
                    label="Monthly salary"
                    type="number"
                    step="0.01"
                    required
                    value={row.monthly_salary}
                    onChange={(e) =>
                      updateRow(row.key, { monthly_salary: e.target.value })
                    }
                  />
                )}
                {row.photo && (
                  <div>
                    <img
                      className="staff-avatar"
                      src={row.photo}
                      alt="Staff photo"
                    />
                    <button
                      type="button"
                      onClick={() => updateRow(row.key, { photo: "" })}
                    >
                      Remove Photo
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        <Notice message={message} />
        <div className="actions staff-form-actions">
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <Submit busy={busy}>
            {rows.length === 1 ? "Save Staff" : `Save ${rows.length} Staff`}
          </Submit>
        </div>
      </form>

      {showVoice && (
        <VoiceStaffModal
          workTypes={types}
          onClose={() => setShowVoice(false)}
          onApply={(parsed) => {
            const mapped = parsed.items.map((item) =>
              emptyRow({
                name: item.name,
                mobile: item.mobile,
                alternate_mobile: item.alternate_mobile,
                joining_date: item.joining_date || today(),
                salary_type: item.salary_type,
                daily_rate: item.daily_rate,
                monthly_salary: item.monthly_salary,
                primary_work_type_id: item.primary_work_type_id,
                address: item.address,
              }),
            );
            if (!mapped.length) return;
            setRows((prev) =>
              prev.length === 1 && !prev[0].name.trim() && !prev[0].mobile.trim()
                ? mapped
                : [...prev, ...mapped],
            );
            setMessage("");
          }}
        />
      )}
    </Modal>
  );
}
function StaffConfirmation({ value, busy, message, onClose, onConfirm }) {
  const [form, setForm] = useState({
    requestId: request(),
    date: today(),
    reason: "",
  });
  const statusChange = value.action === "status";
  return (
    <Modal
      title={
        statusChange
          ? "Change Employment Status"
          : value.action === "reset"
            ? "Reset Staff Login"
            : value.action === "login"
              ? "Enable Staff Login"
              : "Change Login Access"
      }
      compact
      onClose={onClose}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onConfirm(
            statusChange
              ? { ...form, status: value.status }
              : value.action === "loginStatus"
                ? { active: !value.row.login_enabled }
                : {},
          );
        }}
      >
        <p>
          {value.row.name}
          {statusChange ? " · " + value.status : ""}
        </p>
        {statusChange && (
          <div className="form-grid">
            <Field
              label={
                value.row.status === "Left" ? "Rejoining date" : "Status date"
              }
              type="date"
              max={today()}
              required
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
            />
            <Field
              label="Reason"
              required
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
            />
          </div>
        )}
        <Notice message={message} />
        <div className="actions staff-form-actions">
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <Submit busy={busy}>Confirm</Submit>
        </div>
      </form>
    </Modal>
  );
}
function StaffDetails({ staff, onClose }) {
  const [info, setInfo] = useState(null),
    [tab, setTab] = useState("Overview"),
    [entries, setEntries] = useState([]),
    [message, setMessage] = useState(""),
    [page, setPage] = useState(1),
    [total, setTotal] = useState(0);
  useEffect(() => {
    api("/staff/" + staff.id)
      .then(setInfo)
      .catch((e) => setMessage(e.message));
  }, [staff.id]);
  useEffect(() => {
    if (tab === "Work")
      api("/work-entries?" + new URLSearchParams({ staff: staff.id, page }))
        .then((r) => {
          setEntries(r.data);
          setTotal(r.total);
        })
        .catch((e) => setMessage(e.message));
    if (tab === "Attendance")
      api(
        "/attendance?" +
          new URLSearchParams({
            staff: staff.id,
            from: today().slice(0, 8) + "01",
            to: today(),
          }),
      )
        .then((r) => setEntries(r.data))
        .catch((e) => setMessage(e.message));
  }, [tab, staff.id, page]);
  return (
    <Modal
      title={staff.name + " · " + staffCode(staff.number)}
      onClose={onClose}
    >
      <div className="subtabs">
        {["Overview", "Employment", "Work", "Attendance"].map((t) => (
          <button
            key={t}
            className={tab === t ? "active" : ""}
            onClick={() => {
              setTab(t);
              setEntries([]);
              setPage(1);
            }}
          >
            {t}
          </button>
        ))}
      </div>
      <Notice message={message} />
      {info && tab === "Overview" && (
        <div style={{ display: "grid", gap: 12 }}>
          <div className="form-grid">
            {info.data.photo && (
              <img
                className="staff-avatar"
                src={info.data.photo}
                alt="Staff photo"
              />
            )}
            <p>
              Mobile · {info.data.mobile || "—"}
              <br />
              Address · {info.data.address || "—"}
              <br />
              Joining date · {date(info.data.joining_date)}
            </p>
            <p>
              Salary type · {info.data.salary_type}
              <br />
              Daily rate · {money(info.data.daily_rate)}
              <br />
              Monthly salary · {money(info.data.monthly_salary)}
              {(info.data.bank_name || info.data.ifsc_code || info.data.account_number) && (
                <>
                  <br />
                  Bank · {info.data.bank_name || "—"} ({info.data.ifsc_code || "—"}) · A/C {info.data.account_number || "—"}
                </>
              )}
            </p>
          </div>
          {info.data.login_id !== undefined && (
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 10,
                padding: "10px 14px",
                borderRadius: 10,
                background: "#f8fafc",
                border: "1px solid #cbd5e1",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <span style={{ fontSize: 12.5, fontWeight: 600, color: "#334155" }}>
                  Staff Login: <strong>{info.data.login_enabled ? "Enabled" : info.data.login_id ? "Disabled" : "Not created"}</strong>
                </span>
                {info.data.login_code && (
                  <span style={{ fontSize: 12.5, color: "#334155" }}>
                    Login Code:{" "}
                    <strong
                      style={{
                        fontFamily: "monospace",
                        fontSize: 14,
                        letterSpacing: 1.5,
                        background: "#dbeafe",
                        color: "#1e3a8a",
                        padding: "3px 8px",
                        borderRadius: 6,
                      }}
                    >
                      {info.data.login_code}
                    </strong>
                  </span>
                )}
              </div>
              {info.data.status === "Active" && info.data.mobile && (
                <div style={{ display: "flex", gap: 8 }}>
                  {info.data.login_code && (
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(info.data.login_code);
                        setMessage("Login code copied.");
                      }}
                    >
                      Copy Code
                    </button>
                  )}
                  <button
                    type="button"
                    className="primary"
                    onClick={async () => {
                      try {
                        const res = await api(`/staff/${staff.id}/regenerate-code`, "POST", {});
                        setInfo((cur) =>
                          cur
                            ? {
                                ...cur,
                                data: {
                                  ...cur.data,
                                  login_enabled: true,
                                  login_code: res.loginCode,
                                },
                              }
                            : cur,
                        );
                        setMessage(res.message);
                      } catch (e) {
                        setMessage(e.message);
                      }
                    }}
                  >
                    Regenerate Code
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
      {info && tab === "Employment" && (
        <Table
          title="Employment Periods"
          columns={[
            {
              key: "starts_on",
              label: "Joined",
              render: (r) => date(r.starts_on),
            },
            { key: "ends_on", label: "Left", render: (r) => date(r.ends_on) },
            { key: "reason", label: "Reason" },
          ]}
          rows={info.periods}
        />
      )}
      {tab === "Work" && (
        <Table
          title="Work History"
          rows={entries}
          page={page}
          onPage={setPage}
          total={total}
          columns={[
            {
              key: "work_date",
              label: "Date",
              render: (r) => date(r.work_date),
            },
            { key: "work_name_snapshot", label: "Work" },
            { key: "quantity", label: "Quantity" },
            { key: "amount", label: "Amount", render: (r) => money(r.amount) },
            { key: "status", label: "Approval" },
          ]}
        />
      )}
      {tab === "Attendance" && (
        <Table
          title="Attendance This Month"
          rows={entries}
          columns={[
            {
              key: "attendance_date",
              label: "Date",
              render: (r) => date(r.attendance_date),
            },
            { key: "status", label: "Attendance" },
            { key: "approval", label: "Approval" },
          ]}
        />
      )}
    </Modal>
  );
}

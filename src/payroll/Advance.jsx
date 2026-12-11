import React, { useState, useEffect } from "react";
import { FilterX, Plus } from "lucide-react";
import { api, money, date, downloadHistory } from "../api";
import {
  Field,
  Select,
  Notice,
  Stats,
  Table,
  ActionMenu,
  Modal,
  SuccessDialog,
  Submit,
} from "../ui";
import { request, today, monthStart, StaffOptions } from "../operations/common";
export function Advance({ user, staff, writable }) {
  const owner = user.role === "GarmentOwner",
    [rows, setRows] = useState([]),
    [list, setList] = useState({ summary: {}, total: 0 }),
    [paging, setPaging] = useState({
      page: 1,
      sort: "number",
      direction: "desc",
    }),
    [filters, setFilters] = useState({
      staff: "",
      from: monthStart(),
      to: today(),
    }),
    [message, setMessage] = useState(""),
    [form, setForm] = useState(null),
    [success, setSuccess] = useState(null),
    [view, setView] = useState(null),
    [revision, reload] = useState(0);
  useEffect(() => {
    let current = true;
    api("/payroll/advances?" + new URLSearchParams({ ...filters, ...paging }))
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
  }, [filters, revision, paging]);
  async function inspect(row) {
    try {
      setView({ row, ...(await api("/payroll/events/" + row.id)) });
    } catch (e) {
      setMessage(e.message);
    }
  }
  function changeFilters(value) {
    setPaging({ ...paging, page: 1 });
    setFilters(value);
  }
  const columns = [
    {
      key: "number",
      label: "Advance",
      render: (r) => "ADV-" + String(r.number).padStart(6, "0"),
    },
    { key: "advance_date", label: "Date", render: (r) => date(r.advance_date) },
    { key: "staff_name", label: "Staff" },
    { key: "amount", label: "Advance", render: (r) => money(r.amount) },
    { key: "recovered", label: "Recovered", render: (r) => money(r.recovered) },
    { key: "balance", label: "Available", render: (r) => money(r.balance) },
    { key: "status", label: "Status" },
  ];
  return (
    <>
      <h2 className="advance-page-title">Advance Payment</h2>
      <div
        className={
          "filters advance-filters " + (owner ? "advance-owner-filters" : "")
        }
      >
        {owner && (
          <Select
            label="Staff"
            value={filters.staff}
            onChange={(e) =>
              changeFilters({ ...filters, staff: e.target.value })
            }
          >
            <StaffOptions staff={staff} includeAll />
          </Select>
        )}
        <Field
          label="From date"
          type="date"
          value={filters.from}
          onChange={(e) => changeFilters({ ...filters, from: e.target.value })}
        />
        <Field
          label="To date"
          type="date"
          value={filters.to}
          max={today()}
          onChange={(e) => changeFilters({ ...filters, to: e.target.value })}
        />
        <button
          onClick={() =>
            changeFilters({ staff: "", from: monthStart(), to: today() })
          }
        >
          <FilterX size={15} />
          Clear
        </button>
        {owner && (
          <button
            className="primary"
            disabled={!writable}
            aria-label="Add Advance"
            onClick={() => setForm({})}
          >
            <Plus size={16} />
            Advance
          </button>
        )}
      </div>
      {success && (
        <SuccessDialog
          title="Advance Saved"
          message={success.message}
          onClose={() => setSuccess(null)}
        >
          <p>
            {success.staff} · {date(success.date)}
            {success.amount ? " · " + money(success.amount) : ""}
          </p>
        </SuccessDialog>
      )}
      <Notice message={message} />
      <Stats
        className="staff-summary-row"
        items={[
          ["Issued", money(list.summary.issued)],
          ["Recovered", money(list.summary.recovered)],
          ["Balance to recover", money(list.summary.balance)],
        ]}
      />
      <Table
        title="Advance History"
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
        titleActions={
          <button className="download-button"
            onClick={async () => {
              try {
                const result = await api(
                  "/payroll/advances?" + new URLSearchParams(filters),
                );
                downloadHistory(
                  "advances.csv",
                  result.data,
                  columns.map((c) => ({ key: c.key, label: c.label })),
                );
              } catch (e) {
                setMessage(e.message);
              }
            }}
          >
            Download
          </button>
        }
        rows={rows}
        columns={columns}
        actions={(r) => (
          <ActionMenu
            label={"Advance actions " + r.staff_name}
            items={[
              { label: "View History", action: () => inspect(r) },
              ...(owner && writable && r.status === "Active"
                ? [
                    { label: "Edit", action: () => setForm(r) },
                    {
                      label: "Void Advance",
                      action: () => setForm({ ...r, void: true }),
                    },
                  ]
                : []),
            ]}
          />
        )}
      />
      {form && (
        <AdvanceForm
          initial={form}
          staff={staff}
          onClose={() => setForm(null)}
          onSaved={(r) => {
            setMessage("");
            setSuccess({
              message: r.message,
              amount: r.submitted.amount,
              staff: staff.find((s) => s.id === r.submitted.staff_id)?.name,
              date: r.submitted.date,
            });
            setForm(null);
            reload((x) => x + 1);
          }}
        />
      )}
      {view && (
        <Modal title="Advance History" onClose={() => setView(null)}>
          <p>
            {view.row.staff_name} · {money(view.row.amount)} · Remaining{" "}
            {money(view.row.balance)}
          </p>
          <Table
            title="Changes"
            rows={view.data}
            columns={[
              {
                key: "created_at",
                label: "Date",
                render: (r) => date(r.created_at),
              },
              { key: "actor", label: "By" },
              { key: "action", label: "Action" },
              { key: "reason", label: "Reason" },
            ]}
          />
        </Modal>
      )}
    </>
  );
}
function AdvanceForm({ initial, staff, onClose, onSaved }) {
  const [v, setV] = useState({
      requestId: request(),
      staff_id: "",
      date: today(),
      amount: "",
      mode: "Cash",
      reference: "",
      remarks: "",
      reason: "",
      ...initial,
      ...(initial.id ? { date: initial.advance_date } : {}),
    }),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const patch = (k, value) => setV({ ...v, [k]: value });
  async function save(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const result = await api(
        "/payroll/advances" + (v.id ? "/" + v.id : ""),
        v.id ? "PUT" : "POST",
        v,
      );
      onSaved({ ...result, submitted: v });
    } catch (e) {
      setMessage(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      compact={v.void}
      title={v.void ? "Void Advance" : v.id ? "Edit Advance" : "Add Advance"}
      onClose={onClose}
    >
      <form onSubmit={save}>
        {v.void ? (
          <p>
            Void {money(v.amount)}? The record stays in history. An advance used
            in salary cannot be voided.
          </p>
        ) : (
          <div className="form-grid">
            <Select
              label="Staff"
              required
              disabled={Boolean(v.id)}
              value={v.staff_id}
              onChange={(e) => patch("staff_id", e.target.value)}
            >
              <StaffOptions
                staff={staff.filter(
                  (s) => s.status === "Active" || s.id === v.staff_id,
                )}
              />
            </Select>
            <Field
              label="Advance date"
              required
              type="date"
              max={today()}
              value={v.date}
              onChange={(e) => patch("date", e.target.value)}
            />
            <Field
              label="Advance amount"
              required
              type="number"
              min="0.01"
              step="0.01"
              value={v.amount}
              onChange={(e) => patch("amount", e.target.value)}
            />
            <Select
              label="Payment mode"
              value={v.mode}
              onChange={(e) => patch("mode", e.target.value)}
            >
              {["Cash", "UPI", "Bank", "Cheque", "Other"].map((m) => (
                <option key={m}>{m}</option>
              ))}
            </Select>
            <Field
              label="Reference"
              value={v.reference}
              onChange={(e) => patch("reference", e.target.value)}
            />
            <Field
              label="Remarks"
              value={v.remarks}
              onChange={(e) => patch("remarks", e.target.value)}
            />
          </div>
        )}
        {v.id && (
          <Field
            label="Reason"
            required
            value={v.reason}
            onChange={(e) => patch("reason", e.target.value)}
          />
        )}
        <Notice message={message} />
        <div className="actions">
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <Submit busy={busy}>
            {v.void ? "Confirm Void" : "Save Advance"}
          </Submit>
        </div>
      </form>
    </Modal>
  );
}

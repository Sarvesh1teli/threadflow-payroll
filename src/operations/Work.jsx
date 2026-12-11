import React, { useState, useEffect } from "react";
import { FilterX, AlertTriangle } from "lucide-react";
import { api, money, date } from "../api";
import {
  Field,
  Select,
  Modal,
  Notice,
  Stats,
  Table,
  Submit,
  ActionMenu,
  SuccessDialog,
} from "../ui";
import { today, monthStart, request, StaffOptions, Badge } from "./common";
import { WorkForm } from "./WorkForm";
export function Work({ user, permissions, staff }) {
  const [tab, setTab] = useState("Staff Entry"),
    [revision, setRevision] = useState(0),
    [message, setMessage] = useState(""),
    [warnings, setWarnings] = useState([]),
    [receipt, setReceipt] = useState(null);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tab]);
  const owner = user.role === "GarmentOwner",
    canWrite = permissions.transactionAccess && (owner || permissions.canWork);
  function saved(result) {
    setRevision((x) => x + 1);
    if (Array.isArray(result.data)) {
      setMessage("");
      setWarnings([]);
      setReceipt(result);
    } else {
      setMessage(result.message);
      setWarnings(result.warnings || []);
    }
  }
  return (
    <>
      {(owner || canWrite) && (
        <div className="subtabs work-subtabs">
          {[
            ...(canWrite ? ["Staff Entry"] : []),
            ...(owner && permissions.transactionAccess ? ["Bulk Entry"] : []),
            "History & Approvals",
          ].map((t) => (
            <button
              key={t}
              className={tab === t ? "active" : ""}
              onClick={() => setTab(t)}
            >
              {t}
            </button>
          ))}
        </div>
      )}
      {!owner && !permissions.canWork && (
        <Notice message="Work entry is not enabled for your account. Ask your garment owner to enable Work Entry in Settings → Staff Permissions. Your saved work is shown below." />
      )}
      {receipt && (
        <Modal
          title={owner ? "Work Saved" : "Work Submitted"}
          onClose={() => setReceipt(null)}
        >
          <div className="work-success">
            <span aria-hidden="true">✓</span>
            <div>
              <strong>
                {owner
                  ? "Work recorded successfully"
                  : "Your work has been submitted"}
              </strong>
              <p role="status">{receipt.message}</p>
            </div>
          </div>
          <Stats
            items={[
              ["Entries", receipt.data.length],
              [
                "Total amount",
                money(
                  receipt.data.reduce((sum, r) => sum + Number(r.amount), 0),
                ),
              ],
              [
                "Approval",
                receipt.data.every((r) => r.status === "Approved")
                  ? "Approved"
                  : "Awaiting approval",
              ],
            ]}
          />
          <Table
            title="Submitted Details"
            rows={receipt.data}
            columns={[
              {
                key: "staff_id",
                label: "Staff",
                render: (r) =>
                  staff.find((s) => s.id === r.staff_id)?.name || user.name,
              },
              {
                key: "work_date",
                label: "Date",
                render: (r) => date(r.work_date),
              },
              { key: "work_name_snapshot", label: "Work" },
    { key: "batch_no", label: "Batch", render: (r) => r.batch_no || "—" },
              {
                key: "quantity",
                label: "Quantity",
                render: (r) => r.quantity + " " + r.unit_snapshot,
              },
              {
                key: "rate_snapshot",
                label: "Rate",
                render: (r) => money(r.rate_snapshot),
              },
              {
                key: "amount",
                label: "Amount",
                render: (r) => money(r.amount),
              },
              { key: "status", label: "Status" },
            ]}
          />
          {(receipt.warnings || []).map((w) => (
            <p className="row-warnings" key={w}>
              {w}
            </p>
          ))}
          <div className="actions">
            <button
              onClick={() => {
                setReceipt(null);
                setTab("History & Approvals");
              }}
            >
              View Work History
            </button>
            <button className="primary" onClick={() => setReceipt(null)}>
              Done
            </button>
          </div>
        </Modal>
      )}
      <Notice message={message} />
      {warnings.length > 0 && (
        <div className="row-warnings">
          {warnings.map((w) => (
            <p key={w}>{w}</p>
          ))}
        </div>
      )}
      {canWrite && ["Staff Entry", "Bulk Entry"].includes(tab) ? (
        <article className="card">
          <h2>
            {tab === "Bulk Entry" ? "Bulk Work Entry" : "Daily Work Entry"}
          </h2>
          <WorkForm
            key={tab}
            user={user}
            staff={staff}
            bulk={tab === "Bulk Entry"}
            onSaved={saved}
          />
        </article>
      ) : (
        <WorkHistory
          user={user}
          permissions={permissions}
          staff={staff}
          revision={revision}
          onSaved={saved}
        />
      )}
    </>
  );
}
function WorkHistory({ user, permissions, staff, revision, onSaved }) {
  const [filters, setFilters] = useState({
      from: monthStart(),
      to: today(),
      staff: "",
      work: "",
      status: "",
      batch: "",
      limit: 10,
      page: 1,
      sort: "work_date",
      direction: "desc",
    }),
    [data, setData] = useState({ data: [], summary: {}, total: 0 }),
    [types, setTypes] = useState([]),
    [batches, setBatches] = useState([]),
    [message, setMessage] = useState(""),
    [selected, setSelected] = useState([]),
    [review, setReview] = useState(null),
    [edit, setEdit] = useState(null),
    [deleteTarget, setDeleteTarget] = useState(null),
    [deleteBusy, setDeleteBusy] = useState(false),
    [deleteDone, setDeleteDone] = useState(null),
    [paidBlock, setPaidBlock] = useState(null),
    [history, setHistory] = useState(null);
  const owner = user.role === "GarmentOwner";
  const change = (values) => {
    setFilters({ ...filters, ...values, page: values.page || 1 });
    setSelected([]);
    setData({ data: [], summary: {}, total: 0 });
  };
  useEffect(() => {
    api("/work-types")
      .then((r) => setTypes(r.data))
      .catch((e) => setMessage(e.message));
    api("/work-entries/summary")
      .then((r) => setBatches(r.batches || []))
      .catch(() => {});
  }, [revision]);
  useEffect(() => {
    let active = true;
    api("/work-entries?" + new URLSearchParams(filters))
      .then((r) => {
        if (active) setData(r);
      })
      .catch((e) => {
        if (active) setMessage(e.message);
      });
    return () => {
      active = false;
    };
  }, [filters, revision]);
  async function view(row) {
    try {
      setHistory({
        entry: row,
        ...(await api("/work-entries/" + row.id + "/history")),
      });
    } catch (e) {
      setMessage(e.message);
    }
  }
  const selection = (row) => (
    <input
      className="checkbox-cell"
      aria-label={"Select " + row.staff_name + " " + row.work_name_snapshot}
      type="checkbox"
      disabled={
        !permissions.transactionAccess || row.salary_status === "Processed"
      }
      checked={selected.some((e) => e.id === row.id)}
      onChange={(e) =>
        setSelected(
          e.target.checked
            ? [...selected, { id: row.id, version: row.version }]
            : selected.filter((s) => s.id !== row.id),
        )
      }
    />
  );
  const columns = [
    ...(owner
      ? [
          {
            key: "selection",
            label: "Select",
            sortable: false,
            render: selection,
          },
        ]
      : []),
    { key: "work_date", label: "Date", render: (r) => date(r.work_date) },
    ...(owner ? [{ key: "staff_name", label: "Staff" }] : []),
    { key: "work_name_snapshot", label: "Work" },
    { key: "batch_no", label: "Batch", render: (r) => r.batch_no || "—" },
    {
      key: "quantity",
      label: "Quantity",
      render: (r) => r.quantity + " " + r.unit_snapshot,
    },
    {
      key: "rate_snapshot",
      label: "Rate",
      render: (r) => money(r.rate_snapshot),
    },
    { key: "amount", label: "Amount", render: (r) => money(r.amount) },
    {
      key: "status",
      label: "Approval",
      render: (r) => <Badge value={r.status} />,
    },
    { key: "salary_status", label: "Salary" },
  ];
  return (
    <>
      <div className="filters">
        <Field
          label="From date"
          type="date"
          value={filters.from}
          onChange={(e) => change({ from: e.target.value })}
        />
        <Field
          label="To date"
          type="date"
          value={filters.to}
          max={today()}
          onChange={(e) => change({ to: e.target.value })}
        />
        {owner && (
          <Select
            label="Staff"
            value={filters.staff}
            onChange={(e) => change({ staff: e.target.value })}
          >
            <StaffOptions staff={staff} includeAll />
          </Select>
        )}
        <Select
          label="Work"
          value={filters.work}
          onChange={(e) => change({ work: e.target.value })}
        >
          <option value="">All work types</option>
          {types.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </Select>
        <Select
          label="Approval"
          value={filters.status}
          onChange={(e) => change({ status: e.target.value })}
        >
          <option value="">All approvals</option>
          {["Pending", "Approved", "Rejected", "Correction Required"].map(
            (s) => (
              <option key={s}>{s}</option>
            ),
          )}
        </Select>
        <Select
          label="Batch"
          value={filters.batch}
          onChange={(e) => change({ batch: e.target.value })}
        >
          <option value="">All batches</option>
          {batches.map((b) => (
            <option key={b} value={b}>{b}</option>
          ))}
          <option value="__none__">No Batch / General</option>
        </Select>
        <button
          onClick={() =>
            change({
              from: monthStart(),
              to: today(),
              staff: "",
              work: "",
              status: "",
              batch: "",
            })
          }
        >
          <FilterX size={15} />
          Clear Filters
        </button>
      </div>
      <Notice message={message} />
      <Stats
        items={[
          ["Entries", data.total],
          ["Pending approval", data.summary.pending || 0],
          ["Approved", data.summary.approved || 0],
          ["Approved · unprocessed", money(data.summary.unprocessed)],
        ]}
      />
      {owner && permissions.transactionAccess && (
        <div className="actions">
          <button
            onClick={() =>
              setSelected(
                data.data
                  .filter((r) => r.salary_status !== "Processed")
                  .map((r) => ({ id: r.id, version: r.version })),
              )
            }
          >
            Select Page
          </button>
          <button
            disabled={!selected.length}
            onClick={() => setReview({ entries: selected, status: "Approved" })}
          >
            Approve Selected ({selected.length})
          </button>
          <button
            disabled={!selected.length}
            onClick={() =>
              setReview({ entries: selected, status: "Correction Required" })
            }
          >
            Request Corrections
          </button>
          <button disabled={!selected.length} onClick={() => setSelected([])}>
            Clear Selection
          </button>
        </div>
      )}
      <Table
        title="Work Entry History"
        columns={columns}
        rows={data.data}
        total={data.total}
        page={filters.page}
        pageSize={filters.limit}
        onPage={(page) => change({ page })}
        onPageSize={(limit) => change({ limit, page: 1 })}
        onSort={(sort, direction) =>
          change({ sort, direction: direction === 1 ? "asc" : "desc" })
        }
        actions={(row) => (
          <ActionMenu
            label={
              "Actions for " + row.work_name_snapshot + " " + row.staff_name
            }
            items={[
              { label: "View History", action: () => view(row) },
              ...(permissions.transactionAccess &&
              (owner ||
                (permissions.canWork &&
                  ["Pending", "Correction Required"].includes(row.status))) &&
              row.salary_status !== "Processed"
                ? [{ label: "Edit / Correct", action: () => setEdit(row) }]
                : []),
              ...(owner &&
              permissions.transactionAccess &&
              row.salary_status !== "Processed"
                ? ["Approved", "Rejected", "Correction Required"].map(
                    (status) => ({
                      label:
                        status === "Approved"
                          ? "Approve"
                          : status === "Rejected"
                            ? "Reject"
                            : "Request Correction",
                      action: () =>
                        setReview({
                          entries: [{ id: row.id, version: row.version }],
                          status,
                        }),
                    }),
                  )
                : []),
              ...(owner && permissions.transactionAccess
                ? [
                    {
                      label: "Delete",
                      action: () => {
                        if (row.salary_status === "Processed") {
                          setPaidBlock(row);
                        } else {
                          setDeleteTarget(row);
                        }
                      },
                    },
                  ]
                : []),
            ]}
          />
        )}
      />
      {edit && (
        <Modal title="Correct Work Entry" onClose={() => setEdit(null)}>
          <WorkForm
            initial={edit}
            staff={staff}
            user={user}
            onCancel={() => setEdit(null)}
            onSaved={(result) => {
              setEdit(null);
              setSelected([]);
              onSaved(result);
            }}
          />
        </Modal>
      )}
      {review && (
        <ReviewForm
          value={review}
          onClose={() => setReview(null)}
          onSaved={(result) => {
            setReview(null);
            setSelected([]);
            onSaved(result);
          }}
        />
      )}
      {history && (
        <Modal title="Work Entry Details" onClose={() => setHistory(null)}>
          <p>
            {history.entry.staff_name} · {history.entry.work_name_snapshot} ·{" "}
            {date(history.entry.work_date)}
            <br />
            {history.entry.quantity} {history.entry.unit_snapshot} ×{" "}
            {money(history.entry.rate_snapshot)} = {money(history.entry.amount)}
            <br />
            Created by {history.entry.created_by_name} · Approved by{" "}
            {history.entry.approved_by_name || "Awaiting approval"}
            <br />
            Remarks · {history.entry.remarks || "—"}
          </p>
          <Table
            title="Approval & Correction History"
            rows={history.data}
            columns={[
              {
                key: "created_at",
                label: "Date",
                render: (r) => date(r.created_at),
              },
              { key: "actor", label: "By" },
              { key: "action", label: "Action" },
              { key: "reason", label: "Reason" },
              {
                key: "updated",
                label: "Recorded values",
                render: (r) => (
                  <span>
                    {r.updated?.quantity} {r.updated?.unit_snapshot} ·{" "}
                    {money(r.updated?.amount)} · {r.updated?.status}
                  </span>
                ),
              },
            ]}
          />
        </Modal>
      )}
      {paidBlock && (
        <Modal compact onClose={() => setPaidBlock(null)}>
          <div style={{ textAlign: "center", padding: "6px 8px 4px" }}>
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: "50%",
                background: "#fee2e2",
                color: "#dc2626",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 10,
              }}
            >
              <AlertTriangle size={24} />
            </div>
            <h3 style={{ margin: "0 0 8px", color: "#9a3412", fontSize: 17 }}>
              Cannot Delete Paid Entry
            </h3>
            <p style={{ margin: "0 0 16px", color: "#475569", fontSize: 13.5, lineHeight: 1.5 }}>
              This work entry is already included in recorded salary slip{" "}
              <strong>
                {paidBlock.settlement_number
                  ? `SAL-${String(paidBlock.settlement_number).padStart(6, "0")}`
                  : "for this period"}
              </strong>
              {paidBlock.settlement_from && paidBlock.settlement_to
                ? ` (${date(paidBlock.settlement_from)} to ${date(paidBlock.settlement_to)})`
                : ""}
              . Reverse that salary slip first if you need to delete it.
            </p>
            <button
              type="button"
              onClick={() => setPaidBlock(null)}
              style={{
                background: "#047857",
                color: "#fff",
                border: "none",
                borderRadius: 8,
                padding: "9px 26px",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              OK
            </button>
          </div>
        </Modal>
      )}
      {deleteTarget && (
        <Modal
          title="Delete Work Entry?"
          compact
          onClose={() => !deleteBusy && setDeleteTarget(null)}
        >
          <p style={{ margin: "0 0 14px", fontSize: 13.5 }}>
            Delete work entry for <strong>{deleteTarget.staff_name}</strong> (
            {deleteTarget.work_name_snapshot} · {deleteTarget.quantity}{" "}
            {deleteTarget.unit_snapshot} · {money(deleteTarget.amount)} on{" "}
            {date(deleteTarget.work_date)})?
          </p>
          <div className="actions" style={{ justifyContent: "flex-end" }}>
            <button
              type="button"
              disabled={deleteBusy}
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="primary"
              disabled={deleteBusy}
              onClick={async () => {
                setDeleteBusy(true);
                try {
                  await api("/work-entries/" + deleteTarget.id, "DELETE", {
                    requestId: request(),
                  });
                  const removed = deleteTarget;
                  setDeleteTarget(null);
                  setSelected([]);
                  onSaved({ message: "" });
                  setDeleteDone(removed);
                } catch (err) {
                  setMessage(err.message);
                  setDeleteTarget(null);
                } finally {
                  setDeleteBusy(false);
                }
              }}
            >
              {deleteBusy ? "Deleting..." : "Delete Entry"}
            </button>
          </div>
        </Modal>
      )}
      {deleteDone && (
        <SuccessDialog
          title="Work Entry Deleted"
          message="The work entry has been deleted."
          onClose={() => setDeleteDone(null)}
        >
          <p>
            {deleteDone.staff_name} · {deleteDone.work_name_snapshot} ·{" "}
            {deleteDone.quantity} {deleteDone.unit_snapshot} (
            {date(deleteDone.work_date)})
          </p>
        </SuccessDialog>
      )}
    </>
  );
}
function ReviewForm({ value, onClose, onSaved }) {
  const [reason, setReason] = useState(""),
    [requestId] = useState(request),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <Modal
      title={value.status === "Approved" ? "Approve Work" : value.status}
      compact
      onClose={onClose}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            onSaved(
              await api("/work-entries/review", "POST", {
                ...value,
                reason,
                requestId,
              }),
            );
          } catch (error) {
            setMessage(error.message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <p>{value.entries.length} selected work entries.</p>
        <Field
          label="Reason"
          required={value.status !== "Approved"}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        <Notice message={message} />
        <div className="actions">
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <Submit busy={busy}>Confirm</Submit>
        </div>
      </form>
    </Modal>
  );
}

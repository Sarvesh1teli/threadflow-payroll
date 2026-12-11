import React, { useState, useEffect } from "react";
import { api, money, date } from "../api";
import { Field, Notice, Select, Stats, Table } from "../ui";
import { monthStart, today } from "./common";
import { Reports } from "../Reports";
import { Payroll } from "../payroll";
import { StaffPage } from "./Staff";
import { Master } from "./Master";
import { Work } from "./Work";
import { Attendance } from "./Attendance";
import { OperationsSettings } from "./Settings";
export function Operations({ page, user }) {
  const [permissions, setPermissions] = useState(null),
    [permissionPage, setPermissionPage] = useState(null),
    [staff, setStaff] = useState([]),
    [message, setMessage] = useState("");
  useEffect(() => {
    let active = true;
    api("/operations/permissions")
      .then((result) => {
        if (active) {
          setPermissions(result);
          setPermissionPage(page);
          if (user.role === "Staff") setStaff([result.staff]);
        }
      })
      .catch((e) => setMessage(e.message));
    return () => {
      active = false;
    };
  }, [page, user.id, user.role]);
  const needsStaff = ![
    "Staff",
    "Work Master",
    "Settings",
    "Attendance",
  ].includes(page);
  useEffect(() => {
    let active = true;
    if (needsStaff && user.role === "GarmentOwner")
      api("/staff?options=1")
        .then((result) => {
          if (active) setStaff(result.data);
        })
        .catch((e) => setMessage(e.message));
    return () => {
      active = false;
    };
  }, [needsStaff, user.id, user.role]);
  if (page === "Staff")
    return (
      <StaffPage
        canWrite={
          permissions?.transactionAccess === true && permissionPage === page
        }
      />
    );
  if (page === "Work Master")
    return (
      <Master
        canWrite={
          permissions?.transactionAccess === true && permissionPage === page
        }
      />
    );
  if (page === "Settings")
    return (
      <OperationsSettings
        canWrite={
          permissions?.transactionAccess === true && permissionPage === page
        }
      />
    );
  if (!permissions)
    return message ? (
      <Notice message={message} />
    ) : (
      <div className="page-loading" role="status" aria-label="Loading page">
        <span />
      </div>
    );
  return (
    <>
      {page === "Reports" && user.role === "GarmentOwner" && (
        <Reports staff={staff} />
      )}
      <Notice message={message} />
      {!permissions.transactionAccess && (
        <Notice message="Read-only access. Renew your subscription to add or change records." />
      )}
      {["Work Entry", "My Work"].includes(page) && permissionPage===page && (
        <Work
          key={page}
          user={user}
          permissions={{
            ...permissions,
            transactionAccess:
              permissions.transactionAccess && permissionPage === page,
          }}
          staff={staff}
        />
      )}
      {[
        "Advance Payment",
        "Salary",
        "Salary History",
        "My Salary",
        "My Advances",
      ].includes(page) && (
        <Payroll
          key={page}
          page={page}
          user={user}
          staff={staff}
          writable={
            user.role === "GarmentOwner" &&
            permissions.transactionAccess &&
            permissionPage === page
          }
        />
      )}
      {page === "Attendance" && (
        <Attendance user={user} permissions={permissions} />
      )}
    </>
  );
}
export function OperationsDashboard({ user, onNavigate }) {
  const [summary, setSummary] = useState(null),
    [message, setMessage] = useState(""),
    [prodFilters, setProdFilters] = useState({
      from: monthStart(),
      to: today(),
      batch: "",
    }),
    [prodSummary, setProdSummary] = useState({
      workTotals: [],
      batchTotals: [],
      batches: [],
    });
  useEffect(() => {
    api("/operations/dashboard")
      .then((r) => setSummary(r.data))
      .catch((e) => setMessage(e.message));
  }, []);
  useEffect(() => {
    let active = true;
    api("/work-entries/summary?" + new URLSearchParams(prodFilters))
      .then((r) => {
        if (active) setProdSummary(r);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [prodFilters]);
  if (!summary)
    return <Notice message={message || "Loading daily overview…"} />;
  const owner = user.role === "GarmentOwner";
  const destinations = {
    "Active staff": "Staff",
    "Present today": "Attendance",
    "Work pending": "Work Entry",
    "Today’s earnings": "Work Entry",
    "Unprocessed work": "Work Entry",
    "Attendance pending": "Attendance",
    "Salary pending": "Salary History",
    "Advance balance": "Advance Payment",
  };
  return (
    <>
      <h2 className="sr-only">Daily Overview</h2>
      <Stats
        onSelect={
          owner && onNavigate
            ? (label) => onNavigate(destinations[label])
            : undefined
        }
        items={[
          ...(owner ? [["Active staff", summary.workforce.active]] : []),
          ["Present today", summary.attendance.present],
          ["Work pending", summary.work.pending],
          ["Today’s earnings", money(summary.work.today_earnings)],
          ["Unprocessed work", money(summary.work.unprocessed)],
          ["Attendance pending", summary.attendance.pending],
          ["Salary pending", money(summary.payroll?.salary_due)],
          ["Advance balance", money(summary.payroll?.advance_balance)],
        ]}
      />
      <article className="card" style={{ padding: "10px 16px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <strong style={{ fontSize: 13.5, color: "#102138" }}>Today's Completed Work:</strong>
          <span style={{ fontSize: 13, fontWeight: 600, color: "#1e40af" }}>
            {summary.units.length
              ? summary.units.map((row) => `${row.quantity} ${row.unit}`).join(" · ")
              : "No approved work recorded for today"}
          </span>
        </div>
        <span className="muted" style={{ margin: 0, fontSize: 11.5 }}>
          Unprocessed work amounts are kept separate from finalized salary. Attendance does not deduct piece-rate work.
        </span>
      </article>
      <article className="card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 12, marginBottom: 12 }}>
          <div>
            <h2>Production Totals &amp; Batch Tracker</h2>
            <p className="muted">Total quantity completed across all staff by Work Type and by Batch.</p>
          </div>
          <div className="filters" style={{ margin: 0 }}>
            <Field
              label="From"
              type="date"
              value={prodFilters.from}
              onChange={(e) => setProdFilters((f) => ({ ...f, from: e.target.value }))}
            />
            <Field
              label="To"
              type="date"
              value={prodFilters.to}
              onChange={(e) => setProdFilters((f) => ({ ...f, to: e.target.value }))}
            />
            <Select
              label="Batch"
              value={prodFilters.batch}
              onChange={(e) => setProdFilters((f) => ({ ...f, batch: e.target.value }))}
            >
              <option value="">All Batches</option>
              {(prodSummary.batches || []).map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
              <option value="__none__">No Batch / General</option>
            </Select>
            <button
              type="button"
              onClick={() => setProdFilters({ from: monthStart(), to: today(), batch: "" })}
            >
              Clear
            </button>
          </div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: 14 }}>
          <Table
            title={
              "Work Type Totals · " +
              (!prodFilters.batch
                ? "All Batches"
                : prodFilters.batch === "__none__"
                  ? "No Batch / General"
                  : prodFilters.batch)
            }
            columns={[
              { key: "code", label: "Code" },
              { key: "name", label: "Work Type" },
              {
                key: "total_qty",
                label: "Total Qty",
                render: (r) => <strong>{r.total_qty} {r.unit}</strong>,
              },
              { key: "staff_count", label: "Staff" },
              { key: "entry_count", label: "Entries" },
              { key: "total_amount", label: "Amount", render: (r) => money(r.total_amount) },
            ]}
            rows={prodSummary.workTotals || []}
          />
          <Table
            title="Batch-Wise Summary"
            columns={[
              { key: "label", label: "Batch / Lot" },
              { key: "work_types_count", label: "Ops" },
              {
                key: "total_qty",
                label: "Total Qty",
                render: (r) => <strong>{r.total_qty}</strong>,
              },
              { key: "staff_count", label: "Staff" },
              {
                key: "last_date",
                label: "Last Date",
                render: (r) => (r.last_date ? date(r.last_date) : "—"),
              },
            ]}
            rows={prodSummary.batchTotals || []}
            actions={(r) => (
              <button
                type="button"
                className={prodFilters.batch === r.id ? "primary" : "outline"}
                onClick={() =>
                  setProdFilters((f) => ({
                    ...f,
                    batch: f.batch === r.id ? "" : r.id,
                  }))
                }
              >
                {prodFilters.batch === r.id ? "Showing" : "Filter"}
              </button>
            )}
          />
        </div>
      </article>
    </>
  );
}

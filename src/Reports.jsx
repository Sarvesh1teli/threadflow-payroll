import React, { useState, useEffect } from "react";
import { FilterX, RefreshCw, Download } from "lucide-react";
import { api, money, date, downloadReport } from "./api";
import { Field, Select, Notice, Stats, Table } from "./ui";
import { today, monthStart, StaffOptions } from "./operations/common";
const tabs = [
  ["work", "Staff Work"],
  ["attendance", "Attendance"],
  ["salary", "Salary Paid / Pending"],
  ["advances", "Advances"],
];
const statuses = {
  work: ["Pending", "Approved", "Rejected", "Correction Required"],
  attendance: [
    "Present",
    "Absent",
    "Half Day",
    "Leave",
    "Holiday",
    "Weekly Off",
    "Not Marked",
  ],
  salary: ["Pending", "Paid", "Partially Paid", "Unpaid", "Reversed"],
  advances: ["Available", "Partly Recovered", "Fully Recovered", "Voided"],
};
const renderValue = (value, type) =>
  type === "date"
    ? date(value)
    : type === "money"
      ? money(value)
      : type === "staff"
        ? "EMP-" + String(value).padStart(3, "0")
        : type === "salary"
          ? "SAL-" + String(value).padStart(6, "0")
          : type === "advance"
            ? "ADV-" + String(value).padStart(6, "0")
            : value;
export function Reports({ staff }) {
  const [kind, setKind] = useState("work"),
    [filters, setFilters] = useState({
      staff: "",
      from: monthStart(),
      to: today(),
      status: "",
      page: 1,
      sort: "report_date",
      direction: "desc",
    }),
    [report, setReport] = useState(null),
    [loading, setLoading] = useState(true),
    [exporting, setExporting] = useState(false),
    [message, setMessage] = useState(""),
    [revision, reload] = useState(0);
  const query = new URLSearchParams(filters).toString();
  useEffect(() => {
    let active = true;
    setLoading(true);
    setMessage("");
    setReport(null);
    api("/reports/" + kind + "?" + query)
      .then((result) => {
        if (active) setReport(result);
      })
      .catch((e) => {
        if (active) setMessage(e.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [kind, query, revision]);
  function change(values) {
    setFilters({ ...filters, ...values, page: values.page || 1 });
  }
  async function exportCsv() {
    setExporting(true);
    setMessage("");
    try {
      await downloadReport(
        "/reports/" + kind + "?" + query + "&export=csv",
        kind + "-report-" + filters.from + "-to-" + filters.to + ".csv",
      );
    } catch (e) {
      setMessage(e.message);
    } finally {
      setExporting(false);
    }
  }
  return (
    <>
      <div className="subtabs">
        {tabs.map(([key, label]) => (
          <button
            key={key}
            className={kind === key ? "active" : ""}
            onClick={() => {
              setKind(key);
              setFilters({
                ...filters,
                status: "",
                page: 1,
                sort: "report_date",
                direction: "desc",
              });
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="filters reports-filters">
        <Field
          label="From date"
          type="date"
          required
          max={today()}
          value={filters.from}
          onChange={(e) => change({ from: e.target.value || monthStart() })}
        />
        <Field
          label="To date"
          type="date"
          required
          max={today()}
          value={filters.to}
          onChange={(e) => change({ to: e.target.value || today() })}
        />
        <Select
          label="Staff"
          value={filters.staff}
          onChange={(e) => change({ staff: e.target.value })}
        >
          <StaffOptions staff={staff} includeAll />
        </Select>
        <Select
          label="Report status"
          value={filters.status}
          onChange={(e) => change({ status: e.target.value })}
        >
          <option value="">All statuses</option>
          {statuses[kind].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </Select>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <button
            onClick={() =>
              setFilters({
                staff: "",
                from: monthStart(),
                to: today(),
                status: "",
                page: 1,
                sort: "report_date",
                direction: "desc",
              })
            }
          >
            <FilterX size={15} />
            Clear Filters
          </button>
          <button disabled={loading} onClick={() => reload((x) => x + 1)}>
            <RefreshCw size={15} />
            Refresh
          </button>
          <button
            className="primary"
            disabled={loading || exporting || !report || !report.total}
            onClick={exportCsv}
          >
            <Download size={15} />
            {exporting ? "Exporting…" : "Export CSV"}
          </button>
        </div>
      </div>
      <Notice message={message} />
      {loading && <p role="status">Loading report…</p>}
      {report && (
        <>
          <p className="muted report-note">{report.note}</p>
          {kind === "salary" && report.summary && (
            <div
              style={{
                background: "#eff6ff",
                border: "1px solid #bfdbfe",
                color: "#1e3a8a",
                borderRadius: 10,
                padding: "10px 14px",
                fontSize: 13,
                fontWeight: 600,
                marginBottom: 14,
                display: "flex",
                flexWrap: "wrap",
                gap: 8,
                alignItems: "center",
              }}
            >
              <span
                style={{
                  background: "#dbeafe",
                  padding: "2px 8px",
                  borderRadius: 6,
                  fontSize: 11.5,
                  textTransform: "uppercase",
                  letterSpacing: "0.4px",
                }}
              >
                Summary Breakdown
              </span>
              <span>
                Gross Work Earnings{" "}
                <strong>{money(report.summary.gross)}</strong> − Advance
                Recovered <strong>{money(report.summary.recovery)}</strong> =
                Net Salary <strong>{money(report.summary.payable)}</strong>{" "}
                (Paid: <strong>{money(report.summary.paid)}</strong>)
              </span>
            </div>
          )}
          <Stats
            items={report.cards.map((c) => [
              c.label,
              c.type === "money"
                ? money(report.summary[c.key])
                : report.summary[c.key],
            ])}
          />
          {report.units.length > 0 && (
            <p className="report-unit-totals">
              Approved output:{" "}
              {report.units
                .map(
                  (r) =>
                    Number(r.quantity).toLocaleString("en-IN") + " " + r.unit,
                )
                .join(" · ")}
            </p>
          )}
          <Table
            title={report.title}
            columns={report.columns.map((c) => ({
              ...c,
              render: (r) => renderValue(r[c.key], c.type),
            }))}
            rows={report.data}
            total={report.total}
            page={filters.page}
            onPage={(page) => change({ page })}
            onSort={(sort, direction) =>
              change({ sort, direction: direction === 1 ? "asc" : "desc" })
            }
          />
          <p className="muted">
            Export includes all {report.total} matching rows with the selected
            filters and sort order. Generated{" "}
            {new Date(report.generated_at).toLocaleString("en-IN", {
              timeZone: "Asia/Kolkata",
            })}
            .
          </p>
        </>
      )}
    </>
  );
}

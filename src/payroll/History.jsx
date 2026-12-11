import React, { useState, useEffect } from "react";
import { FilterX, Download } from "lucide-react";
import { api, money, date, downloadHistory } from "../api";
import { Field, Select, Notice, Stats, Table, ActionMenu } from "../ui";
import { today, monthStart, StaffOptions } from "../operations/common";
import { SalaryDetail } from "./SalaryDetail";
export function History({ user, staff, writable, openId, onClose }) {
  const owner = user.role === "GarmentOwner",
    [filters, setFilters] = useState({
      staff: "",
      from: monthStart(),
      to: today(),
      status: "",
    }),
    [rows, setRows] = useState([]),
    [list, setList] = useState({ summary: {}, total: 0 }),
    [paging, setPaging] = useState({
      page: 1,
      sort: "number",
      direction: "desc",
    }),
    [message, setMessage] = useState(""),
    [view, setView] = useState(openId ? { id: openId, mode: "slip" } : null),
    [revision, reload] = useState(0);
  useEffect(() => {
    if (openId) setView({ id: openId, mode: "slip" });
  }, [openId]);
  useEffect(() => {
    let current = true;
    api(
      "/payroll/settlements?" + new URLSearchParams({ ...filters, ...paging }),
    )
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
  function changeFilters(value) {
    setPaging({ ...paging, page: 1 });
    setFilters(value);
  }
  const columns = [
    {
      key: "number",
      label: "Salary",
      render: (r) => "SAL-" + String(r.number).padStart(6, "0"),
    },
    { key: "staff_name", label: "Staff" },
    { key: "period_from", label: "From", render: (r) => date(r.period_from) },
    { key: "period_to", label: "To", render: (r) => date(r.period_to) },
    { key: "payable", label: "Net salary", render: (r) => money(r.payable) },
    { key: "paid", label: "Paid", render: (r) => money(r.paid) },
    { key: "balance", label: "Pending", render: (r) => money(r.balance) },
    { key: "payment_status", label: "Status" },
  ];
  const active = rows.filter((r) => r.status === "Finalized");
  return (
    <>
      <div className="filters">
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
          max={today()}
          value={filters.to}
          onChange={(e) => changeFilters({ ...filters, to: e.target.value })}
        />
        <Select
          label="Status"
          value={filters.status}
          onChange={(e) =>
            changeFilters({ ...filters, status: e.target.value })
          }
        >
          {["", "Pending", "Paid", "Partially Paid", "Unpaid", "Reversed"].map(
            (s) => (
              <option key={s} value={s}>
                {s || "All statuses"}
              </option>
            ),
          )}
        </Select>
        <button
          onClick={() =>
            changeFilters({
              staff: "",
              from: monthStart(),
              to: today(),
              status: "",
            })
          }
        >
          <FilterX size={15} />
          Clear Filters
        </button>
        <button className="download-button"
          onClick={async () => {
            try {
              const result = await api(
                "/payroll/settlements?" + new URLSearchParams(filters),
              );
              downloadHistory(
                "salary-history.csv",
                result.data,
                columns.map((c) => ({ key: c.key, label: c.label })),
              );
            } catch (e) {
              setMessage(e.message);
            }
          }}
        >
          <Download size={15} />
          Download Salary History
        </button>
      </div>
      <Notice message={message} />
      <Stats
        items={[
          ["Finalized", list.summary.finalized],
          ["Net salaries", money(list.summary.payable)],
          ["Paid", money(list.summary.paid)],
          ["Pending", money(list.summary.balance)],
        ]}
      />
      <Table
        title="Salary History"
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
        rows={rows}
        columns={columns}
        actions={(r) => (
          <ActionMenu
            label={"Salary actions " + r.staff_name}
            items={[
              {
                label: "Print Salary Slip",
                action: () => setView({ id: r.id, mode: "slip" }),
              },
              {
                label: "Work Breakdown",
                action: () => setView({ id: r.id, mode: "breakdown" }),
              },
              ...(owner && writable && r.status === "Finalized"
                ? [
                    {
                      label: "Reverse Salary",
                      action: () => setView({ id: r.id, mode: "reverse" }),
                    },
                  ]
                : []),
            ]}
          />
        )}
      />
      {view && (
        <SalaryDetail
          id={view.id}
          mode={view.mode}
          writable={owner && writable}
          onChanged={() => reload((x) => x + 1)}
          onClose={() => {
            setView(null);
            onClose?.();
          }}
        />
      )}
    </>
  );
}

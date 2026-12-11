import React from "react";
import { money, date } from "../api";
import { BusinessPrintHeader } from "./BusinessPrintHeader";
import { trSlip } from "./slipLabels";
export function summarizeWork(work) {
  const days = new Map(),
    operations = new Map(),
    units = new Map();
  for (const w of work) {
    const amount = Number(w.amount),
      quantity = Number(w.quantity),
      unit = w.unit_snapshot;
    units.set(unit, (units.get(unit) || 0) + quantity);
    let day = days.get(w.work_date);
    if (!day) {
      day = {
        date: w.work_date,
        amount: 0,
        units: new Map(),
        items: new Map(),
      };
      days.set(w.work_date, day);
    }
    day.amount += amount;
    day.units.set(unit, (day.units.get(unit) || 0) + quantity);
    const dayKey = w.work_type_id + "|" + w.work_name_snapshot + "|" + unit;
    const item = day.items.get(dayKey) || {
      name: w.work_name_snapshot,
      unit,
      quantity: 0,
    };
    item.quantity += quantity;
    day.items.set(dayKey, item);
    const key = w.work_type_id + "|" + w.work_name_snapshot + "|" + unit;
    const op = operations.get(key) || {
      name: w.work_name_snapshot,
      unit,
      quantity: 0,
      amount: 0,
    };
    op.quantity += quantity;
    op.amount += amount;
    operations.set(key, op);
  }
  return {
    days: [...days.values()].sort((a, b) => a.date.localeCompare(b.date)),
    operations: [...operations.values()],
    units: [...units].map(([u, q]) => q + " " + u).join(" · "),
  };
}
export function WorkBreakdown({ work }) {
  const summary = summarizeWork(work);
  return (
    <div className="work-breakdown">
      <div className="breakdown-summary">
        <span>
          <b>{summary.days.length}</b> work day
          {summary.days.length === 1 ? "" : "s"}
        </span>
        <span>
          <b>{work.length}</b> entries
        </span>
        <span>
          <b>{summary.units || "0"}</b> completed operations
        </span>
      </div>
      <h3>Operation Summary</h3>
      <table>
        <thead>
          <tr>
            <th>Work operation</th>
            <th>Quantity / Unit</th>
            <th>Earned amount</th>
          </tr>
        </thead>
        <tbody>
          {summary.operations.map((r, i) => (
            <tr key={i}>
              <td>{r.name}</td>
              <td>
                {r.quantity} {r.unit}
              </td>
              <td>{money(r.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h3>
        Daily Work Activity ({summary.days.length} Day
        {summary.days.length === 1 ? "" : "s"} Worked)
      </h3>
      <div className="daily-work-cards">
        {summary.days.map((day) => (
          <section key={day.date}>
            <div>
              <strong>{date(day.date)}</strong>
              <b>{money(day.amount)}</b>
            </div>
            <p>{[...day.units].map(([u, q]) => q + " " + u).join(" · ")}</p>
            <small>
              {[...day.items.values()]
                .map(
                  (item) =>
                    item.name +
                    ": " +
                    Number(item.quantity.toFixed(3)) +
                    " " +
                    item.unit,
                )
                .join(" · ")}
            </small>
          </section>
        ))}
      </div>
    </div>
  );
}

export function WorkBreakdownSlip({
  business,
  title = "WORK BREAKDOWN & SALARY SLIP",
  isPreview = false,
  lang = "en",
  slipNo = "Preview",
  periodFrom,
  periodTo,
  staff,
  work = [],
  gross = 0,
  bonus = 0,
  deduction = 0,
  recovery = 0,
  roundOff = 0,
  payable = 0,
  closingAdvance = 0,
  reversedReason = "",
}) {
  const t = (key) => trSlip(lang, key);
  const summary = summarizeWork(work);
  const totalPcs = work.reduce((s, w) => s + Number(w.quantity || 0), 0);
  const opRows = summary.operations;
  const grossAmt = Number(gross || 0);
  const bonusAmt = Number(bonus || 0);
  const dedAmt = Number(deduction || 0);
  const recAmt = Number(recovery || 0);
  const rndAmt = Number(roundOff || 0);
  const netAmt = Number(payable || 0);
  const closingAdv = Number(closingAdvance || 0);

  return (
    <article
      className="payroll-print"
      style={{
        border: "1.5px solid #1e3a8a",
        borderRadius: 8,
        overflow: "hidden",
        background: "#fff",
        padding: 0,
      }}
    >
      <div style={{ padding: "10px 14px", borderBottom: "1px solid #cbd5e1" }}>
        <BusinessPrintHeader business={business} />
      </div>
      <div
        style={{
          background: "#dbeafe",
          color: "#1e3a8a",
          textAlign: "center",
          fontSize: 12.5,
          fontWeight: 800,
          letterSpacing: "0.7px",
          padding: "7px 12px",
          borderBottom: "1px solid #93c5fd",
          textTransform: "uppercase",
        }}
      >
        {isPreview ? t("workBreakdownPreviewBanner") : t("workBreakdownBanner")}
      </div>
      {reversedReason && (
        <div
          style={{
            background: "#fee2e2",
            color: "#b91c1c",
            padding: "6px 12px",
            fontSize: 12,
            fontWeight: 700,
            borderBottom: "1px solid #fca5a5",
          }}
        >
          REVERSED · {reversedReason}
        </div>
      )}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
          borderBottom: "1px solid #cbd5e1",
          fontSize: 12,
        }}
      >
        <div style={{ padding: "8px 10px", borderRight: "1px solid #cbd5e1" }}>
          <span style={{ display: "block", fontSize: 10.5, color: "#64748b" }}>
            {t("slipNo")}
          </span>
          <strong>{slipNo}</strong>
        </div>
        <div style={{ padding: "8px 10px", borderRight: "1px solid #cbd5e1" }}>
          <span style={{ display: "block", fontSize: 10.5, color: "#64748b" }}>
            {t("payPeriod")}
          </span>
          <strong>
            {date(periodFrom)} – {date(periodTo)}
          </strong>
        </div>
        <div style={{ padding: "8px 10px", borderRight: "1px solid #cbd5e1" }}>
          <span style={{ display: "block", fontSize: 10.5, color: "#64748b" }}>
            {t("workedDays")}
          </span>
          <strong>{summary.days.length}</strong>
        </div>
        <div style={{ padding: "8px 10px" }}>
          <span style={{ display: "block", fontSize: 10.5, color: "#64748b" }}>
            {t("totalPieces")}
          </span>
          <strong>{totalPcs} pcs</strong>
        </div>
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          borderBottom: "1px solid #cbd5e1",
          fontSize: 12,
        }}
      >
        <div style={{ borderRight: "1px solid #cbd5e1" }}>
          <div
            style={{
              background: "#1d4ed8",
              color: "#fff",
              fontSize: 10.5,
              fontWeight: 700,
              padding: "5px 10px",
              textTransform: "uppercase",
            }}
          >
            {t("employeeDetails")}
          </div>
          <div style={{ padding: "8px 10px", display: "grid", gap: 3 }}>
            <strong style={{ fontSize: 13 }}>{staff?.name}</strong>
            <span>
              {t("employeeId")}: EMP-{String(staff?.number || 0).padStart(3, "0")}
            </span>
            <span>{t("salaryType")}: {staff?.salary_type || "Piece Rate"}</span>
            <span>{t("mobile")}: {staff?.mobile || "—"}</span>
          </div>
        </div>
        <div>
          <div
            style={{
              background: "#1d4ed8",
              color: "#fff",
              fontSize: 10.5,
              fontWeight: 700,
              padding: "5px 10px",
              textTransform: "uppercase",
            }}
          >
            {t("paymentSummary")}
          </div>
          <div style={{ padding: "8px 10px", display: "grid", gap: 3 }}>
            <span>
              {t("grossWorkEarnings")}:{" "}
              <strong style={{ color: "#1e3a8a" }}>{money(grossAmt)}</strong>
            </span>
            {bonusAmt > 0 && (
              <span>
                {t("bonus")}: <strong>{money(bonusAmt)}</strong>
              </span>
            )}
            {dedAmt > 0 && (
              <span>
                {t("deduction")}: <strong>{money(dedAmt)}</strong>
              </span>
            )}
            <span>
              {t("advanceRecovered")}: <strong>{money(recAmt)}</strong>
            </span>
            <span>
              {t("roundOff")}: <strong>{money(rndAmt)}</strong>
            </span>
            <span>
              {t("netPayable")}:{" "}
              <strong style={{ color: "#15803d" }}>{money(netAmt)}</strong>
            </span>
            <span>
              {t("closingAdvanceBalance")}: <strong>{money(closingAdv)}</strong>
            </span>
          </div>
        </div>
      </div>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
        <thead>
          <tr>
            <th
              style={{
                background: "#1d4ed8",
                color: "#fff",
                padding: "6px 10px",
                textAlign: "left",
                fontSize: 10.5,
                width: 42,
              }}
            >
              SL
            </th>
            <th
              style={{
                background: "#1d4ed8",
                color: "#fff",
                padding: "6px 10px",
                textAlign: "left",
                fontSize: 10.5,
              }}
            >
              {t("workOperation")}
            </th>
            <th
              style={{
                background: "#1d4ed8",
                color: "#fff",
                padding: "6px 10px",
                textAlign: "right",
                fontSize: 10.5,
              }}
            >
              {t("qty")}
            </th>
            <th
              style={{
                background: "#1d4ed8",
                color: "#fff",
                padding: "6px 10px",
                textAlign: "right",
                fontSize: 10.5,
              }}
            >
              {t("amount")}
            </th>
          </tr>
        </thead>
        <tbody>
          {opRows.map((op, i) => (
            <tr key={op.name + i}>
              <td
                style={{
                  padding: "7px 10px",
                  borderBottom: "1px solid #e2e8f0",
                }}
              >
                {i + 1}
              </td>
              <td
                style={{
                  padding: "7px 10px",
                  borderBottom: "1px solid #e2e8f0",
                }}
              >
                <strong>{op.name}</strong>
              </td>
              <td
                style={{
                  padding: "7px 10px",
                  borderBottom: "1px solid #e2e8f0",
                  textAlign: "right",
                }}
              >
                {op.quantity} {op.unit}
              </td>
              <td
                style={{
                  padding: "7px 10px",
                  borderBottom: "1px solid #e2e8f0",
                  textAlign: "right",
                }}
              >
                {money(op.amount)}
              </td>
            </tr>
          ))}
          <tr style={{ background: "#ecfdf5", fontWeight: 700 }}>
            <td
              colSpan={2}
              style={{
                padding: "7px 10px",
                borderBottom: "1px solid #cbd5e1",
                textAlign: "right",
              }}
            >
              {t("totalWorkOps")}:
            </td>
            <td
              style={{
                padding: "7px 10px",
                borderBottom: "1px solid #cbd5e1",
                textAlign: "right",
              }}
            >
              {totalPcs} pcs
            </td>
            <td
              style={{
                padding: "7px 10px",
                borderBottom: "1px solid #cbd5e1",
                textAlign: "right",
                color: "#15803d",
              }}
            >
              {money(grossAmt)}
            </td>
          </tr>
        </tbody>
      </table>
      {summary.days.length > 0 && (
        <div
          style={{
            padding: "10px 12px",
            borderBottom: "1px solid #cbd5e1",
          }}
        >
          <strong
            style={{
              display: "block",
              fontSize: 11.5,
              color: "#0f172a",
              marginBottom: 8,
            }}
          >
            {t("dailyWorkActivity")} ({summary.days.length}):
          </strong>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(175px, 1fr))",
              gap: 8,
            }}
          >
            {summary.days.map((day) => (
              <div
                key={day.date}
                style={{
                  border: "1px solid #cbd5e1",
                  borderRadius: 6,
                  padding: "7px 9px",
                  background: "#f8fafc",
                  fontSize: 11,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 2,
                  }}
                >
                  <strong style={{ color: "#0f172a" }}>{date(day.date)}</strong>
                  <strong style={{ color: "#15803d" }}>
                    {money(day.amount)}
                  </strong>
                </div>
                <div style={{ color: "#334155", fontWeight: 600 }}>
                  {[...day.units].map(([u, q]) => `${q} ${u}`).join(" · ")}
                </div>
                <div style={{ color: "#64748b", marginTop: 2, fontSize: 10.5 }}>
                  {[...day.items.values()]
                    .map(
                      (item) =>
                        `${item.name}: ${Number(item.quantity.toFixed(3))} ${item.unit}`,
                    )
                    .join(" · ")}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          borderBottom: "1px solid #cbd5e1",
          fontSize: 12,
        }}
      >
        <div style={{ padding: "8px 10px", borderRight: "1px solid #cbd5e1" }}>
          <span style={{ display: "block", fontSize: 10.5, color: "#64748b" }}>
            {t("totalGrossWorkAmount")}
          </span>
          <strong style={{ fontSize: 14 }}>{money(grossAmt)}</strong>
        </div>
        <div style={{ padding: "8px 10px" }}>
          <span style={{ display: "block", fontSize: 10.5, color: "#64748b" }}>
            {t("netSalaryPayable")}
          </span>
          <strong style={{ fontSize: 14, color: "#15803d" }}>
            {money(netAmt)}
          </strong>
        </div>
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          fontSize: 11.5,
          minHeight: 54,
        }}
      >
        <div style={{ padding: "8px 10px", borderRight: "1px solid #cbd5e1" }}>
          <strong>{t("authorisedSignatory")}</strong>
          <div style={{ color: "#64748b", marginTop: 2 }}>
            {business?.name || "Garment Payroll"}
          </div>
        </div>
        <div style={{ padding: "8px 10px", textAlign: "center" }}>
          <strong>{t("employeeSignature")}</strong>
        </div>
      </div>
      <footer
        className="payroll-footer"
        style={{
          padding: "6px 10px",
          background: "#f8fafc",
          borderTop: "1px solid #e2e8f0",
        }}
      >
        Powered by Teli ThreadFlow Payroll · www.telisoftware.com
      </footer>
    </article>
  );
}

import React, { useState, useEffect } from "react";
import { api, money, date } from "../api";
import { Field, Select, Modal, Notice, Table, Submit } from "../ui";
import { request, today } from "../operations/common";
import { BusinessPrintHeader } from "./BusinessPrintHeader";
import { WorkBreakdownSlip, summarizeWork } from "./WorkBreakdown";
import { SLIP_LANGUAGES, trSlip, getSavedSlipLang, saveSlipLang } from "./slipLabels";
const code = (prefix, n) => prefix + "-" + String(n).padStart(6, "0");
export function SalaryDetail({ id, mode = "slip", writable, onChanged, onClose }) {
  const [info, setInfo] = useState(null),
    [message, setMessage] = useState(""),
    [slipLang, setSlipLang] = useState(getSavedSlipLang),
    [revision, reload] = useState(0);
  useEffect(() => {
    let current = true;
    api("/payroll/settlements/" + id)
      .then((r) => {
        if (current) setInfo(r);
      })
      .catch((e) => setMessage(e.message));
    return () => {
      current = false;
    };
  }, [id, revision]);
  function saved(r) {
    setMessage(r.message);
    reload((x) => x + 1);
    onChanged?.();
  }
  if (!info)
    return (
      <Modal title={mode === "reverse" ? "Reverse Salary" : "Salary Details"} onClose={onClose}>
        <Notice message={message || "Loading salary…"} />
      </Modal>
    );
  const s = info.data;
  if (mode === "reverse") {
    return (
      <Reversal
        value={{ salary: true }}
        salary={s}
        onClose={onClose}
        onSaved={() => {
          onChanged?.();
          onClose();
        }}
      />
    );
  }
  const work = info.work || [];
  const payments = info.payments || [];
  const summary = summarizeWork(work);
  const totalPcs = work.reduce((sum, w) => sum + Number(w.quantity || 0), 0);
  const snap = s.calculation_snapshot || {};
  const advBefore = Number(snap.advance_available ?? Number(s.recovery || 0) + Number(snap.advance_after || 0));
  const advAfter = Number(snap.advance_after || 0);
  const breakdown = mode === "breakdown";
  const t = (key) => trSlip(slipLang, key);
  return (
    <>
      <Modal
        title={
          (breakdown ? "Work Breakdown" : "Salary Slip") +
          " · " +
          code("SAL", s.number) +
          " · " +
          s.employee_snapshot.name
        }
        onClose={onClose}
      >
        <div className="actions no-print" style={{ justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
          <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12.5, fontWeight: 600, margin: 0 }}>
            Language
            <select
              value={slipLang}
              onChange={(e) => {
                setSlipLang(e.target.value);
                saveSlipLang(e.target.value);
              }}
            >
              {SLIP_LANGUAGES.map((l) => (
                <option key={l.value} value={l.value}>{l.label}</option>
              ))}
            </select>
          </label>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="primary" onClick={() => window.print()}>
              Print / Save PDF
            </button>
            <button type="button" onClick={onClose}>
              Close
            </button>
          </div>
        </div>
        <Notice message={message} />
        {breakdown ? (
          <WorkBreakdownSlip
            business={info.business}
            lang={slipLang}
            slipNo={code("SAL", s.number)}
            periodFrom={s.period_from}
            periodTo={s.period_to}
            staff={s.employee_snapshot}
            work={work}
            gross={s.gross}
            bonus={s.bonus}
            deduction={s.deduction}
            recovery={s.recovery}
            roundOff={s.round_off}
            payable={s.payable}
            closingAdvance={advAfter}
            reversedReason={s.status === "Reversed" ? s.reversal_reason : ""}
          />
        ) : (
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
              <BusinessPrintHeader business={info.business} />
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
              {t("salarySlipBanner")} — {date(s.period_from)} – {date(s.period_to)}
            </div>
            {s.status === "Reversed" && (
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
                REVERSED · {s.reversal_reason}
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
              <div
                style={{
                  padding: "10px 12px",
                  borderRight: "1px solid #cbd5e1",
                  display: "grid",
                  gap: 3,
                  alignContent: "start",
                }}
              >
                <span>
                  <strong>{t("staff")}:</strong> {s.employee_snapshot.name}
                </span>
                <span>
                  <strong>{t("employeeId")}:</strong> EMP-
                  {String(s.employee_snapshot.number).padStart(3, "0")}
                </span>
                <span>
                  <strong>{t("salaryStructure")}:</strong>{" "}
                  {s.employee_snapshot.salary_type || "Piece Rate"}
                </span>
                <span>
                  <strong>{t("slipNo")}:</strong> {code("SAL", s.number)}
                </span>
              </div>
              <div style={{ padding: "10px 12px", display: "grid", gap: 3, alignContent: "start" }}>
                {(() => {
                  const firstPay = payments[0];
                  const refParts = String(firstPay?.reference || "")
                    .split("·")
                    .map((x) => x.trim())
                    .filter(Boolean);
                  const modeOfPay = firstPay
                    ? firstPay.mode === "Bank"
                      ? refParts.find((x) => !/^A\/C\s+/i.test(x)) ||
                        s.employee_snapshot?.bank_name ||
                        "Bank"
                      : firstPay.mode
                    : "Cash";
                  const acNo =
                    firstPay?.mode === "Bank"
                      ? refParts
                          .find((x) => /^A\/C\s+/i.test(x))
                          ?.replace(/^A\/C\s+/i, "") ||
                        s.employee_snapshot?.account_number ||
                        ""
                      : "";
                  const slipStatus =
                    s.status === "Reversed"
                      ? "Reversed"
                      : Number(s.balance) <= 0
                        ? "Paid"
                        : Number(s.paid) > 0
                          ? `Partially Paid (${money(s.balance)} pending)`
                          : `Pending (${money(s.balance)})`;
                  return (
                    <>
                      <span>
                        <strong>{t("workSummary")}:</strong> {summary.days.length} Days ·{" "}
                        {totalPcs} pcs
                      </span>
                      <span>
                        <strong>{t("modeOfPay")}:</strong> {modeOfPay}
                      </span>
                      {acNo && (
                        <span>
                          <strong>{t("acNo")}:</strong> {acNo}
                        </span>
                      )}
                      <span>
                        <strong>{t("status")}:</strong> {slipStatus}
                      </span>
                    </>
                  );
                })()}
              </div>
            </div>
            <div
              style={{
                padding: "7px 12px",
                background: "#f8fafc",
                borderBottom: "1px solid #cbd5e1",
                display: "flex",
                flexWrap: "wrap",
                gap: "8px 18px",
                fontSize: 11.5,
              }}
            >
              <span>
                <strong>{t("pendingBeforeRecovery")}:</strong> {money(advBefore)}
              </span>
              <span>
                <strong>{t("advanceRecovered")}:</strong> {money(s.recovery)}
              </span>
              <span>
                <strong>{t("closingAdvance")}:</strong> {money(advAfter)}
              </span>
            </div>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
              <thead>
                <tr>
                  <th
                    style={{
                      background: "#1d4ed8",
                      color: "#fff",
                      padding: "7px 10px",
                      textAlign: "left",
                      fontSize: 10.5,
                    }}
                  >
                    {t("earningsAndDeductions")}
                  </th>
                  <th
                    style={{
                      background: "#1d4ed8",
                      color: "#fff",
                      padding: "7px 10px",
                      textAlign: "left",
                      fontSize: 10.5,
                    }}
                  >
                    {t("calculationDetail")}
                  </th>
                  <th
                    style={{
                      background: "#1d4ed8",
                      color: "#fff",
                      padding: "7px 10px",
                      textAlign: "right",
                      fontSize: 10.5,
                    }}
                  >
                    {t("amount")}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td style={{ padding: "7px 10px", borderBottom: "1px solid #e2e8f0" }}>
                    {s.employee_snapshot.salary_type || "Piece Rate"} (
                    {date(s.period_from)} to {date(s.period_to)})
                  </td>
                  <td style={{ padding: "7px 10px", borderBottom: "1px solid #e2e8f0" }}>
                    {summary.days.length} Days · {totalPcs} pcs
                  </td>
                  <td
                    style={{
                      padding: "7px 10px",
                      borderBottom: "1px solid #e2e8f0",
                      textAlign: "right",
                    }}
                  >
                    {money(s.gross)}
                  </td>
                </tr>
                {Number(s.bonus || 0) > 0 && (
                  <tr>
                    <td style={{ padding: "7px 10px", borderBottom: "1px solid #e2e8f0" }}>
                      Bonus
                    </td>
                    <td style={{ padding: "7px 10px", borderBottom: "1px solid #e2e8f0" }}>
                      Additional bonus
                    </td>
                    <td
                      style={{
                        padding: "7px 10px",
                        borderBottom: "1px solid #e2e8f0",
                        textAlign: "right",
                      }}
                    >
                      {money(s.bonus)}
                    </td>
                  </tr>
                )}
                {Number(s.deduction || 0) > 0 && (
                  <tr>
                    <td style={{ padding: "7px 10px", borderBottom: "1px solid #e2e8f0" }}>
                      Manual Deduction
                    </td>
                    <td style={{ padding: "7px 10px", borderBottom: "1px solid #e2e8f0" }}>
                      Manual adjustment
                    </td>
                    <td
                      style={{
                        padding: "7px 10px",
                        borderBottom: "1px solid #e2e8f0",
                        textAlign: "right",
                      }}
                    >
                      -{money(s.deduction)}
                    </td>
                  </tr>
                )}
                <tr>
                  <td style={{ padding: "7px 10px", borderBottom: "1px solid #e2e8f0" }}>
                    {t("advanceRecovered")}
                  </td>
                  <td style={{ padding: "7px 10px", borderBottom: "1px solid #e2e8f0" }}>
                    Deducted from pending advance
                  </td>
                  <td
                    style={{
                      padding: "7px 10px",
                      borderBottom: "1px solid #e2e8f0",
                      textAlign: "right",
                    }}
                  >
                    {money(s.recovery)}
                  </td>
                </tr>
                <tr>
                  <td style={{ padding: "7px 10px", borderBottom: "1px solid #e2e8f0" }}>
                    {t("roundOff")}
                  </td>
                  <td style={{ padding: "7px 10px", borderBottom: "1px solid #e2e8f0" }}>
                    {snap.adjustment_reason || "Manual round off"}
                  </td>
                  <td
                    style={{
                      padding: "7px 10px",
                      borderBottom: "1px solid #e2e8f0",
                      textAlign: "right",
                    }}
                  >
                    {money(s.round_off)}
                  </td>
                </tr>
                <tr style={{ background: "#ecfdf5", fontWeight: 700 }}>
                  <td
                    colSpan={2}
                    style={{ padding: "8px 10px", borderBottom: "1px solid #cbd5e1" }}
                  >
                    {t("netSalaryPaid")} —{" "}
                    {Number(s.balance) <= 0
                      ? "PAID"
                      : `PAID ${money(s.paid)} · PENDING ${money(s.balance)}`}
                  </td>
                  <td
                    style={{
                      padding: "8px 10px",
                      borderBottom: "1px solid #cbd5e1",
                      textAlign: "right",
                      color: "#15803d",
                    }}
                  >
                    {money(s.payable)}
                  </td>
                </tr>
              </tbody>
            </table>
            {payments.length > 0 && (
              <table
                style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}
              >
                <thead>
                  <tr>
                    <th
                      style={{
                        background: "#1d4ed8",
                        color: "#fff",
                        padding: "6px 10px",
                        textAlign: "left",
                        fontSize: 10.5,
                      }}
                    >
                      {t("date")}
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
                      {t("slipNo")}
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
                      {t("mode")}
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
                      {t("remarks")}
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
                      {t("netPaid")}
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
                      {t("balance")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td style={{ padding: "7px 10px", borderBottom: "1px solid #e2e8f0" }}>
                        {date(p.paid_date)}
                      </td>
                      <td style={{ padding: "7px 10px", borderBottom: "1px solid #e2e8f0" }}>
                        {code("SAL", s.number)}
                      </td>
                      <td style={{ padding: "7px 10px", borderBottom: "1px solid #e2e8f0" }}>
                        {p.reference ? `${p.mode} (${p.reference})` : p.mode}
                      </td>
                      <td style={{ padding: "7px 10px", borderBottom: "1px solid #e2e8f0" }}>
                        {p.remarks ||
                          `Salary ${s.period_from} to ${s.period_to} (${p.status})`}
                      </td>
                      <td
                        style={{
                          padding: "7px 10px",
                          borderBottom: "1px solid #e2e8f0",
                          textAlign: "right",
                          fontWeight: 700,
                        }}
                      >
                        {money(p.amount)}
                      </td>
                      <td
                        style={{
                          padding: "7px 10px",
                          borderBottom: "1px solid #e2e8f0",
                          textAlign: "right",
                        }}
                      >
                        {money(p.balance_after)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                fontSize: 11.5,
                minHeight: 54,
              }}
            >
              <div style={{ padding: "8px 12px", borderRight: "1px solid #cbd5e1" }}>
                <strong>{t("employeeSignature")}</strong>
              </div>
              <div style={{ padding: "8px 12px", textAlign: "right" }}>
                <strong>{t("authorisedSignatory")}</strong>
                <div style={{ color: "#64748b", marginTop: 2 }}>
                  {info.business?.name || "Garment Payroll"}
                </div>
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
        )}
      </Modal>
    </>
  );
}
function PaymentForm({ salary, onClose, onSaved }) {
  const [v, setV] = useState({
      date: today(),
      amount: "",
      mode: "Cash",
      reference: "",
      remarks: "",
      requestId: request(),
    }),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const patch = (k, value) => setV({ ...v, [k]: value });
  async function save(e) {
    e.preventDefault();
    setBusy(true);
    try {
      onSaved(
        await api("/payroll/settlements/" + salary.id + "/payments", "POST", v),
      );
    } catch (e) {
      setMessage(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title="Record Salary Payment" onClose={onClose}>
      <p>
        Net salary {money(salary.payable)} · Already paid {money(salary.paid)} ·
        Pending {money(salary.balance)}
      </p>
      <form onSubmit={save}>
        <div className="form-grid">
          <Field
            label="Pay now"
            required
            type="number"
            min="0.01"
            step="0.01"
            max={salary.balance}
            value={v.amount}
            onChange={(e) => patch("amount", e.target.value)}
          />
          <button type="button" onClick={() => patch("amount", salary.balance)}>
            Pay Full Balance
          </button>
          <Field
            label="Payment date"
            required
            type="date"
            min={salary.period_to}
            max={today()}
            value={v.date}
            onChange={(e) => patch("date", e.target.value)}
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
        <p>
          Remaining after payment:{" "}
          {money(Math.max(0, Number(salary.balance) - Number(v.amount || 0)))}
        </p>
        <Notice message={message} />
        <div className="actions">
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <Submit busy={busy}>Record Payment</Submit>
        </div>
      </form>
    </Modal>
  );
}
function Reversal({ value, salary, onClose, onSaved }) {
  const [reason, setReason] = useState(""),
    [id] = useState(request),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  async function save(e) {
    e.preventDefault();
    setBusy(true);
    try {
      onSaved(
        await api(
          value.salary
            ? "/payroll/settlements/" + salary.id + "/reverse"
            : "/payroll/payments/" + value.payment.id + "/reverse",
          "POST",
          { requestId: id, reason },
        ),
      );
    } catch (e) {
      setMessage(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title={value.salary ? "Reverse Salary?" : "Reverse Payment?"}
      compact
      onClose={onClose}
    >
      <form onSubmit={save}>
        <p>
          {value.salary
            ? "Recorded payments must be reversed first. Reversing releases work and restores advance allocations."
            : "This corrects the payment ledger and increases pending salary. It does not refund cash or transfer money."}
        </p>
        <Field
          label="Reversal reason"
          required
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        <Notice message={message} />
        <div className="actions">
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <Submit busy={busy}>Confirm Reversal</Submit>
        </div>
      </form>
    </Modal>
  );
}

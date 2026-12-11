import React, { useState, useEffect } from "react";
import { RefreshCw, Printer } from "lucide-react";
import { api, money, date } from "../api";
import { ActionMenu, Field, Select, Notice, Stats, Table, Submit, Modal } from "../ui";
import { request, today, monthStart, StaffOptions } from "../operations/common";
import { BusinessPrintHeader } from "./BusinessPrintHeader";
import { WorkBreakdown, WorkBreakdownSlip, summarizeWork } from "./WorkBreakdown";
import { SLIP_LANGUAGES, getSavedSlipLang, saveSlipLang } from "./slipLabels";
export function Salary({ staff, writable, onOpen, registerRevision = 0 }) {
  const [v, setV] = useState({
      staff_id: "",
      from: monthStart(),
      to: today(),
      bonus: "0",
      deduction: "0",
      recovery: "0",
      round_off: "0",
      adjustment_reason: "",
      remarks: "",
    }),
    [business, setBusiness] = useState(null),
    [adjustments, setAdjustments] = useState(false),
    [preview, setPreview] = useState(null),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [confirm, setConfirm] = useState(false),
    [requestId, setRequest] = useState(request),
    [breakdown, setBreakdown] = useState(false),
    [advance, setAdvance] = useState({ loading: false, amount: 0, error: "" }),
    [advanceRevision, refreshAdvance] = useState(0),
    [regRows, setRegRows] = useState([]),
    [regLoading, setRegLoading] = useState(false),
    [regSearch, setRegSearch] = useState(""),
    [regType, setRegType] = useState("All"),
    [regStatus, setRegStatus] = useState(""),
    [regPrint, setRegPrint] = useState(false),
    [regNonce, setRegNonce] = useState(0),
    [payModalOpen, setPayModalOpen] = useState(false),
    [staffDetail, setStaffDetail] = useState(null),
    [regPage, setRegPage] = useState(1),
    [regPageSize, setRegPageSize] = useState(10),
    [payNow, setPayNow] = useState(""),
    [payMode, setPayMode] = useState("Cash"),
    [payDate, setPayDate] = useState(today()),
    [openSlipAfter, setOpenSlipAfter] = useState(true),
    [slipLang, setSlipLang] = useState(getSavedSlipLang);
  useEffect(() => {
    let current = true;
    if (!v.from || !v.to || v.from > v.to) return;
    setRegLoading(true);
    api(
      "/payroll/register?" +
        new URLSearchParams({ from: v.from, to: v.to }),
    )
      .then((res) => {
        if (current) setRegRows(res.data || []);
      })
      .catch((e) => {
        if (current) setMessage(e.message);
      })
      .finally(() => {
        if (current) setRegLoading(false);
      });
    return () => {
      current = false;
    };
  }, [v.from, v.to, registerRevision, regNonce]);
  useEffect(() => {
    let current = true;
    if (!v.staff_id || !v.to) {
      setAdvance({ loading: false, amount: 0, error: "" });
      return;
    }
    setAdvance({ loading: true, amount: 0, error: "" });
    api(
      "/payroll/advances?" +
        new URLSearchParams({ staff: v.staff_id, to: v.to }),
    )
      .then((result) => {
        if (current)
          setAdvance({
            loading: false,
            amount: result.data
              .filter((r) => r.status === "Active")
              .reduce((sum, r) => sum + Number(r.balance), 0),
            error: "",
          });
      })
      .catch((error) => {
        if (current)
          setAdvance({ loading: false, amount: 0, error: error.message });
      });
    return () => {
      current = false;
    };
  }, [v.staff_id, v.to, advanceRevision]);
  useEffect(() => {
    api("/business")
      .then((r) => setBusiness(r.data))
      .catch((e) => setMessage(e.message));
  }, []);
  useEffect(() => {
    if (!payModalOpen || !v.staff_id) return;
    let current = true;
    api("/staff/" + v.staff_id)
      .then((r) => {
        if (current) setStaffDetail(r.data);
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [payModalOpen, v.staff_id]);
  function patch(k, value) {
    setV({ ...v, [k]: value });
    setPreview(null);
    setRequest(request());
  }
  async function calculate(e) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      setPreview(await api("/payroll/preview", "POST", v));
    } catch (e) {
      setMessage(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function finalize() {
    setBusy(true);
    try {
      const r = await api("/payroll/settlements", "POST", {
        ...v,
        requestId,
        previewToken: preview.previewToken,
      });
      setConfirm(false);
      setPreview(null);
      setPayModalOpen(false);
      setRequest(request());
      setMessage(r.message);
      refreshAdvance((x) => x + 1);
      setRegNonce((x) => x + 1);
      onOpen(r.id);
    } catch (e) {
      setMessage(e.message);
      setConfirm(false);
    } finally {
      setBusy(false);
    }
  }
  async function openForStaff(staffId, autoPreview = false, openBreakdown = false) {
    const nextV = {
      ...v,
      staff_id: staffId,
      bonus: "0",
      deduction: "0",
      recovery: "0",
      round_off: "0",
      adjustment_reason: "",
      remarks: "",
    };
    setV(nextV);
    setAdjustments(false);
    setPreview(null);
    setRequest(request());
    setPayMode("Cash");
    setPayDate(today());
    setPayNow("");
    setPayModalOpen(!openBreakdown);
    if (autoPreview) {
      setBusy(true);
      setMessage("");
      try {
        const res = await api("/payroll/preview", "POST", nextV);
        setPreview(res);
        setPayNow(String(res.payable ?? 0));
        if (openBreakdown) setBreakdown(true);
      } catch (e) {
        setMessage(e.message);
      } finally {
        setBusy(false);
      }
    }
  }

  async function saveAndPay(e) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const freshPreview = await api("/payroll/preview", "POST", v);
      setPreview(freshPreview);
      const settle = await api("/payroll/settlements", "POST", {
        ...v,
        requestId,
        previewToken: freshPreview.previewToken,
      });
      const amt = Number(payNow || 0);
      if (amt > 0) {
        const activeEmp =
          staffDetail?.id === v.staff_id
            ? staffDetail
            : staff.find((s) => s.id === v.staff_id);
        const bankRef =
          payMode === "Bank" && activeEmp
            ? [
                activeEmp.bank_name,
                activeEmp.account_number ? `A/C ${activeEmp.account_number}` : "",
              ]
                .filter(Boolean)
                .join(" · ")
            : "";
        await api(`/payroll/settlements/${settle.id}/payments`, "POST", {
          amount: amt,
          date: payDate,
          mode: payMode || "Cash",
          reference: bankRef,
          remarks: v.remarks || "",
          requestId: request(),
        });
      }
      setPayModalOpen(false);
      setPreview(null);
      setRequest(request());
      refreshAdvance((x) => x + 1);
      setRegNonce((x) => x + 1);
      if (openSlipAfter) onOpen(settle.id);
      else setMessage(amt > 0 ? "Salary finalized and payment recorded." : settle.message);
    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  }
  const [regStaffId, setRegStaffId] = useState("");
  const staffByType = staff.filter(
    (s) => s.status === "Active" && (regType === "All" || s.salary_type === regType),
  );
  const filteredReg = regRows.filter((row) => {
    const q = regSearch.trim().toLowerCase();
    const matchQ =
      !q ||
      row.name.toLowerCase().includes(q) ||
      `emp-${String(row.number).padStart(3, "0")}`.includes(q) ||
      String(row.number).includes(q);
    const matchType = regType === "All" || row.salary_type === regType;
    const matchStaff = !regStaffId || row.staff_id === regStaffId;
    const matchStatus = !regStatus || row.status === regStatus;
    return matchQ && matchType && matchStaff && matchStatus;
  });
  const totalSalary = filteredReg.reduce((s, r) => s + Number(r.salary || 0), 0);
  const totalPaid = filteredReg.reduce((s, r) => s + Number(r.paid || 0), 0);
  const totalAdvance = filteredReg.reduce((s, r) => s + Number(r.advance || 0), 0);
  const totalBalance = filteredReg.reduce((s, r) => s + Number(r.balance || 0), 0);
  const totalPieces = filteredReg.reduce((s, r) => s + Number(r.pieces || 0), 0);
  const pendingStaffCount = filteredReg.filter((r) => r.status === "Pending").length;

  return (
    <>
      <h2 className="advance-page-title">Salary</h2>
      <div className="filters salary-filter-grid">
        <Select
          label="Salary Type"
          value={regType}
          onChange={(e) => {
            const nextType = e.target.value;
            setRegType(nextType);
            if (regStaffId) {
              const cur = staff.find((s) => s.id === regStaffId);
              if (nextType !== "All" && cur?.salary_type !== nextType) {
                setRegStaffId("");
              }
            }
          }}
        >
          <option value="All">All Salary Types</option>
          <option value="Piece Rate">Piece Rate</option>
          <option value="Daily Wage">Daily Wage</option>
          <option value="Fixed Monthly">Fixed Monthly</option>
        </Select>
        <Select
          label="Staff"
          value={regStaffId}
          onChange={(e) => setRegStaffId(e.target.value)}
        >
          <option value="">All Staff ({staffByType.length})</option>
          {staffByType.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} (EMP-{String(s.number).padStart(3, "0")})
            </option>
          ))}
        </Select>
        <Field
          label="Search Staff"
          placeholder="Staff name / code..."
          value={regSearch}
          onChange={(e) => setRegSearch(e.target.value)}
        />
        <Field
          label="Period from"
          type="date"
          required
          value={v.from}
          onChange={(e) => patch("from", e.target.value)}
        />
        <Field
          label="Period to"
          type="date"
          required
          max={today()}
          value={v.to}
          onChange={(e) => patch("to", e.target.value)}
        />
        <Select
          label="Status"
          value={regStatus}
          onChange={(e) => setRegStatus(e.target.value)}
        >
          <option value="">All statuses</option>
          <option value="Pending">Pending</option>
          <option value="Paid">Paid</option>
          <option value="No Work">No Work</option>
        </Select>
        <button
          type="button"
          className="outline"
          style={{ alignSelf: "end" }}
          onClick={() => setRegNonce((x) => x + 1)}
        >
          <RefreshCw size={15} />
          {regLoading ? "Loading..." : "Refresh"}
        </button>
        <button
          type="button"
          className="primary"
          style={{ alignSelf: "end" }}
          onClick={() => setRegPrint(true)}
        >
          <Printer size={15} />
          Print Total &amp; Individual Payout
        </button>
      </div>

      <Stats
        items={[
          [
            `Total Salary (${filteredReg.length} staff)`,
            money(totalSalary),
            `${totalPieces} pcs · ${regType === "All" ? "all salary types" : regType}`,
          ],
          ["Paid", money(totalPaid), "recorded in period"],
          [
            "Balance to Pay",
            money(totalBalance),
            `After ${money(totalAdvance)} advance`,
          ],
          ["Staff Pending", String(pendingStaffCount), `of ${filteredReg.length} staff`],
        ]}
      />

      <article className="card" style={{ padding: 0, overflow: "hidden" }}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>STAFF</th>
                <th>SALARY</th>
                <th>PIECES / DAYS</th>
                <th>ADVANCE</th>
                <th>PAID</th>
                <th>BALANCE</th>
                <th>STATUS</th>
                <th>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {(() => {
                const totalPages = Math.max(1, Math.ceil(filteredReg.length / regPageSize));
                const safePage = Math.min(regPage, totalPages);
                const pagedReg = filteredReg.slice((safePage - 1) * regPageSize, safePage * regPageSize);
                return pagedReg.map((row) => (
                <tr key={row.staff_id}>
                  <td>
                    <strong>{row.name}</strong>
                    <div style={{ fontSize: 11.5, color: "#64748b" }}>
                      EMP-{String(row.number).padStart(3, "0")} · {row.salary_type}
                    </div>
                  </td>
                  <td>
                    <strong>{money(row.salary)}</strong>
                  </td>
                  <td>
                    {row.salary_type === "Piece Rate"
                      ? `${row.pieces} pcs`
                      : `${row.days} days`}
                  </td>
                  <td>{money(row.advance)}</td>
                  <td style={{ color: "#15803d", fontWeight: 700 }}>
                    {money(row.paid)}
                  </td>
                  <td
                    style={{
                      color: row.balance > 0 ? "#b91c1c" : "#15803d",
                      fontWeight: 700,
                    }}
                  >
                    {money(row.balance)}
                  </td>
                  <td>
                    <span
                      style={{
                        display: "inline-block",
                        padding: "3px 8px",
                        borderRadius: 999,
                        fontSize: 11.5,
                        fontWeight: 700,
                        background:
                          row.status === "Paid"
                            ? "#dcfce7"
                            : row.status === "Pending"
                              ? "#fef3c7"
                              : "#f1f5f9",
                        color:
                          row.status === "Paid"
                            ? "#166534"
                            : row.status === "Pending"
                              ? "#92400e"
                              : "#475569",
                      }}
                    >
                      {row.status}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                      {row.latest_settlement_id && !row.has_unprocessed ? (
                        <button
                          type="button"
                          onClick={() => onOpen(row.latest_settlement_id)}
                        >
                          View / Pay
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="primary"
                          disabled={busy || !writable || row.salary_type !== "Piece Rate"}
                          onClick={() => openForStaff(row.staff_id, true, false)}
                        >
                          Pay Salary
                        </button>
                      )}
                      <ActionMenu
                        items={[
                          {
                            label: "Calculate / Adjust",
                            disabled: row.salary_type !== "Piece Rate",
                            action: () => openForStaff(row.staff_id, false, false),
                          },
                          {
                            label: "Work Breakdown",
                            disabled: row.salary_type !== "Piece Rate",
                            action: () => openForStaff(row.staff_id, true, true),
                          },
                          ...(row.latest_settlement_id
                            ? [
                                {
                                  label: "View / Print Slip",
                                  action: () => onOpen(row.latest_settlement_id),
                                },
                              ]
                            : []),
                        ]}
                      />
                    </div>
                  </td>
                </tr>
              ));
              })()}
              {!filteredReg.length && (
                <tr>
                  <td colSpan={8} style={{ textAlign: "center", padding: 16, color: "#64748b" }}>
                    {regLoading ? "Loading salary register..." : "No staff found matching filters."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {(() => {
          const total = filteredReg.length;
          const totalPages = Math.max(1, Math.ceil(total / regPageSize));
          const safePage = Math.min(regPage, totalPages);
          return (
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 14px", borderTop: "1px solid #e2e8f0", fontSize: 12.5, flexWrap: "wrap", gap: 8 }}>
              <span>
                Showing {total ? (safePage - 1) * regPageSize + 1 : 0}–{Math.min(safePage * regPageSize, total)} of {total}
              </span>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <label style={{ display: "inline-flex", alignItems: "center", gap: 5, margin: 0 }}>
                  Rows
                  <select
                    value={regPageSize}
                    onChange={(e) => {
                      setRegPageSize(Number(e.target.value));
                      setRegPage(1);
                    }}
                  >
                    {[5, 10, 20, 50].map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </select>
                </label>
                <button type="button" disabled={safePage <= 1} onClick={() => setRegPage((p) => Math.max(1, p - 1))}>Prev</button>
                <span>{safePage} / {totalPages}</span>
                <button type="button" disabled={safePage >= totalPages} onClick={() => setRegPage((p) => Math.min(totalPages, p + 1))}>Next</button>
              </div>
            </div>
          );
        })()}
      </article>

      {payModalOpen && (() => {
        const activeEmp =
          staffDetail?.id === v.staff_id
            ? staffDetail
            : staff.find((s) => s.id === v.staff_id);
        const gross = Number(preview?.gross || 0);
        const advAvail = Number(preview?.advance_available ?? advance.amount ?? 0);
        const recNum = Number(v.recovery || 0);
        const rndNum = Number(v.round_off || 0);
        const bonusNum = Number(v.bonus || 0);
        const dedNum = Number(v.deduction || 0);
        const netPayable = Math.max(
          0,
          Math.round((gross + bonusNum - dedNum - recNum + rndNum) * 100) / 100,
        );
        const pcsCount = (preview?.work || []).reduce((s, w) => s + Number(w.quantity || 0), 0);
        return (
          <Modal
            title={`Pay Salary — ${activeEmp?.name || ""}${activeEmp ? ` (EMP-${String(activeEmp.number).padStart(3, "0")})` : ""}`}
            onClose={() => setPayModalOpen(false)}
          >
            <form onSubmit={saveAndPay} style={{ display: "grid", gap: 14 }}>
              <p style={{ margin: "-6px 0 0", fontSize: 12.5, color: "#475569" }}>
                {activeEmp?.salary_type || "Piece Rate"} · Period {date(v.from)} to {date(v.to)}
                {preview ? ` · ${pcsCount} pcs completed` : ""}
              </p>

              <div className="pay-salary-summary-strip">
                <div>
                  <span style={{ display: "block", fontSize: 11, color: "#64748b" }}>Gross Work Salary</span>
                  <strong style={{ fontSize: 15, color: "#1e3a8a" }}>{money(gross)}</strong>
                </div>
                <div>
                  <span style={{ display: "block", fontSize: 11, color: "#64748b" }}>Pending Advance</span>
                  <strong style={{ fontSize: 15, color: "#1e3a8a" }}>{money(advAvail)}</strong>
                </div>
                <div>
                  <span style={{ display: "block", fontSize: 11, color: "#64748b" }}>Advance Recovered</span>
                  <strong style={{ fontSize: 15, color: "#1e3a8a" }}>{money(recNum)}</strong>
                </div>
                <div>
                  <span style={{ display: "block", fontSize: 11, color: "#64748b" }}>Round Off</span>
                  <strong style={{ fontSize: 15, color: "#1e3a8a" }}>{money(rndNum)}</strong>
                </div>
                <div>
                  <span style={{ display: "block", fontSize: 11, color: "#64748b" }}>Net Payable</span>
                  <strong style={{ fontSize: 15, color: "#15803d" }}>{money(netPayable)}</strong>
                </div>
              </div>

              <div className="pay-salary-grid">
                <Field
                  label="Recover Advance (Rs.)"
                  type="number"
                  min="0"
                  max={advAvail}
                  step="0.01"
                  value={v.recovery}
                  onChange={(e) => {
                    const nextRec = e.target.value;
                    const nextNet = Math.max(0, Math.round((gross + bonusNum - dedNum - Number(nextRec || 0) + rndNum) * 100) / 100);
                    setV({ ...v, recovery: nextRec });
                    setPayNow(String(nextNet));
                  }}
                />
                <Field
                  label="Round Off (Rs.)"
                  type="number"
                  step="0.01"
                  value={v.round_off}
                  onChange={(e) => {
                    const nextRnd = e.target.value;
                    const nextNet = Math.max(0, Math.round((gross + bonusNum - dedNum - recNum + Number(nextRnd || 0)) * 100) / 100);
                    setV({ ...v, round_off: nextRnd, adjustment_reason: Number(nextRnd || 0) !== 0 && !v.adjustment_reason ? "Round off" : v.adjustment_reason });
                    setPayNow(String(nextNet));
                  }}
                />
                <Field
                  label="Paying Now (Rs.)"
                  type="number"
                  min="0"
                  max={netPayable}
                  step="0.01"
                  value={payNow}
                  onChange={(e) => setPayNow(e.target.value)}
                />
                <Select
                  label="Payment Mode"
                  value={payMode}
                  onChange={(e) => setPayMode(e.target.value)}
                >
                  <option value="Cash">Cash</option>
                  <option value="Bank">Bank</option>
                  <option value="PhonePe">PhonePe</option>
                  <option value="Google Pay">Google Pay</option>
                  <option value="Paytm">Paytm</option>
                  <option value="BHIM">BHIM</option>
                  <option value="Amazon Pay">Amazon Pay</option>
                  <option value="UPI">UPI</option>
                  <option value="Cheque">Cheque</option>
                  <option value="Other">Other</option>
                </Select>
                <Field
                  label="Payment Date"
                  type="date"
                  min={v.to}
                  max={today()}
                  required
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                />
                <Field
                  label="Remarks"
                  placeholder="Optional note"
                  value={v.remarks}
                  onChange={(e) => setV({ ...v, remarks: e.target.value })}
                />
              </div>

              {payMode === "Bank" && (
                <div
                  style={{
                    padding: "8px 12px",
                    borderRadius: 8,
                    border: "1.5px solid #93c5fd",
                    background: "#eff6ff",
                    fontSize: 12.5,
                    color: "#1e3a8a",
                    display: "flex",
                    flexWrap: "wrap",
                    gap: "6px 14px",
                  }}
                >
                  <strong>Bank Transfer:</strong>
                  {activeEmp?.bank_name || activeEmp?.account_number ? (
                    <>
                      <span>Bank: <strong>{activeEmp.bank_name || "—"}</strong></span>
                      <span>A/C No: <strong>{activeEmp.account_number || "—"}</strong></span>
                      {activeEmp.ifsc_code && (
                        <span>IFSC: <strong>{activeEmp.ifsc_code}</strong></span>
                      )}
                    </>
                  ) : (
                    <span>No bank details saved in Staff profile (edit Staff to add Bank Name &amp; A/C No).</span>
                  )}
                </div>
              )}

              <label className="check" style={{ margin: 0 }}>
                <input
                  type="checkbox"
                  checked={adjustments}
                  onChange={(e) => {
                    setAdjustments(e.target.checked);
                    if (!e.target.checked) {
                      const nextNet = Math.max(0, Math.round((gross - recNum + rndNum) * 100) / 100);
                      setV({ ...v, bonus: "0", deduction: "0" });
                      setPayNow(String(nextNet));
                    }
                  }}
                />
                Add bonus / deduction
              </label>

              {adjustments && (
                <div className="form-grid three">
                  <Field
                    label="Bonus (Rs.)"
                    type="number"
                    min="0"
                    step="0.01"
                    value={v.bonus}
                    onChange={(e) => {
                      const nextB = e.target.value;
                      const nextNet = Math.max(0, Math.round((gross + Number(nextB || 0) - dedNum - recNum + rndNum) * 100) / 100);
                      setV({ ...v, bonus: nextB });
                      setPayNow(String(nextNet));
                    }}
                  />
                  <Field
                    label="Deduction (Rs.)"
                    type="number"
                    min="0"
                    step="0.01"
                    value={v.deduction}
                    onChange={(e) => {
                      const nextD = e.target.value;
                      const nextNet = Math.max(0, Math.round((gross + bonusNum - Number(nextD || 0) - recNum + rndNum) * 100) / 100);
                      setV({ ...v, deduction: nextD });
                      setPayNow(String(nextNet));
                    }}
                  />
                  <Field
                    label="Adjustment Reason"
                    required={bonusNum > 0 || dedNum > 0 || rndNum !== 0}
                    value={v.adjustment_reason}
                    onChange={(e) => setV({ ...v, adjustment_reason: e.target.value })}
                  />
                </div>
              )}

              <label className="check" style={{ margin: 0 }}>
                <input
                  type="checkbox"
                  checked={openSlipAfter}
                  onChange={(e) => setOpenSlipAfter(e.target.checked)}
                />
                Open Salary Slip after saving
              </label>

              <Notice message={message} />

              <div className="actions" style={{ flexWrap: "wrap", justifyContent: "flex-end", gap: 8 }}>
                <button type="button" onClick={() => setPayModalOpen(false)}>
                  Cancel
                </button>
                {preview && (
                  <button type="button" onClick={() => setBreakdown(true)}>
                    Work Breakdown
                  </button>
                )}
                <Submit busy={busy || !writable || !preview}>
                  Save Payment &amp; Generate Slip
                </Submit>
              </div>
            </form>
          </Modal>
        );
      })()}
      {breakdown && preview && (() => {
        const grossAmt = Number(preview.gross || 0);
        const recAmt = Number(v.recovery || preview.recovery || 0);
        const rndAmt = Number(v.round_off || preview.round_off || 0);
        const bonusAmt = Number(v.bonus || preview.bonus || 0);
        const dedAmt = Number(v.deduction || preview.deduction || 0);
        const netAmt = Math.max(0, Math.round((grossAmt + bonusAmt - dedAmt - recAmt + rndAmt) * 100) / 100);
        const closingAdv = Math.max(0, Math.round((Number(preview.advance_available || 0) - recAmt) * 100) / 100);
        return (
          <Modal
            title="Work Breakdown & Salary Preview"
            onClose={() => setBreakdown(false)}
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
                <button type="button" onClick={() => setBreakdown(false)}>
                  Close
                </button>
              </div>
            </div>
            <WorkBreakdownSlip
              business={business}
              isPreview
              lang={slipLang}
              slipNo="Preview"
              periodFrom={preview.from}
              periodTo={preview.to}
              staff={preview.staff}
              work={preview.work}
              gross={grossAmt}
              bonus={bonusAmt}
              deduction={dedAmt}
              recovery={recAmt}
              roundOff={rndAmt}
              payable={netAmt}
              closingAdvance={closingAdv}
            />
          </Modal>
        );
      })()}
      {confirm && (
        <Modal
          title="Finalize Salary?"
          compact
          onClose={() => setConfirm(false)}
        >
          <p>
            Finalize {money(preview.payable)} for {preview.staff.name}? Included
            work will be locked and {money(preview.recovery)} advance recovered
            once. Payment is a separate step.
          </p>
          <div className="actions">
            <button onClick={() => setConfirm(false)}>Cancel</button>
            <button className="primary" disabled={busy} onClick={finalize}>
              Confirm Finalization
            </button>
          </div>
        </Modal>
      )}
      {regPrint && (() => {
        const printableRows = filteredReg.filter((r) => Number(r.salary || 0) > 0 || Number(r.paid || 0) > 0 || Number(r.balance || 0) > 0);
        const printPieces = printableRows.reduce((s, r) => s + Number(r.pieces || 0), 0);
        const printPaid = printableRows.reduce((s, r) => s + Number(r.paid || 0), 0);
        const printBalance = printableRows.reduce((s, r) => s + Number(r.balance || 0), 0);
        const filterLabel = regStaffId
          ? (staff.find((s) => s.id === regStaffId)?.name || "Selected Staff")
          : (regType === "All" ? "All Staff" : regType);
        return (
          <Modal
            title="Print Payout Sheet"
            onClose={() => setRegPrint(false)}
          >
            <div className="actions no-print" style={{ justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <span style={{ fontSize: 12, color: "#64748b" }}>Total amount to pay &amp; individual staff paying amounts</span>
              <div style={{ display: "flex", gap: 8 }}>
                <button type="button" className="primary" onClick={() => window.print()}>
                  Print Now
                </button>
                <button type="button" onClick={() => setRegPrint(false)}>
                  Close
                </button>
              </div>
            </div>
            <article className="sheet payroll-print" style={{ width: "100%", maxWidth: "100%", minWidth: 0, boxSizing: "border-box", overflowX: "hidden", padding: 12, borderRadius: 10, border: "1px solid #cbd5e1", background: "#fff" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 8, paddingBottom: 10, borderBottom: "2px solid #0f172a", marginBottom: 10 }}>
                <div style={{ minWidth: 0 }}>
                  <strong style={{ fontSize: 15, color: "#0f172a" }}>{business?.name || "Garment Payroll"} — Staff Payout Summary</strong>
                  <div style={{ fontSize: 11.5, color: "#475569", marginTop: 2 }}>
                    Period: {date(v.from)} to {date(v.to)} · Filter: {filterLabel}
                  </div>
                </div>
                <div style={{ textAlign: "right", fontSize: 11, color: "#475569" }}>
                  <div>Printed: {date(today())}</div>
                  <div>Mode: Net Salary Payable (After Advance)</div>
                </div>
              </div>
              <div style={{ width: "100%", overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11.5 }}>
                  <thead>
                    <tr>
                      <th style={{ background: "#1e3a8a", color: "#fff", textAlign: "left", padding: "7px 8px", fontSize: 10, textTransform: "uppercase" }}>STAFF</th>
                      <th style={{ background: "#1e3a8a", color: "#fff", textAlign: "left", padding: "7px 8px", fontSize: 10, textTransform: "uppercase" }}>PCS / DAYS</th>
                      <th style={{ background: "#1e3a8a", color: "#fff", textAlign: "left", padding: "7px 8px", fontSize: 10, textTransform: "uppercase" }}>EARNED</th>
                      <th style={{ background: "#1e3a8a", color: "#fff", textAlign: "left", padding: "7px 8px", fontSize: 10, textTransform: "uppercase" }}>ADVANCE</th>
                      <th style={{ background: "#1e3a8a", color: "#fff", textAlign: "left", padding: "7px 8px", fontSize: 10, textTransform: "uppercase" }}>PAID</th>
                      <th style={{ background: "#1e3a8a", color: "#fff", textAlign: "left", padding: "7px 8px", fontSize: 10, textTransform: "uppercase" }}>PAYING</th>
                    </tr>
                  </thead>
                  <tbody>
                    {printableRows.map((r) => (
                      <tr key={r.staff_id}>
                        <td style={{ padding: "7px 8px", borderBottom: "1px solid #e2e8f0" }}><strong>{r.name}</strong></td>
                        <td style={{ padding: "7px 8px", borderBottom: "1px solid #e2e8f0" }}>
                          {r.salary_type === "Piece Rate" ? `${r.pieces} pcs` : `${r.days} days`}
                        </td>
                        <td style={{ padding: "7px 8px", borderBottom: "1px solid #e2e8f0" }}>{money(r.salary)}</td>
                        <td style={{ padding: "7px 8px", borderBottom: "1px solid #e2e8f0" }}>{money(r.advance)}</td>
                        <td style={{ padding: "7px 8px", borderBottom: "1px solid #e2e8f0" }}>{money(r.paid)}</td>
                        <td style={{ padding: "7px 8px", borderBottom: "1px solid #e2e8f0", fontWeight: 700 }}>{money(r.balance)}</td>
                      </tr>
                    ))}
                    {!printableRows.length && (
                      <tr>
                        <td colSpan={6} style={{ padding: 12, textAlign: "center", color: "#64748b" }}>No staff payout records in this period.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div style={{ marginTop: 12, padding: "10px 14px", borderRadius: 8, border: "1px solid #0f172a", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, fontWeight: 700, fontSize: 13 }}>
                <span>Total Pieces: {printPieces} pcs ({printableRows.length} staff)</span>
                <div style={{ display: "flex", gap: 18, flexWrap: "wrap" }}>
                  <span>TOTAL PAID AMOUNT: {money(printPaid)}</span>
                  <span>TOTAL AMOUNT TO PAY: {money(printBalance)}</span>
                </div>
              </div>
              <footer className="payroll-footer" style={{ marginTop: 10 }}>
                Powered by Teli ThreadFlow Payroll · www.telisoftware.com
              </footer>
            </article>
          </Modal>
        );
      })()}
    </>
  );
}

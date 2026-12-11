import React, { useState, useEffect } from "react";
import { Mic } from "lucide-react";
import { api, money } from "../api";
import { Field, Select, Notice, Submit } from "../ui";
import { today, request, StaffOptions } from "./common";
import { VoiceWorkModal } from "./VoiceWorkModal";
const blankRow = () => ({
  work_type_id: "",
  quantity: "",
  remarks: "",
  override: false,
  overrideRate: "",
  overrideReason: "",
});
export function WorkForm({
  user,
  staff,
  bulk = false,
  initial = null,
  onSaved,
  onCancel,
}) {
  const [staffId, setStaffId] = useState(initial?.staff_id || ""),
    [workDate, setDate] = useState(initial?.work_date || today()),
    [batchNo, setBatchNo] = useState(initial?.batch_no || ""),
    [batches, setBatches] = useState([]),
    [rows, setRows] = useState(
      initial ? [{ ...blankRow(), ...initial }] : [blankRow()],
    ),
    [types, setTypes] = useState([]),
    [requestId, setRequestId] = useState(request),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [reason, setReason] = useState(""),
    [showVoiceModal, setShowVoiceModal] = useState(false);
  useEffect(() => {
    let current = true;
    if (workDate)
      api("/work-types?date=" + workDate)
        .then((r) => {
          if (current) setTypes(r.data);
        })
        .catch((e) => setMessage(e.message));
    return () => {
      current = false;
    };
  }, [workDate]);
  useEffect(() => {
    api("/work-entries/summary")
      .then((r) => setBatches(r.batches || []))
      .catch(() => {});
  }, []);
  const owner = user.role === "GarmentOwner";
  const availableStaff = staff.filter(
    (s) => s.status === "Active" || s.id === initial?.staff_id,
  );
  const patch = (index, values) =>
    setRows(rows.map((r, i) => (i === index ? { ...r, ...values } : r)));
  function rate(row) {
    const saved =
      initial &&
      initial.work_type_id === row.work_type_id &&
      initial.work_date === workDate
        ? initial.rate_snapshot
        : null;
    return row.override
      ? row.overrideRate
      : (saved ?? types.find((t) => t.id === row.work_type_id)?.rate);
  }
  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const entries = rows.map((row) => ({
        staff_id: owner ? (bulk ? row.staff_id : staffId) : user.staff_id,
        work_date: workDate,
        work_type_id: row.work_type_id,
        quantity: row.quantity,
        remarks: row.remarks,
        batch_no: batchNo,
        ...(row.override
          ? {
              overrideRate: row.overrideRate,
              overrideReason: row.overrideReason,
            }
          : {}),
      }));
      const result = await api(
        initial ? "/work-entries/" + initial.id : "/work-entries/batch",
        initial ? "PUT" : "POST",
        initial
          ? { ...entries[0], version: initial.version, reason, requestId }
          : { rows: entries, requestId },
      );
      if (!initial) {
        setRows([blankRow()]);
        setRequestId(request());
      }
      onSaved(result);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="work-entry-form" onSubmit={save}>
      <div className="filters work-entry-context">
        {owner && !bulk && (
          <Select
            label="Staff"
            required
            value={staffId}
            onChange={(e) => setStaffId(e.target.value)}
          >
            <StaffOptions staff={availableStaff} />
          </Select>
        )}
        <Field
          label="Work date"
          required
          type="date"
          max={today()}
          value={workDate}
          onChange={(e) => setDate(e.target.value)}
        />
        <Field
          label="Batch / Lot (optional)"
          list="work-batch-options"
          placeholder="e.g. BATCH-01"
          value={batchNo}
          onChange={(e) => setBatchNo(e.target.value)}
        />
        <datalist id="work-batch-options">
          {batches.map((b) => (
            <option key={b} value={b} />
          ))}
        </datalist>
        {!initial && (
          <button
            type="button"
            className="outline"
            style={{ alignSelf: "end", display: "inline-flex", alignItems: "center", gap: 6 }}
            onClick={() => setShowVoiceModal(true)}
          >
            <Mic size={15} /> Voice Entry
          </button>
        )}
        {!owner && <p>Submit completed work for your own account.</p>}
      </div>
      <div className="entry-lines">
        {rows.map((row, index) => {
          const selected = types.find((t) => t.id === row.work_type_id),
            currentRate = rate(row);
          return (
            <div className="entry-line" key={index}>
              <div className={"entry-grid" + (bulk ? " bulk" : "")}>
                {bulk && (
                  <Select
                    label="Staff"
                    required
                    value={row.staff_id || ""}
                    onChange={(e) => patch(index, { staff_id: e.target.value })}
                  >
                    <StaffOptions staff={availableStaff} />
                  </Select>
                )}
                <Select
                  label="Work type"
                  required
                  value={row.work_type_id}
                  onChange={(e) =>
                    patch(index, { work_type_id: e.target.value })
                  }
                >
                  <option value="">Select work</option>
                  {types
                    .filter((t) => t.active || t.id === initial?.work_type_id)
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.code} · {t.name}
                      </option>
                    ))}
                </Select>
                <label>
                  Rate / {selected?.unit || "unit"}
                  <strong className="readonly-value">
                    {currentRate == null
                      ? "Not configured"
                      : money(currentRate)}
                  </strong>
                </label>
                <Field
                  label="Quantity"
                  required
                  type="number"
                  min={selected?.unit === "Meter" ? "0.001" : "1"}
                  step={selected?.unit === "Meter" ? "0.001" : "1"}
                  value={row.quantity}
                  onChange={(e) => patch(index, { quantity: e.target.value })}
                />
                <label>
                  Amount
                  <strong className="readonly-value">
                    {money(
                      Number(currentRate || 0) * Number(row.quantity || 0),
                    )}
                  </strong>
                </label>
                <Field
                  label="Remarks (optional)"
                  value={row.remarks}
                  onChange={(e) => patch(index, { remarks: e.target.value })}
                />
                {!initial && (
                  <button
                    type="button"
                    disabled={rows.length === 1}
                    onClick={() => setRows(rows.filter((_, i) => i !== index))}
                  >
                    Remove
                  </button>
                )}
              </div>
              <div className="extra-fields">
                {owner && (
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={row.override}
                      onChange={(e) =>
                        patch(index, { override: e.target.checked })
                      }
                    />
                    Override rate
                  </label>
                )}
                {row.override && (
                  <>
                    <Field
                      label="Override rate"
                      type="number"
                      min="0"
                      step="0.01"
                      required
                      value={row.overrideRate}
                      onChange={(e) =>
                        patch(index, { overrideRate: e.target.value })
                      }
                    />
                    <Field
                      label="Override reason"
                      required
                      value={row.overrideReason}
                      onChange={(e) =>
                        patch(index, { overrideReason: e.target.value })
                      }
                    />
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {!initial && (
        <button
          type="button"
          className="add-work-row"
          disabled={rows.length >= 100}
          onClick={() => setRows([...rows, blankRow()])}
        >
          + Add Row
        </button>
      )}
      {initial && owner && (
        <Field
          label="Correction reason"
          required={initial.status === "Approved"}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      )}
      <Notice message={message} />
      <div className="sticky-save">
        <strong>
          Total{" "}
          {money(
            rows.reduce(
              (sum, row) =>
                sum + Number(row.quantity || 0) * Number(rate(row) || 0),
              0,
            ),
          )}
        </strong>
        <div className="actions">
          {onCancel && (
            <button type="button" onClick={onCancel}>
              Cancel
            </button>
          )}
          <Submit busy={busy}>
            {initial
              ? "Save Correction"
              : owner
                ? "Save Work Entries"
                : "Submit Work"}
          </Submit>
        </div>
      </div>
      {showVoiceModal && (
        <VoiceWorkModal
          staff={availableStaff}
          workTypes={types}
          owner={owner}
          bulk={bulk}
          defaultDate={workDate}
          onClose={() => setShowVoiceModal(false)}
          onApply={(parsed) => {
            if (parsed.work_date && parsed.work_date <= today()) {
              setDate(parsed.work_date);
            }
            const firstStaff = parsed.items.find((i) => i.staff_id)?.staff_id;
            if (owner && !bulk && firstStaff) {
              setStaffId(firstStaff);
            }
            const nextRows = parsed.items.map((item) => ({
              ...blankRow(),
              ...(bulk ? { staff_id: item.staff_id || "" } : {}),
              work_type_id: item.work_type_id || "",
              quantity: item.quantity ? String(item.quantity) : "",
              remarks: item.remarks || "",
            }));
            if (nextRows.length) {
              setRows(nextRows);
            }
          }}
        />
      )}
    </form>
  );
}

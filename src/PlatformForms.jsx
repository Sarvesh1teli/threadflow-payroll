import React, { useState, useEffect } from "react";
import { api, money } from "./api";
import { Field, Select, Modal, Notice, Table, Submit } from "./ui";
const today = () => new Date().toISOString().slice(0, 10);
export function Settings({ initial, reload }) {
  const [form, setForm] = useState(initial),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await api("/platform/settings", "PUT", form);
      setMessage("Settings saved.");
      reload();
    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className="card">
      <h2>Platform Settings</h2>
      <form onSubmit={submit}>
        <div className="form-grid">
          {[
            ["trial_days", "Trial days"],
            ["grace_days", "Grace days"],
            ["reminder_days", "Renewal reminder days"],
          ].map(([key, label]) => (
            <Field
              key={key}
              label={label}
              type="number"
              min="0"
              required
              value={form[key]}
              onChange={(e) =>
                setForm({ ...form, [key]: Number(e.target.value) })
              }
            />
          ))}
          <Field
            label="Support email"
            value={form.support_email}
            onChange={(e) =>
              setForm({ ...form, support_email: e.target.value })
            }
          />
          <label className="check">
            <input
              type="checkbox"
              checked={form.auto_approve}
              onChange={(e) =>
                setForm({ ...form, auto_approve: e.target.checked })
              }
            />
            Automatically approve new registrations
          </label>
        </div>
        <Notice message={message} />
        <Submit busy={busy} />
      </form>
      <p>Gateway email credentials are configured on the server.</p>
    </article>
  );
}
export function Plans({ reload }) {
  const [plans, setPlans] = useState([]),
    [form, setForm] = useState(null),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [key, setKey] = useState(0);
  useEffect(() => {
    api("/platform/plans")
      .then((r) => setPlans(r.data))
      .catch((e) => setMessage(e.message));
  }, [key]);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await api("/platform/plans", "POST", form);
      setForm(null);
      setKey((x) => x + 1);
      reload();
    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="filters">
        <button
          className="primary"
          onClick={() =>
            setForm({
              name: "",
              amount: "0",
              duration_days: 30,
              staff_limit: null,
              active: true,
            })
          }
        >
          Add Plan
        </button>
      </div>
      <Notice message={message} />
      <Table
        title="Subscription Plans"
        columns={[
          { key: "name", label: "Name" },
          { key: "amount", label: "Price", render: (r) => money(r.amount) },
          { key: "duration_days", label: "Days" },
          { key: "staff_limit", label: "Staff Limit" },
          {
            key: "active",
            label: "Status",
            render: (r) => (r.active ? "Active" : "Inactive"),
          },
        ]}
        rows={plans}
        actions={(r) => <button onClick={() => setForm(r)}>Edit</button>}
      />
      {form && (
        <Modal title="Subscription Plan" onClose={() => setForm(null)}>
          <form onSubmit={submit}>
            <div className="form-grid">
              <Field
                label="Plan name"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
              <Field
                label="Amount"
                required
                type="number"
                min="0"
                step="0.01"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
              />
              <Field
                label="Duration days"
                required
                type="number"
                min="1"
                value={form.duration_days}
                onChange={(e) =>
                  setForm({ ...form, duration_days: Number(e.target.value) })
                }
              />
              <Field
                label="Staff limit (blank for unlimited)"
                type="number"
                min="1"
                value={form.staff_limit ?? ""}
                onChange={(e) =>
                  setForm({
                    ...form,
                    staff_limit: e.target.value ? Number(e.target.value) : null,
                  })
                }
              />
              <label className="check">
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(e) =>
                    setForm({ ...form, active: e.target.checked })
                  }
                />
                Active
              </label>
            </div>
            <Notice message={message} />
            <Submit busy={busy} />
          </form>
        </Modal>
      )}
    </>
  );
}
export function ActionForm({ value, busy, message, onClose, onSave }) {
  const [plans, setPlans] = useState([]);
  const [form, setForm] = useState({
    requestId: crypto.randomUUID(),
    name: "Custom Subscription",
    plan_id: "",
    amount: "0",
    starts_at: today(),
    expires_at: "",
    staff_limit: null,
    remarks: "",
    paid_date: today(),
    mode: "Cash",
    reference: "",
    reason: "",
    days: 7,
  });
  useEffect(() => {
    if (value.type === "subscription")
      api("/platform/plans").then((r) =>
        setPlans(r.data.filter((p) => p.active)),
      );
  }, [value.type]);
  const titles = {
    review: "Reject Registration",
    status: "Change Account Status",
    trial: "Extend Trial",
    subscription: "Assign / Renew Subscription",
    payment: "Record Subscription Payment",
    extension: "Extend Subscription",
    ownerReset: "Reset Owner Access",
  };
  const field = (key, label, type = "text") => (
    <Field
      label={label}
      type={type}
      step={type === "number" ? "0.01" : undefined}
      required
      value={form[key]}
      onChange={(e) => setForm({ ...form, [key]: e.target.value })}
    />
  );
  function pickPlan(id) {
    const plan = plans.find((p) => p.id === id);
    setForm({
      ...form,
      plan_id: id,
      ...(plan
        ? {
            name: plan.name,
            amount: plan.amount,
            staff_limit: plan.staff_limit,
            expires_at: new Date(
              Date.parse(form.starts_at) + (plan.duration_days - 1) * 86400000,
            )
              .toISOString()
              .slice(0, 10),
          }
        : {}),
    });
  }
  return (
    <Modal title={titles[value.type]} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSave({ ...form, days: Number(form.days) });
        }}
      >
        <div className="form-grid">
          {value.type === "subscription" && (
            <>
              <Select
                label="Plan"
                value={form.plan_id}
                onChange={(e) => pickPlan(e.target.value)}
              >
                <option value="">Custom</option>
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
              {field("name", "Subscription name")}
              {field("amount", "Agreed price", "number")}
              {field("starts_at", "Start date", "date")}
              {field("expires_at", "Expiry date", "date")}
              <Field
                label="Staff limit (blank for unlimited)"
                type="number"
                min="1"
                value={form.staff_limit ?? ""}
                onChange={(e) =>
                  setForm({
                    ...form,
                    staff_limit: e.target.value ? Number(e.target.value) : null,
                  })
                }
              />
              <Field
                label="Remarks"
                value={form.remarks}
                onChange={(e) => setForm({ ...form, remarks: e.target.value })}
              />
            </>
          )}
          {value.type === "payment" && (
            <>
              <p>Outstanding {money(value.subscription.pending)}</p>
              {field("amount", "Paid now", "number")}
              {field("paid_date", "Payment date", "date")}
              <Select
                label="Mode"
                value={form.mode}
                onChange={(e) => setForm({ ...form, mode: e.target.value })}
              >
                {["Cash", "UPI", "Bank", "Other"].map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </Select>
              <Field
                label="Reference"
                value={form.reference}
                onChange={(e) =>
                  setForm({ ...form, reference: e.target.value })
                }
              />
            </>
          )}
          {value.type === "extension" &&
            field("expires_at", "New expiry", "date")}
          {value.type === "trial" &&
            field("days", "Additional trial days", "number")}
          {["trial", "review", "status", "extension"].includes(value.type) &&
            field("reason", "Reason")}
        </div>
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

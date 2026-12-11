import React, { useState, useEffect } from "react";
import { api } from "../api";
import { Field, Select, Notice, Submit, SuccessDialog } from "../ui";
import { request, staffCode } from "./common";
export function OperationsSettings({ canWrite }) {
  const [form, setForm] = useState(null),
    [staff, setStaff] = useState([]),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [success, setSuccess] = useState(false),
    [tab, setTab] = useState("Staff Permissions");
  useEffect(() => {
    Promise.all([api("/operations/settings"), api("/staff")])
      .then(([settings, people]) => {
        setForm({
          ...settings.data,
          gemini_api_key: "",
          clear_gemini_api_key: false,
          permissions: settings.permissions,
          requestId: request(),
        });
        setStaff(people.data.filter((s) => s.status === "Active"));
      })
      .catch((e) => setMessage(e.message));
  }, []);
  if (!form) return <Notice message={message || "Loading settings…"} />;
  const toggle = (id, key, checked) => {
    const existing = form.permissions.find((p) => p.staff_id === id) || {
      staff_id: id,
      work_entry: false,
      attendance: false,
    };
    setForm({
      ...form,
      permissions: [
        ...form.permissions.filter((p) => p.staff_id !== id),
        { ...existing, [key]: checked },
      ],
    });
  };
  const selectAll = (key, checked) => {
    const next = staff.map((s) => ({
      ...form.permissions.find((p) => p.staff_id === s.id),
      staff_id: s.id,
      work_entry: false,
      attendance: false,
      ...form.permissions.find((p) => p.staff_id === s.id),
      [key]: checked,
    }));
    setForm({ ...form, permissions: next });
  };
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const body = {
        ...form,
        permissions: form.permissions.filter((p) =>
          staff.some((s) => s.id === p.staff_id),
        ),
      };
      await api("/operations/settings", "PUT", body);
      const fresh = await api("/operations/settings");
      setForm({
        ...fresh.data,
        gemini_api_key: "",
        clear_gemini_api_key: false,
        permissions: fresh.permissions,
        requestId: request(),
      });
      setMessage("");
      setSuccess(true);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }
  const modeField = (key, label) => (
    <Select
      label={label}
      value={form[key]}
      onChange={(e) => setForm({ ...form, [key]: e.target.value })}
    >
      <option value="Owner">Only Garment Owner</option>
      <option value="All">All active staff</option>
      <option value="Selected">Selected staff</option>
    </Select>
  );
  const check = (key, label) => (
    <label className="check">
      <input
        type="checkbox"
        checked={form[key]}
        onChange={(e) => setForm({ ...form, [key]: e.target.checked })}
      />
      {label}
    </label>
  );
  const selectedList = (key) => (
    <div className="permission-list">
      <label className="check">
        <input
          type="checkbox"
          checked={
            staff.length > 0 &&
            staff.every(
              (s) => form.permissions.find((p) => p.staff_id === s.id)?.[key],
            )
          }
          onChange={(e) => selectAll(key, e.target.checked)}
        />
        Select All
      </label>
      {staff.map((s) => (
        <label className="check" key={s.id}>
          <input
            type="checkbox"
            checked={Boolean(
              form.permissions.find((p) => p.staff_id === s.id)?.[key],
            )}
            onChange={(e) => toggle(s.id, key, e.target.checked)}
          />
          {staffCode(s.number)} · {s.name}
        </label>
      ))}
    </div>
  );
  return (
    <>
      {success && (
        <SuccessDialog
          title="Settings Saved"
          message="Staff permissions saved."
          onClose={() => setSuccess(false)}
        />
      )}
      <div className="subtabs">
        {["Staff Permissions", "Attendance Settings", "AI / Work Import"].map((t) => (
          <button
            className={tab === t ? "active" : ""}
            key={t}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>
      <article className="card">
        <form onSubmit={submit}>
          <h2>{tab}</h2>
          {tab === "Staff Permissions" ? (
            <>
              <p className="muted">
                Choose whether staff can sign in, enter their own completed
                work, and whether you review it first.
              </p>
              <div className="permission-cards">
                <section>
                  <h3>1. Staff sign-in</h3>
                  {check("staff_login_enabled", "Enable staff login")}
                  <p>
                    Staff also needs an individual login enabled under Staff →
                    Actions. Turning this off blocks all staff sign-ins.
                  </p>
                </section>
                <section>
                  <h3>2. Work entry access</h3>
                  {modeField("work_mode", "Who can submit work?")}
                  <p>
                    {form.work_mode === "Owner"
                      ? "Owner enters work; staff can view their history."
                      : form.work_mode === "All"
                        ? "Every active staff member with login can submit their own work."
                        : "Only the employees selected below can submit their own work."}
                  </p>
                </section>
                <section>
                  <h3>3. Review submitted work</h3>
                  {check(
                    "auto_approve_work",
                    "Automatically approve staff work",
                  )}
                  <p>
                    {form.auto_approve_work
                      ? "Staff submissions become Approved immediately."
                      : "You review staff submissions in Work Entry → History & Approvals before they qualify for salary."}
                  </p>
                </section>
              </div>
              {!form.staff_login_enabled && (
                <Notice message="Staff login is off. Staff cannot sign in even when work entry is allowed." />
              )}
              {form.work_mode === "Selected" && selectedList("work_entry")}
            </>
          ) : tab === "Attendance Settings" ? (
            <>
              <div className="permission-cards">
                <section>
                  <h3>1. Attendance access</h3>
                  {modeField(
                    "attendance_mode",
                    "Who can mark their attendance?",
                  )}
                  <p>
                    Owner can always mark attendance. Staff can mark only their
                    own attendance when allowed.
                  </p>
                </section>
                <section>
                  <h3>2. Approval</h3>
                  {check(
                    "auto_approve_attendance",
                    "Automatically approve staff attendance",
                  )}
                  <p>When off, staff attendance waits for your review.</p>
                </section>
                <section>
                  <h3>3. Previous dates</h3>
                  {check(
                    "previous_attendance",
                    "Allow staff to mark previous dates",
                  )}
                  <p>
                    When off, staff can submit today only. Attendance does not
                    deduct piece-rate earnings.
                  </p>
                </section>
              </div>
              {form.attendance_mode === "Selected" &&
                selectedList("attendance")}
            </>
          ) : (
            <>
              <p className="muted">
                Configure your business&apos;s own Gemini API key for{" "}
                <strong>Work Master → Import from Image</strong>. Stored
                securely on the server and never sent back to the browser.
              </p>
              <div className="permission-cards">
                <section>
                  <h3>1. Current AI Status</h3>
                  <p>
                    {form.gemini_key_configured ? (
                      <strong style={{ color: "#15803d" }}>
                        Custom business key saved ({form.gemini_key_masked})
                      </strong>
                    ) : form.server_ai_configured ? (
                      <strong style={{ color: "#1d4ed8" }}>
                        Using server default AI key
                      </strong>
                    ) : (
                      <strong style={{ color: "#b45309" }}>
                        Not configured yet
                      </strong>
                    )}
                  </p>
                  <p>
                    If no custom key is saved, the server falls back to the
                    platform&apos;s default key (if configured).
                  </p>
                </section>
                <section>
                  <h3>2. Gemini API Key</h3>
                  <Field
                    label={
                      form.gemini_key_configured
                        ? "Replace Gemini API Key (leave blank to keep current)"
                        : "Gemini API Key"
                    }
                    type="password"
                    autoComplete="off"
                    placeholder="AIza..."
                    value={form.gemini_api_key || ""}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        gemini_api_key: e.target.value,
                        clear_gemini_api_key: false,
                      })
                    }
                  />
                  {form.gemini_key_configured && (
                    <label className="check" style={{ marginTop: 8 }}>
                      <input
                        type="checkbox"
                        checked={Boolean(form.clear_gemini_api_key)}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            clear_gemini_api_key: e.target.checked,
                            gemini_api_key: e.target.checked
                              ? ""
                              : form.gemini_api_key,
                          })
                        }
                      />
                      Clear saved business key on save
                    </label>
                  )}
                </section>
              </div>
            </>
          )}
          <Notice message={message} />
          <Submit busy={busy || !canWrite}>Save Settings</Submit>
        </form>
      </article>
    </>
  );
}

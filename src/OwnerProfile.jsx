import React, { useState, useEffect } from "react";
import { api } from "./api";
import { Field, Notice, Submit, SuccessDialog } from "./ui";
import { Password } from "./Auth";
import { request } from "./operations/common";
export function OwnerProfile({ user, onDone }) {
  const [business, setBusiness] = useState(null),
    [message, setMessage] = useState(""),
    [success, setSuccess] = useState(""),
    [busy, setBusy] = useState(false),
    [writable, setWritable] = useState(false),
    [id, setId] = useState(request);
  useEffect(() => {
    api("/business")
      .then((r) => {
        setBusiness(r.data);
        setWritable(r.data.transaction_access);
      })
      .catch((e) => setMessage(e.message));
  }, []);
  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const result = await api("/business/profile", "PUT", {
        ...business,
        requestId: id,
      });
      setBusiness(result.data);
      setId(request());
      setSuccess(result.message);
    } catch (e) {
      setMessage(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <article className="card">
        <div className="profile-heading">
          <div>
            <h2>{user.name}</h2>
            <p className="muted">
              Garment Owner · {user.email}
              {business ? " · " + business.garment_id : ""}
            </p>
          </div>
        </div>
        {business && (
          <form onSubmit={save}>
            <div className="form-grid three">
              {[
                ["name", "Garment name"],
                ["mobile", "Business mobile"],
                ["gst_number", "GST number (optional)"],
                ["address", "Address"],
                ["city", "City"],
                ["state", "State"],
                ["pin_code", "PIN code"],
              ].map(([key, label]) => (
                <Field
                  key={key}
                  label={label}
                  required={key === "name"}
                  value={business[key] || ""}
                  onChange={(e) =>
                    setBusiness({ ...business, [key]: e.target.value })
                  }
                />
              ))}
            </div>
            <p className="muted">
              These business details appear on salary slips, payment receipts
              and work-breakdown prints. Your login email and Garment ID stay
              the same.
            </p>
            <Notice message={message} />
            <Submit busy={busy || !writable}>Save Business Details</Submit>
          </form>
        )}
      </article>
      {success && (
        <SuccessDialog
          title="Profile Saved"
          message={success}
          onClose={() => setSuccess("")}
        />
      )}
      <Password onDone={onDone} />
    </>
  );
}

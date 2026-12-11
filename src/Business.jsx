import React, { useState, useEffect } from "react";
import { api, money, date, downloadHistory } from "./api";
import { Notice, Table } from "./ui";
import { OperationsDashboard } from "./operations";
export function Business({ page, user, refresh, onNavigate }) {
  const [business, setBusiness] = useState(null),
    [subscriptions, setSubscriptions] = useState(null),
    [message, setMessage] = useState("");
  useEffect(() => {
    let active = true;
    api("/business")
      .then((r) => {
        if (active) setBusiness(r.data);
      })
      .catch((e) => setMessage(e.message));
    if (user.role === "GarmentOwner" && page === "Subscription")
      api("/subscriptions")
        .then((r) => {
          if (active) setSubscriptions(r);
        })
        .catch((e) => setMessage(e.message));
    return () => {
      active = false;
    };
  }, [refresh, user.role, page]);
  const effectiveExpiry = business
    ? Math.max(
        Date.parse(business.trial_expires_at) || 0,
        Date.parse(business.paid_expiry) || 0,
      )
    : 0;
  const remainingDays = Math.ceil((effectiveExpiry - Date.now()) / 86400000);
  return (
    <>
      <Notice message={message} />
      {business &&
        remainingDays >= 0 &&
        remainingDays <= business.reminder_days && (
          <Notice
            message={`Subscription expires in ${remainingDays} day(s). Contact support to renew.`}
          />
        )}
      {business &&
        effectiveExpiry > 0 &&
        remainingDays < 0 &&
        business.transaction_access && (
          <Notice message="Your subscription is in its grace period. Contact support to renew." />
        )}
      {business && (
        <article className="card identity">
          <h2>{business.name}</h2>
          <span>{business.garment_id}</span>
          <span
            className={business.transaction_access ? "badge" : "badge warning"}
          >
            {business.transaction_access
              ? "Access Active"
              : "Read-only · Renew Subscription"}
          </span>
          <p className="identity-validity">
            <span className="expiry-trial">Trial expiry: <strong>{date(business.trial_expires_at)}</strong></span>
            <span className="expiry-subscription">Subscription expiry: <strong>{business.paid_expiry ? date(business.paid_expiry) : "Not subscribed"}</strong></span>
          </p>
          {business.support_email && (
            <p className="identity-support">
              Renewal support · {business.support_email}
            </p>
          )}
        </article>
      )}
      {["Dashboard", "Home"].includes(page) && (
        <OperationsDashboard user={user} onNavigate={onNavigate} />
      )}
      {page === "Subscription" && (
        <>
          <div className="filters">
            <button className="download-button"
              onClick={() =>
                downloadHistory(
                  "subscription-history.csv",
                  subscriptions?.data || [],
                  [
                    { key: "name", label: "Subscription" },
                    { key: "starts_at", label: "Start" },
                    { key: "expires_at", label: "Expiry" },
                    { key: "amount", label: "Agreed" },
                    { key: "paid", label: "Paid" },
                    { key: "pending", label: "Pending" },
                  ],
                )
              }
            >
              Download History
            </button>
          </div>
          <Table
            title="Subscription History"
            columns={[
              { key: "name", label: "Subscription" },
              {
                key: "starts_at",
                label: "Starts",
                render: (r) => date(r.starts_at),
              },
              {
                key: "expires_at",
                label: "Expires",
                render: (r) => date(r.expires_at),
              },
              {
                key: "amount",
                label: "Agreed",
                render: (r) => money(r.amount),
              },
              { key: "paid", label: "Paid", render: (r) => money(r.paid) },
              {
                key: "pending",
                label: "Pending",
                render: (r) => money(r.pending),
              },
            ]}
            rows={subscriptions?.data || []}
          />
          <Table
            title="Subscription Payments"
            columns={[
              {
                key: "paid_date",
                label: "Date",
                render: (r) => date(r.paid_date),
              },
              { key: "amount", label: "Paid", render: (r) => money(r.amount) },
              { key: "mode", label: "Mode" },
              { key: "reference", label: "Reference" },
            ]}
            rows={subscriptions?.payments || []}
          />
        </>
      )}
    </>
  );
}

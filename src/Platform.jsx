import React, { useState, useEffect } from "react";
import { api, money, date } from "./api";
import { Field, Select, Modal, Notice, Stats, Table } from "./ui";
import { Settings, Plans, ActionForm } from "./PlatformForms";
export function Platform({ page, refresh, reload, navigation, onNavigate }) {
  const [data, setData] = useState(null),
    [message, setMessage] = useState(""),
    [search, setSearch] = useState(""),
    [status, setStatus] = useState(navigation?.page===page ? navigation.status : ""),
    [from,setFrom]=useState(""), [to,setTo]=useState(""), [garment,setGarment]=useState(""),
    [p, setP] = useState(1),
    [selected, setSelected] = useState(null),
    [modal, setModal] = useState(null),
    [busy, setBusy] = useState(false),
    [sort, setSort] = useState("created_at"),
    [direction,setDirection]=useState("desc");
  useEffect(() => {
    setP(1);
    setSelected(null);
    setSearch("");
    setStatus(navigation?.page===page ? navigation.status : ""); setFrom(""); setTo(""); setGarment("");
    setData(null);
  }, [page,navigation]);
  useEffect(() => {
    let active = true;
    setMessage("");
    const url =
      page === "Dashboard"
        ? "/platform/dashboard"
        : page === "Settings"
          ? "/platform/settings"
          : page === "Subscriptions"
            ? "/platform/payments"
            : page === "Staff Directory"
              ? "/platform/staff"
              : "/platform/businesses";
    const query = new URLSearchParams({
      search, from, to, garment_id:garment,
      status: page === "Registration Requests" ? "Pending" : status,
      page: p,
      sort,direction,
    });
    api(url + "?" + query)
      .then((result) => {
        if (active) setData(result);
      })
      .catch((err) => {
        if (active) setMessage(err.message);
      });
    return () => {
      active = false;
    };
  }, [page, refresh, search, status, p, sort,direction,from,to,garment]);
  async function view(row) {
    try {
      setSelected((await api("/platform/businesses/" + row.id)).data);
    } catch (err) {
      setMessage(err.message);
    }
  }
  async function run(url, body) {
    setBusy(true);
    try {
      const result = await api(url, "POST", body);
      setModal(null);
      setMessage(result.message || "Saved.");
      reload();
      if (selected) await view(selected.business);
    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  }
  const businessColumns = [
    { key: "garment_id", label: "Garment ID" },
    { key: "name", label: "Business" },
    { key: "owner_name", label: "Owner" },
    { key: "staff", label: "Staff" },
    { key: "registration_status", label: "Registration" },
    { key: "account_status", label: "Account" },
  ];
  if (page === "Settings")
    return (
      <>
        <Notice message={message} />
        {data?.data && !Array.isArray(data.data) && (
          <Settings key={refresh} initial={data.data} reload={reload} />
        )}
      </>
    );
  return (
    <>
      <Notice message={message} />
      {page === "Dashboard" && data?.data?.renewals && (
        <>
          <Stats className="platform-summary" onSelect={label=>{
              const routes={Businesses:['Customers',''],Active:['Customers','Active'], 'Pending Requests':['Registration Requests','Pending'],'Trial Accounts':['Customers','Trial'],Expired:['Customers','Expired'],'Staff Logins':['Staff Directory',''],'Payments This Month':['Subscriptions','This Month']};
              const target=routes[label];if(target)onNavigate(...target);
            }}
            items={[
              ["Businesses", data.data.total],
              ["Active", data.data.active],
              ["Pending Requests", data.data.pending],
              ["Trial Accounts", data.data.trials],
              ["Expired", data.data.expired],
              ["Staff Logins", data.data.staff],
              ["Payments This Month", money(data.data.revenue)],
            ]}
          />
          <Table
            title="Upcoming Renewals"
            columns={[
              { key: "garment_id", label: "Garment ID" },
              { key: "name", label: "Business" },
              {
                key: "expires_at",
                label: "Expiry",
                render: (r) => date(r.expires_at),
              },
            ]}
            rows={data.data.renewals.map((r) => ({ ...r, id: r.garment_id }))}
          />
        </>
      )}
      {["Customers", "Registration Requests", "Staff Directory"].includes(
        page,
      ) && (
        <div className={"filters platform-filters"+(page==="Staff Directory"?" directory-filters":"")}>
          {page==="Staff Directory" && <Select label="Garment ID" value={garment} onChange={e=>{setGarment(e.target.value);setP(1)}}><option value="">All businesses</option>{(data?.businesses||[]).map(b=><option key={b.garment_id} value={b.garment_id}>{b.garment_id} · {b.name}</option>)}</Select>}
          <Field
            label="Search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setP(1);
            }}
          />
          {page==="Registration Requests" && <><Field label="From date" type="date" value={from} onChange={e=>{setFrom(e.target.value);setP(1)}}/><Field label="To date" type="date" value={to} onChange={e=>{setTo(e.target.value);setP(1)}}/></>}
          {page === "Customers" && (
            <>
              <Select
                label="Status"
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setP(1);
                }}
              >
                <option value="">All</option>
                {["Pending", "Approved", "Rejected", "Active", "Inactive", "Trial", "Expired"].map(
                  (s) => (
                    <option key={s}>{s}</option>
                  ),
                )}
              </Select>
              <Select
                label="Sort"
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  setP(1);
                }}
              >
                <option value="created_at">Newest</option>
                <option value="name">Business name</option>
                <option value="garment_id">Garment ID</option>
              </Select>
            </>
          )}
        </div>
      )}
      {["Customers", "Registration Requests"].includes(page) && (
        <Table
          title={page}
          columns={businessColumns}
          rows={Array.isArray(data?.data) ? data.data : []}
          total={data?.total || 0}
          page={p}
          onPage={setP}
          onSort={(key,dir)=>{setSort(key);setDirection(dir===1?"asc":"desc");setP(1)}}
          actions={(row) => <button onClick={() => view(row)}>View</button>}
        />
      )}
      {page === "Staff Directory" && (
        <Table
          title="Staff Login Directory"
          columns={[
            { key: "garment_id", label: "Garment ID" },
            { key: "business", label: "Business" },
            { key: "name", label: "Name" },
            { key: "mobile", label: "Mobile" },
            {
              key: "active",
              label: "Login",
              render: (r) => (r.active ? "Enabled" : "Disabled"),
            },
          ]}
          rows={Array.isArray(data?.data) ? data.data : []}
          total={data?.total || 0}
          page={p}
          onPage={setP}
          onSort={(key,dir)=>{setSort(key);setDirection(dir===1?"asc":"desc");setP(1)}}
        />
      )}
      {page === "Subscriptions" && (
        <>
          <div className="filters"><Select label="Payment period" value={status} onChange={e=>{setStatus(e.target.value);setP(1)}}><option value="">All payments</option><option value="This Month">This month</option></Select></div>
          <Plans reload={reload} />
          <Table
            title="Subscription Payments"
            columns={[
              { key: "business", label: "Business" },
              { key: "subscription", label: "Subscription" },
              {
                key: "paid_date",
                label: "Date",
                render: (r) => date(r.paid_date),
              },
              { key: "amount", label: "Paid", render: (r) => money(r.amount) },
              { key: "mode", label: "Mode" },
              { key: "reference", label: "Reference" },
            ]}
            rows={Array.isArray(data?.data) ? data.data : []}
            total={data?.total || 0}
            page={p}
            onPage={setP}
          onSort={(key,dir)=>{setSort(key);setDirection(dir===1?"asc":"desc");setP(1)}}
          />
        </>
      )}
      {selected && (
        <Modal
          title={selected.business.name + " · " + selected.business.garment_id}
          onClose={() => setSelected(null)}
        >
          <p>
            {selected.business.owner_name} · {selected.business.email} ·{" "}
            {selected.business.mobile}
          </p>
          <p>
            {selected.business.address}, {selected.business.city} · Email{" "}
            {selected.business.verified_at
              ? "verified"
              : selected.verificationRequired
                ? "awaiting verification"
                : "provided (verification not required)"}
          </p>
          <div className="actions">
            {selected.business.registration_status === "Pending" && (
              <>
                <button
                  className="primary"
                  disabled={
                    (selected.verificationRequired &&
                      !selected.business.verified_at) ||
                    busy
                  }
                  onClick={() =>
                    run(
                      "/platform/businesses/" +
                        selected.business.id +
                        "/review",
                      { status: "Approved" },
                    )
                  }
                >
                  Approve
                </button>
                <button
                  onClick={() =>
                    setModal({ type: "review", status: "Rejected" })
                  }
                >
                  Reject
                </button>
              </>
            )}
            <button
              onClick={() =>
                setModal({
                  type: "status",
                  status:
                    selected.business.account_status === "Active"
                      ? "Inactive"
                      : "Active",
                })
              }
            >
              {selected.business.account_status === "Active"
                ? "Deactivate"
                : "Activate"}
            </button>
            <button onClick={() => setModal({ type: "subscription" })}>
              Assign / Renew Subscription
            </button>
            <button onClick={() => setModal({ type: "trial" })}>
              Extend Trial
            </button>
            <button onClick={() => setModal({ type: "ownerReset" })}>
              Reset Owner Access
            </button>
          </div>
          <Table
            title="Subscriptions"
            columns={[
              { key: "name", label: "Name" },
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
            rows={selected.subscriptions}
            actions={(row) => (
              <div className="actions">
                <button
                  onClick={() =>
                    setModal({ type: "payment", subscription: row })
                  }
                >
                  Record Payment
                </button>
                <button
                  onClick={() =>
                    setModal({ type: "extension", subscription: row })
                  }
                >
                  Extend
                </button>
              </div>
            )}
          />
          <Table
            title="Activity"
            columns={[
              { key: "action", label: "Action" },
              {
                key: "created_at",
                label: "Date",
                render: (r) => date(r.created_at),
              },
            ]}
            rows={selected.activity.map((r, i) => ({ ...r, id: i }))}
          />
        </Modal>
      )}
      {modal && selected && (
        <ActionForm
          value={modal}
          busy={busy}
          message={message}
          onClose={() => setModal(null)}
          onSave={(body) => {
            const base = "/platform/businesses/" + selected.business.id;
            const endpoints = {
              subscription: base + "/subscriptions",
              payment:
                "/platform/subscriptions/" +
                modal.subscription?.id +
                "/payments",
              extension:
                "/platform/subscriptions/" + modal.subscription?.id + "/extend",
              trial: base + "/trial-extension",
              ownerReset: base + "/reset-owner",
              review: base + "/review",
              status: base + "/status",
            };
            const url = endpoints[modal.type];
            return run(url, {
              ...body,
              ...(modal.status ? { status: modal.status } : {}),
            });
          }}
        />
      )}
    </>
  );
}

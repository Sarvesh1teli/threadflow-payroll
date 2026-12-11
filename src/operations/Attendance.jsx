import React, { useState, useEffect } from "react";
import { FilterX } from "lucide-react";
import { api, date, downloadHistory } from "../api";
import {
  Field,
  Select,
  Modal,
  Notice,
  SuccessToast,
  Stats,
  Table,
  Submit,
  ActionMenu,
} from "../ui";
import {
  today,
  monthStart,
  request,
  StaffOptions,
  Badge,
  staffCode,
} from "./common";
const statuses = [
  "Present",
  "Absent",
  "Half Day",
  "Leave",
  "Holiday",
  "Weekly Off",
  "Not Marked",
];
const codes = {
  Present: "P",
  Absent: "A",
  "Half Day": "H",
  Leave: "L",
  Holiday: "O",
  "Weekly Off": "W",
  "Not Marked": "—",
};
export function Attendance({ user, permissions }) {
  const [tab, setTab] = useState("Daily Attendance"),
    [day, setDay] = useState(today()),
    [statusFilter, setStatusFilter] = useState(""),
    [rosterPage, setRosterPage] = useState(1),
    [rosterOrder,setRosterOrder]=useState({rosterSort:"number",rosterDirection:"asc"}),
    [month, setMonth] = useState(today().slice(0, 7)),
    [data, setData] = useState({ data: [], staff: [] }),
    [draft, setDraft] = useState({}),
    [message, setMessage] = useState(""),
    [success, setSuccess] = useState(""),
    [busy, setBusy] = useState(false),
    [revision, setRevision] = useState(0),
    [requestId, setRequestId] = useState(request);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tab]);
  const owner = user.role === "GarmentOwner",
    canMark =
      permissions.transactionAccess && (owner || permissions.canAttendance);
  const canDate = owner || permissions.previousAttendance || day === today();
  const monthEnd = new Date(
    Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0),
  )
    .toISOString()
    .slice(0, 10);
  useEffect(() => {
    if (tab === "History & Approvals") return;
    let active = true;
    const query =
      tab === "Monthly Register"
        ? { from: month + "-01", to: monthEnd }
        : { from: day, to: day };
    api(
      "/attendance?" +
        new URLSearchParams({
          ...query,
          ...(owner ? { rosterPage, rosterStatus: statusFilter,...rosterOrder } : {}),
        }),
    )
      .then((result) => {
        if (!active) return;
        setData(result);
        setDraft({});
        setRequestId(request());
      })
      .catch((error) => {
        if (active) setMessage(error.message);
      });
    return () => {
      active = false;
    };
  }, [day, month, monthEnd, tab, revision, rosterPage, statusFilter,rosterOrder]);
  const rowFor = (staff) =>
    data.data.find((a) => a.staff_id === staff.id && a.attendance_date === day);
  const value = (staff) =>
    draft[staff.id] || {
      status: rowFor(staff)?.status || "Not Marked",
      remarks: rowFor(staff)?.remarks || "",
      reason: "",
    };
  const patch = (staff, fields) =>
    setDraft({ ...draft, [staff.id]: { ...value(staff), ...fields } });
  const editable = (staff) =>
    canMark &&
    canDate &&
    (owner
      ? staff.status === "Active" || Boolean(rowFor(staff))
      : rowFor(staff)?.approval !== "Approved");
  async function save(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const rows = data.staff
        .filter(
          (s) =>
            draft[s.id] &&
            (draft[s.id].status !== (rowFor(s)?.status || "Not Marked") ||
              draft[s.id].remarks !== (rowFor(s)?.remarks || "")),
        )
        .map((s) => ({
          staff_id: s.id,
          attendance_date: day,
          version: rowFor(s)?.version,
          ...draft[s.id],
        }));
      if (!rows.length)
        throw Error("Change an attendance status or remark before saving.");
      const result = await api("/attendance/batch", "POST", {
        requestId,
        rows,
      });
      setMessage("");
      setSuccess(result.message);
      setRevision((x) => x + 1);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }
  const attendanceCounts = (status) =>
    data.summary
      ? Number(
          data.summary[
            {
              Present: "present",
              Absent: "absent",
              "Half Day": "half",
              "Not Marked": "unmarked",
            }[status]
          ] || 0,
        ) +
        data.staff.reduce(
          (sum, s) =>
            sum +
            (value(s).status === status ? 1 : 0) -
            ((rowFor(s)?.status || "Not Marked") === status ? 1 : 0),
          0,
        )
      : data.staff.filter((s) => value(s).status === status).length;
  function sortRoster(key,direction){
    if(Object.keys(draft).length){setMessage('Save attendance changes before sorting.');return}
    setRosterPage(1);setRosterOrder({rosterSort:key,rosterDirection:direction===1?'asc':'desc'});
  }
  function turnRoster(page) {
    if (Object.keys(draft).length) {
      setMessage("Save attendance changes before switching pages or filters.");
      return;
    }
    setRosterPage(page);
    setMessage("");
  }
  function filterRoster(status) {
    if (Object.keys(draft).length) {
      setMessage("Save attendance changes before switching pages or filters.");
      return;
    }
    setRosterPage(1);
    setStatusFilter(statusFilter === status ? "" : status);
  }
  const exportColumns = [
    { key: "staff_name", label: "Staff" },
    { key: "attendance_date", label: "Date" },
    { key: "status", label: "Attendance" },
    { key: "approval", label: "Approval" },
  ];
  return (
    <>
      <div className="subtabs">
        {["Daily Attendance", "Monthly Register", "History & Approvals"].map(
          (t) => (
            <button
              key={t}
              className={tab === t ? "active" : ""}
              onClick={() => {
                setRosterPage(1);
                setStatusFilter("");
                setTab(t);
                setMessage("");
              }}
            >
              {t}
            </button>
          ),
        )}
      </div>
      {success && (
        <SuccessToast message={success} onClose={() => setSuccess("")} />
      )}
      <Notice message={message} />
      {tab === "Daily Attendance" && (
        <>
          <div className="filters">
            <Field
              label="Attendance date"
              type="date"
              max={today()}
              value={day}
              onChange={(e) => {
                setRosterPage(1);
                setDay(e.target.value || today());
              }}
            />
            {owner && (
              <button
                onClick={() => {
                  const next = { ...draft };
                  for (const staff of data.staff)
                    if (
                      editable(staff) &&
                      !rowFor(staff) &&
                      value(staff).status === "Not Marked"
                    )
                      next[staff.id] = {
                        status: "Present",
                        remarks: "",
                        reason: "",
                      };
                  setDraft(next);
                }}
              >
                Mark Page Present
              </button>
            )}
          </div>
          <div className="attendance-strip" aria-label="Attendance totals">
            {[
              ["Present", "Present"],
              ["Absent", "Absent"],
              ["Half Day", "Half"],
              ["Not Marked", "Unmarked"],
            ].map(([status, label], index) => (
              <button
                type="button"
                key={status}
                className={
                  "attendance-pill tone-" +
                  index +
                  (statusFilter === status ? " selected" : "")
                }
                aria-pressed={statusFilter === status}
                onClick={() => filterRoster(status)}
              >
                <span>{label}</span>
                <strong>{attendanceCounts(status)}</strong>
              </button>
            ))}
          </div>
          {!canMark && (
            <p className="muted">
              Your Owner manages attendance. You can view your records here.
            </p>
          )}
          {canMark && !canDate && (
            <p className="muted">Self-attendance is enabled for today only.</p>
          )}
          <form className="compact-attendance" onSubmit={save}>
            <Table
              title="Daily Attendance"
              hideTitle={owner}
              {...(owner
                ? { total: data.total, page: rosterPage, onPage: turnRoster,onSort:sortRoster }
                : {})}
              rows={data.staff.filter(
                (s) => !statusFilter || value(s).status === statusFilter,
              )}
              columns={[
                {
                  key: "number",
                  label: "Staff ID",
                  render: (s) => staffCode(s.number),
                },
                { key: "name", label: "Staff" },
                {
                  key: "status",
                  label: "Attendance",
                  render: (staff) => (
                    <Select
                      hideLabel
                      label={"Status for " + staff.name}
                      value={value(staff).status}
                      disabled={!editable(staff)}
                      onChange={(e) => patch(staff, { status: e.target.value })}
                    >
                      {statuses.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </Select>
                  ),
                },
                {
                  key: "approval",
                  label: "Approval",
                  render: (s) =>
                    rowFor(s) ? <Badge value={rowFor(s).approval} /> : "—",
                },
                {
                  key: "remarks",
                  label: "Remarks",
                  render: (s) => (
                    <Field
                      hideLabel
                      label={"Remarks for " + s.name}
                      disabled={!editable(s)}
                      value={value(s).remarks}
                      onChange={(e) => patch(s, { remarks: e.target.value })}
                    />
                  ),
                },
                {
                  key: "reason",
                  sortable:false,
                  label: "Correction reason",
                  render: (s) =>
                    rowFor(s) && owner ? (
                      <Field
                        hideLabel
                        label={"Correction reason for " + s.name}
                        disabled={!editable(s)}
                        value={value(s).reason}
                        onChange={(e) => patch(s, { reason: e.target.value })}
                      />
                    ) : null,
                },
              ]}
            />
            {canMark && canDate && <Submit busy={busy}>Save Attendance</Submit>}
          </form>
        </>
      )}
      {tab === "Monthly Register" && (
        <>
          <div className="filters">
            <Field
              label="Month"
              type="month"
              max={today().slice(0, 7)}
              value={month}
              onChange={(e) => {
                setRosterPage(1);
                setMonth(e.target.value || today().slice(0, 7));
              }}
            />
            <button className="download-button"
              onClick={async () => {
                try {
                  const result = await api(
                    "/attendance?" +
                      new URLSearchParams({
                        from: month + "-01",
                        to: monthEnd,
                      }),
                  );
                  downloadHistory(
                    "attendance-" + month + ".csv",
                    result.data,
                    exportColumns,
                  );
                } catch (e) {
                  setMessage(e.message);
                }
              }}
            >
              Download Attendance
            </button>
          </div>
          {owner && (
            <p className="muted">
              P Present · A Absent · H Half Day · L Leave · O Holiday · W Weekly
              Off · * Pending approval
            </p>
          )}
          {!owner ? (
            <AttendanceCalendar
              onMonth={setMonth}
              month={month}
              monthEnd={monthEnd}
              rows={data.data}
            />
          ) : (
            <div className="monthly-register">
              <Table
                title="Monthly Attendance Register"
                total={data.total}
                page={rosterPage}
                onPage={turnRoster}
                onSort={sortRoster}
                rows={data.staff}
                columns={[
                  { key: "name", label: "Staff" },
                  ...Array.from(
                    { length: Number(monthEnd.slice(-2)) },
                    (_, i) => ({
                      key: String(i + 1),
                      label: String(i + 1),
                      sortable: false,
                      render: (s) => {
                        const record = data.data.find(
                          (a) =>
                            a.staff_id === s.id &&
                            a.attendance_date ===
                              month + "-" + String(i + 1).padStart(2, "0"),
                        );
                        return (
                          <span
                            title={
                              record
                                ? record.status + " · " + record.approval
                                : "Not Marked"
                            }
                          >
                            {record
                              ? codes[record.status] +
                                (record.approval === "Pending"
                                  ? "*"
                                  : record.approval === "Rejected"
                                    ? "!"
                                    : "")
                              : "—"}
                          </span>
                        );
                      },
                    }),
                  ),
                ]}
              />
            </div>
          )}
        </>
      )}
      {tab === "History & Approvals" && (
        <AttendanceHistory
          owner={owner}
          writable={permissions.transactionAccess}
          onCorrect={(row) => {
            setDay(row.attendance_date);
            setTab("Daily Attendance");
          }}
        />
      )}
    </>
  );
}
function AttendanceHistory({ owner, writable, onCorrect }) {
  const [filters, setFilters] = useState({
      from: monthStart(),
      to: today(),
      approval: "",
      status: "",
      page: 1,
      sort: "attendance_date",
      direction: "desc",
    }),
    [data, setData] = useState({ data: [], total: 0 }),
    [history, setHistory] = useState(null),
    [review, setReview] = useState(null),
    [message, setMessage] = useState(""),
    [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    api("/attendance?" + new URLSearchParams(filters))
      .then((result) => {
        if (active) setData(result);
      })
      .catch((e) => setMessage(e.message));
    return () => {
      active = false;
    };
  }, [filters, revision]);
  const change = (values) =>
    setFilters({ ...filters, ...values, page: values.page || 1 });
  async function view(row) {
    try {
      setHistory({ row, ...(await api("/attendance/" + row.id + "/history")) });
    } catch (e) {
      setMessage(e.message);
    }
  }
  return (
    <>
      <div className="filters">
        <Field
          label="From date"
          type="date"
          value={filters.from}
          onChange={(e) => change({ from: e.target.value })}
        />
        <Field
          label="To date"
          type="date"
          max={today()}
          value={filters.to}
          onChange={(e) => change({ to: e.target.value })}
        />
        <Select
          label="Approval"
          value={filters.approval}
          onChange={(e) => change({ approval: e.target.value })}
        >
          <option value="">All approvals</option>
          {["Pending", "Approved", "Rejected"].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </Select>
        <Select
          label="Attendance status"
          value={filters.status}
          onChange={(e) => change({ status: e.target.value })}
        >
          <option value="">All statuses</option>
          {statuses.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </Select>
        <button
          onClick={() =>
            change({
              from: monthStart(),
              to: today(),
              approval: "",
              status: "",
            })
          }
        >
          <FilterX size={15} />
          Clear Filters
        </button>
      </div>
      <Notice message={message} />
      {owner && writable && data.data.some((r) => r.approval === "Pending") && (
        <button
          onClick={() =>
            setReview({
              entries: data.data
                .filter((r) => r.approval === "Pending")
                .map((r) => ({ id: r.id, version: r.version })),
              approval: "Approved",
            })
          }
        >
          Approve Pending on This Page
        </button>
      )}
      <Table
        title="Attendance History"
        rows={data.data}
        total={data.total}
        page={filters.page}
        onPage={(page) => change({ page })}
        onSort={(sort, dir) =>
          change({ sort, direction: dir === 1 ? "asc" : "desc" })
        }
        columns={[
          {
            key: "attendance_date",
            label: "Date",
            render: (r) => date(r.attendance_date),
          },
          { key: "staff_name", label: "Staff" },
          { key: "status", label: "Attendance" },
          {
            key: "approval",
            label: "Approval",
            render: (r) => <Badge value={r.approval} />,
          },
        ]}
        actions={(r) => (
          <ActionMenu
            label={"Attendance actions for " + r.staff_name}
            items={[
              { label: "View History", action: () => view(r) },
              ...(owner && writable
                ? [
                    { label: "Correct Attendance", action: () => onCorrect(r) },
                    ...(r.approval === "Pending"
                      ? ["Approved", "Rejected"].map((approval) => ({
                          label: approval === "Approved" ? "Approve" : "Reject",
                          action: () =>
                            setReview({
                              entries: [{ id: r.id, version: r.version }],
                              approval,
                            }),
                        }))
                      : []),
                  ]
                : []),
            ]}
          />
        )}
      />
      {history && (
        <Modal
          title={"Attendance · " + history.row.staff_name}
          onClose={() => setHistory(null)}
        >
          <p>
            {date(history.row.attendance_date)} · {history.row.status} ·{" "}
            {history.row.remarks || "—"}
          </p>
          <Table
            title="Correction & Approval History"
            rows={history.data}
            columns={[
              {
                key: "created_at",
                label: "Date",
                render: (r) => date(r.created_at),
              },
              { key: "actor", label: "By" },
              { key: "action", label: "Action" },
              { key: "reason", label: "Reason" },
              {
                key: "updated",
                label: "Recorded status",
                render: (r) => r.updated?.status + " · " + r.updated?.approval,
              },
            ]}
          />
        </Modal>
      )}
      {review && (
        <AttendanceReview
          value={review}
          onClose={() => setReview(null)}
          onSaved={(message) => {
            setMessage(message);
            setReview(null);
            setRevision((x) => x + 1);
          }}
        />
      )}
    </>
  );
}
function AttendanceReview({ value, onClose, onSaved }) {
  const [reason, setReason] = useState(""),
    [requestId] = useState(request),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <Modal
      title={
        value.approval === "Approved"
          ? "Approve Attendance"
          : "Reject Attendance"
      }
      compact
      onClose={onClose}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            const r = await api("/attendance/review", "POST", {
              ...value,
              reason,
              requestId,
            });
            onSaved(r.message);
          } catch (error) {
            setMessage(error.message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <p>{value.entries.length} attendance records.</p>
        <Field
          label="Reason"
          required={value.approval === "Rejected"}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        <Notice message={message} />
        <Submit busy={busy}>Confirm</Submit>
      </form>
    </Modal>
  );
}

function AttendanceCalendar({ month, monthEnd, rows, onMonth }) {
  const [selected, setSelected] = useState(today());
  useEffect(() => {
    setSelected(month === today().slice(0, 7) ? today() : month + "-01");
  }, [month]);
  const offset = new Date(month + "-01T00:00:00Z").getUTCDay(),
    count = Number(monthEnd.slice(-2));
  const label = new Intl.DateTimeFormat("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(month + "-01T00:00:00Z"));
  const record = rows.find((r) => r.attendance_date === selected),
    status = record?.status || "Not Marked";
  const classFor = (value) =>
    "calendar-" + value.toLowerCase().replaceAll(" ", "-");
  function move(amount) {
    const d = new Date(month + "-01T00:00:00Z");
    d.setUTCMonth(d.getUTCMonth() + amount);
    onMonth(d.toISOString().slice(0, 7));
  }
  return (
    <article className="card attendance-calendar-card">
      <div className="calendar-title">
        <h2>Monthly Attendance Calendar</h2>
        <div className="calendar-month-nav">
          <button
            type="button"
            aria-label="Previous attendance month"
            onClick={() => move(-1)}
          >
            ‹
          </button>
          <strong>{label}</strong>
          <button
            type="button"
            aria-label="Next attendance month"
            disabled={month >= today().slice(0, 7)}
            onClick={() => move(1)}
          >
            ›
          </button>
        </div>
      </div>
      <div
        className="attendance-calendar"
        role="grid"
        aria-label="Monthly attendance"
      >
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
          <div className="calendar-weekday" key={d}>
            {d}
          </div>
        ))}
        {Array.from({ length: offset }, (_, i) => (
          <div className="calendar-empty" key={"empty" + i} />
        ))}
        {Array.from({ length: count }, (_, i) => {
          const day = month + "-" + String(i + 1).padStart(2, "0"),
            r = rows.find((r) => r.attendance_date === day),
            value = r?.status || "Not Marked";
          return (
            <div
              role="gridcell"
              key={day}
              aria-label={day + " " + value + (r ? " " + r.approval : "")}
              aria-selected={selected === day}
            >
              <button
                type="button"
                aria-label={"Select " + day}
                aria-pressed={selected === day}
                title={value + (r ? " · " + r.approval : "")}
                onClick={() => setSelected(day)}
                className={
                  "calendar-day " +
                  classFor(value) +
                  (selected === day ? " calendar-selected" : "")
                }
              >
                <b>{i + 1}</b>
                <i className="calendar-dot" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
      <div className="calendar-legend">
        {[
          "Present",
          "Absent",
          "Half Day",
          "Leave",
          "Holiday",
          "Weekly Off",
          "Not Marked",
        ].map((value) => (
          <span key={value} className={classFor(value)}>
            <i className="calendar-dot" />
            {value}
          </span>
        ))}
      </div>
      <div className={"calendar-selection " + classFor(status)}>
        <i className="calendar-dot" />
        <div>
          <strong>
            {new Intl.DateTimeFormat("en-GB", {
              day: "2-digit",
              month: "short",
              year: "numeric",
              timeZone: "UTC",
            }).format(new Date(selected + "T00:00:00Z"))}
          </strong>
          <small>
            {new Intl.DateTimeFormat("en-GB", {
              weekday: "long",
              timeZone: "UTC",
            }).format(new Date(selected + "T00:00:00Z"))}
          </small>
          {record?.remarks && <p>{record.remarks}</p>}
        </div>
        <span className="calendar-status">
          {status}
          {record && record.approval !== "Approved"
            ? " · " + record.approval
            : ""}
        </span>
      </div>
    </article>
  );
}

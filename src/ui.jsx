import { createPortal } from "react-dom";
import React, { useState, useEffect, useRef, useId } from "react";
// Table/filter/pagination conventions adapted from ERP shared/ui.tsx and SchoolUniformOrderApp.
export function Field({ label, hideLabel = false, ...props }) {
  return (
    <label>
      {hideLabel ? <span className="sr-only">{label}</span> : label}
      <input aria-label={label} {...props} />
    </label>
  );
}
export function Select({ label, hideLabel = false, children, ...props }) {
  return (
    <label>
      {hideLabel ? <span className="sr-only">{label}</span> : label}
      <select aria-label={label} {...props}>
        {children}
      </select>
    </label>
  );
}
export function Modal({ title, children, onClose, compact = false }) {
  const titleId = useId();
  const ref = useRef(null);
  useEffect(() => {
    const before = document.activeElement;
    ref.current.showModal();
    return () => {
      before?.focus?.();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={onClose}
      className={compact ? "compact-dialog" : ""}
      aria-labelledby={titleId}
    >
      <div className="modal-head">
        <h2 id={titleId}>{title}</h2>
        <button type="button" onClick={onClose} aria-label="Close dialog">
          ×
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Notice({ message }) {
  return message ? (
    <p role="status" className="notice">
      {message}
    </p>
  ) : null;
}
export function Stats({ items, onSelect, className = "" }) {
  return (
    <div className={`stats ${className}`.trim()}>
      {items.map(([label, value]) => (
        <div key={label}>
          {onSelect ? (
            <button
              type="button"
              className="stat-link"
              aria-label={`Open ${label}`}
              onClick={() => onSelect(label)}
            >
              <span>{label}</span>
              <strong>{value ?? "—"}</strong>
              <span className="stat-link-arrow" aria-hidden="true">
                ↗
              </span>
            </button>
          ) : (
            <>
              <span>{label}</span>
              <strong>{value ?? "—"}</strong>
            </>
          )}
        </div>
      ))}
    </div>
  );
}
export function Table({
  title,
  columns,
  rows,
  actions,
  total,
  page = 1,
  pageSize,
  onPage,
  onPageSize,
  onSort,
  hideTitle = false,
  titleActions,
}) {
  const [sort, setSort] = useState({ key: "", direction: 1 });
  const [localPage, setLocalPage] = useState(1);
  const [localPageSize, setLocalPageSize] = useState(pageSize || 10);
  const scrollRef = useRef(null);
  const [overflow, setOverflow] = useState({ x: false, y: false });
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const check = () => setOverflow({ x: el.scrollWidth > el.clientWidth + 2, y: el.scrollHeight > el.clientHeight + 2 });
    check();
    let ro;
    if (typeof ResizeObserver !== 'undefined') { ro = new ResizeObserver(check); ro.observe(el); }
    window.addEventListener('resize', check);
    return () => { ro?.disconnect(); window.removeEventListener('resize', check); };
  }, [rows, columns, pageSize, localPageSize]);
  const sorted = [...rows].sort((a, b) => {
    if (!sort.key || onSort || onPage) return 0;
    const x = a[sort.key],
      y = b[sort.key];
    return (
      (typeof x === "number"
        ? x - y
        : String(x ?? "").localeCompare(String(y ?? ""), undefined, {
            numeric: true,
          })) * sort.direction
    );
  });
  const count = total ?? rows.length,
    current = onPage
      ? page
      : Math.min(localPage, Math.max(1, Math.ceil(count / (onPage ? pageSize || 10 : localPageSize))));
  const visible = onPage
    ? sorted
    : sorted.slice((current - 1) * (onPage ? pageSize || 10 : localPageSize), current * (onPage ? pageSize || 10 : localPageSize));
  const change = onPage || setLocalPage;
  return (
    <article className="card table-card">
      {!hideTitle && (
        <div className="table-title-actions">
          <h2>{title}</h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginLeft: 'auto' }}>
            {titleActions}
            
          </div>
        </div>
      )}
      {hideTitle && <h2 className="sr-only">{title}</h2>}
      <div className="table-scroll" ref={scrollRef}>
        <table>
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c.key}>
                  {c.sortable === false || (onPage && !onSort) ? (
                    c.label
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setSort({
                          key: c.key,
                          direction: sort.key === c.key ? -sort.direction : 1,
                        });
                        setLocalPage(1);
                        onSort?.(
                          c.key,
                          sort.key === c.key ? -sort.direction : 1,
                        );
                      }}
                    >
                      {c.label} ↕
                    </button>
                  )}
                </th>
              ))}
              {actions && <th className="actions-heading sticky-actions-col">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr key={row.id}>
                {columns.map((c) => (
                  <td key={c.key}>
                    {c.render ? c.render(row) : String(row[c.key] ?? "—")}
                  </td>
                ))}
                {actions && <td className="sticky-actions-col">{actions(row)}</td>}
              </tr>
            ))}
            {!visible.length && (
              <tr>
                <td colSpan={columns.length + (actions ? 1 : 0)}>
                  No records found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <footer>
        Showing {count ? (current - 1) * (onPage ? pageSize || 10 : localPageSize) + 1 : 0}–
        {Math.min(current * (onPage ? pageSize || 10 : localPageSize), count)} of {count}
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          {(!onPage || onPageSize) && (
            <label style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12, margin: 0 }}>
              Rows
              <select
                aria-label="Rows per page"
                value={onPage ? pageSize || 10 : localPageSize}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (onPageSize) onPageSize(n);
                  else {
                    setLocalPageSize(n);
                    setLocalPage(1);
                  }
                }}
              >
                {[5, 10, 20, 50].map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </label>
          )}
          <button
            type="button"
            disabled={current <= 1}
            onClick={() => change(current - 1)}
          >
            Prev
          </button>{" "}
          {current} / {Math.max(1, Math.ceil(count / (onPage ? pageSize || 10 : localPageSize)))}{" "}
          <button
            type="button"
            disabled={current * (onPage ? pageSize || 10 : localPageSize) >= count}
            onClick={() => change(current + 1)}
          >
            Next
          </button>
        </div>
      </footer>
    </article>
  );
}
export function Submit({ busy, children = "Save" }) {
  return (
    <button className="primary" disabled={busy} type="submit">
      {busy ? "Saving…" : children}
    </button>
  );
}

export function ActionMenu({ items, label = "More actions" }) {
  const [position, setPosition] = useState(null);
  useEffect(() => {
    if (!position) return;
    const close = () => setPosition(null),
      escape = (event) => {
        if (event.key === "Escape") close();
      };
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
      window.removeEventListener("keydown", escape);
    };
  }, [position]);
  return (
    <>
      <button
        type="button"
        className="action-menu-trigger"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={Boolean(position)}
        onClick={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          setPosition(
            position
              ? null
              : {
                  left: Math.max(
                    8,
                    Math.min(innerWidth - 190, rect.right - 180),
                  ),
                  top: Math.max(
                    8,
                    Math.min(
                      innerHeight - items.length * 39 - 24,
                      rect.bottom + 4,
                    ),
                  ),
                },
          );
        }}
      >
        ⋯
      </button>
      {position &&
        createPortal(
          <>
            <div className="menu-backdrop" onClick={() => setPosition(null)} />
            <div className="action-menu" role="menu" style={position}>
              {items.map((item) => (
                <button
                  key={item.label}
                  role="menuitem"
                  disabled={item.disabled}
                  onClick={() => {
                    setPosition(null);
                    item.action();
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </>,
          document.body,
        )}
    </>
  );
}

export function SuccessDialog({ title = "Saved", message, children, onClose }) {
  return (
    <Modal title={title} compact onClose={onClose}>
      <div className="work-success">
        <span aria-hidden="true">✓</span>
        <div>
          <strong>{title}</strong>
          <p role="status">{message}</p>
        </div>
      </div>
      {children}
      <div className="actions">
        <button className="primary" onClick={onClose}>
          Done
        </button>
      </div>
    </Modal>
  );
}

export function SuccessToast({ message, onClose }) {
  useEffect(() => {
    const timer = setTimeout(onClose, 3500);
    return () => clearTimeout(timer);
  }, [message, onClose]);
  return createPortal(
    <div className="success-toast" role="status" aria-live="polite">
      <span className="success-toast-icon" aria-hidden="true">
        ✓
      </span>
      <span>{message}</span>
      <button type="button" onClick={onClose} aria-label="Dismiss notification">
        ×
      </button>
    </div>,
    document.body,
  );
}

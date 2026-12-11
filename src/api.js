let token = sessionStorage.getItem("payroll_token") || "";
export function setToken(value) {
  token = value;
  if (value) sessionStorage.setItem("payroll_token", value);
  else sessionStorage.removeItem("payroll_token");
}
export async function api(url, method = "GET", body) {
  const response = await fetch("/api" + url, {
    method,
    headers: {
      ...(token ? { Authorization: "Bearer " + token } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (response.status === 204) return {};
  const data = await response.json();
  if (!response.ok) throw Error(data.message || "Request failed.");
  return data;
}
export const money = (value) =>
  "₹" +
  Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
export const date = (value) =>
  value
    ? new Intl.DateTimeFormat("en-GB", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        timeZone: "Asia/Kolkata",
      })
        .format(new Date(value))
        .replaceAll("/", "-")
    : "—";

export function downloadHistory(filename, rows, columns) {
  const cell = (value) => {
    let text = String(value ?? "");
    if (/^[=+@-]/.test(text)) text = "'" + text;
    return '"' + text.replaceAll('"', '""') + '"';
  };
  const lines = [
    columns.map((c) => cell(c.label)).join(","),
    ...rows.map((row) => columns.map((c) => cell(row[c.key])).join(",")),
  ];
  const url = URL.createObjectURL(
    new Blob(["\uFEFF" + lines.join("\r\n")], {
      type: "text/csv;charset=utf-8",
    }),
  );
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadReport(url, filename) {
  const response = await fetch("/api" + url, {
    headers: { Authorization: "Bearer " + token },
  });
  if (!response.ok) {
    const data = await response.json();
    throw Error(data.message || "Export failed.");
  }
  const blob = await response.blob(),
    href = URL.createObjectURL(blob),
    anchor = document.createElement("a");
  anchor.href = href;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}

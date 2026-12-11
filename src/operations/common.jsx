import React from "react";
import { api } from "../api";
export const today = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
export const monthStart = () => today().slice(0, 8) + "01";
export const staffCode = (number) => "EMP-" + String(number).padStart(3, "0");
export const request = () => crypto.randomUUID();
export function Badge({ value }) {
  return (
    <span
      className={
        "status-badge status-" +
        String(value).replaceAll(" ", "-").toLowerCase()
      }
    >
      {value}
    </span>
  );
}
export function StaffOptions({ staff, includeAll = false }) {
  return (
    <>
      {includeAll && <option value="">All staff</option>}
      {!includeAll && <option value="">Select staff</option>}
      {staff.map((row) => (
        <option key={row.id} value={row.id}>
          {staffCode(row.number)} · {row.name}
        </option>
      ))}
    </>
  );
}
export async function loadPhoto(file) {
  if (!file) return "";
  if (!["image/png", "image/jpeg"].includes(file.type) || file.size > 200000)
    throw Error("Choose a PNG or JPEG photo under 200 KB.");
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(Error("Could not read photo."));
    reader.readAsDataURL(file);
  });
}
export async function getPermissions() {
  return api("/operations/permissions");
}

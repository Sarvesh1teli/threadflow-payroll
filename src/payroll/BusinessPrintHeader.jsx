import React from "react";
export function BusinessPrintHeader({ business }) {
  const address = [
    business?.address,
    business?.city,
    business?.state,
    business?.pin_code,
  ]
    .filter(Boolean)
    .join(", ");
  return (
    <div className="payroll-print-brand">
      <h2>{business?.name || "Garment Business"}</h2>
      {address && <p>{address}</p>}
      <span>
        {[
          business?.gst_number ? "GSTIN: " + business.gst_number : "",
          business?.mobile ? "Mobile: " + business.mobile : "",
          "Garment ID: " + business?.garment_id,
        ]
          .filter(Boolean)
          .join(" · ")}
      </span>
    </div>
  );
}

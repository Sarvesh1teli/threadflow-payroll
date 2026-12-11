import React, { useState } from "react";
import { Advance } from "./Advance";
import { Salary } from "./Salary";
import { History } from "./History";
import { SalaryDetail } from "./SalaryDetail";
export function Payroll({ page, user, staff, writable }) {
  const [id, setId] = useState(null);
  const [rev, setRev] = useState(0);
  return page === "Advance Payment" || page === "My Advances" ? (
    <Advance user={user} staff={staff} writable={writable} />
  ) : page === "Salary" ? (
    <>
      <Salary staff={staff} writable={writable} onOpen={setId} registerRevision={rev} />
      {id && (
        <SalaryDetail id={id} writable={writable} onClose={() => { setId(null); setRev((x) => x + 1); }} />
      )}
    </>
  ) : (
    <History user={user} staff={staff} writable={writable} />
  );
}

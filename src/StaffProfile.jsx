import React, { useState, useEffect } from "react";
import { api, date } from "./api";
import { Notice } from "./ui";
import { Password } from "./Auth";
export function StaffProfile({ onDone }) {
  const [profile, setProfile] = useState(null),
    [message, setMessage] = useState("");
  useEffect(() => {
    api("/staff/me")
      .then((r) => setProfile(r.data))
      .catch((e) => setMessage(e.message));
  }, []);
  return (
    <>
      <Notice message={message} />
      {profile && (
        <article className="card">
          <div className="profile-heading">
            {profile.photo && (
              <img
                className="staff-avatar"
                alt="Staff photo"
                src={profile.photo}
              />
            )}
            <div>
              <h2>{profile.name}</h2>
              <p className="muted">
                EMP-{String(profile.number).padStart(3, "0")} · {profile.status}
              </p>
            </div>
          </div>
          <dl className="staff-profile-details">
            {[
              ["Mobile", profile.mobile || "—"],
              ["Alternate mobile", profile.alternate_mobile || "—"],
              ["Joined", date(profile.joining_date)],
              ["Salary type", profile.salary_type],
              ["Address", profile.address || "—"],
            ].map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </article>
      )}
      <Password onDone={onDone} />
    </>
  );
}

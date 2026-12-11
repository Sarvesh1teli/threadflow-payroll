import React, { useState, useEffect } from "react";
import { api, setToken } from "./api";
import { Field, Notice, Submit } from "./ui";
export function Auth({ onLogin }) {
  const params = new URLSearchParams(location.hash.slice(1));
  const linkToken = params.get("verify") || params.get("reset");
  const [mode, setMode] = useState(
      params.has("verify") ? "verify" : params.has("reset") ? "reset" : "login",
    ),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [verificationRequired, setVerificationRequired] = useState(false);
  useEffect(() => {
    api("/public/config")
      .then((r) => setVerificationRequired(r.verificationRequired === true))
      .catch(() => {});
    const update = () => {
      const p = new URLSearchParams(location.hash.slice(1));
      if (p.has("verify")) setMode("verify");
      else if (p.has("reset")) setMode("reset");
    };
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  const [form, setForm] = useState({
    email: "",
    password: "",
    confirm: "",
    businessName: "",
    ownerName: "",
    mobile: "",
    address: "",
    city: "",
    state: "",
    pinCode: "",
    acceptTerms: false,
    garmentId: "",
  });
  const field = (key, label, type = "text") => (
    <Field
      label={label}
      name={key}
      type={type}
      value={form[key]}
      required
      onChange={(e) => setForm({ ...form, [key]: e.target.value })}
    />
  );
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      if (mode === "register") {
        if (form.password !== form.confirm)
          throw Error("Passwords must match.");
        const data = await api("/auth/register", "POST", form);
        setMessage(data.message);
        if (!data.verificationRequired) setMode("login");
      } else if (mode === "login" || mode === "staff") {
        const data = await api(
          "/auth/login",
          "POST",
          mode === "staff"
            ? {
                garmentId: form.garmentId,
                mobile: form.mobile,
                password: form.password,
              }
            : { email: form.email, password: form.password },
        );
        setToken(data.token);
        onLogin(data.user);
      } else if (mode === "verify") {
        setMessage(
          (await api("/auth/verify", "POST", { token: linkToken })).message,
        );
        history.replaceState(null, "", location.pathname);
      } else if (mode === "reset") {
        if (form.password !== form.confirm)
          throw Error("Passwords must match.");
        setMessage(
          (
            await api("/auth/reset", "POST", {
              token: linkToken,
              password: form.password,
            })
          ).message,
        );
        history.replaceState(null, "", location.pathname);
      } else
        setMessage(
          (
            await api("/auth/request-link", "POST", {
              email: form.email,
              purpose: mode === "resend" ? "verify" : "reset",
            })
          ).message,
        );
    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  }
  const titles = {
    login: "Business Owner Sign In",
    staff: "Staff Sign In",
    register: "Register Your Business",
    verify: "Verify Your Email",
    reset: "Set New Password",
    forgot: "Reset Password",
    resend: "Resend Verification",
  };
  return (
    <div className={mode === "register" ? "auth auth-register" : "auth"}>
      <article className="card">
        <div className="brand">
          <b>TF</b>
          <div>
            <strong>Teli ThreadFlow</strong>
            <small>Payroll</small>
          </div>
        </div>
        <h1>{titles[mode]}</h1>
        <form onSubmit={submit}>
          <div
            className={
              mode === "register" ? "form-grid registration-grid" : "form-grid auth-stack-grid"
            }
          >
            {mode === "register" && (
              <>
                {field("businessName", "Business name")}
                {field("ownerName", "Owner name")}
                {field("mobile", "Mobile", "tel")}
                {field("pinCode", "PIN code")}
                {field("address", "Address")}
                {field("city", "City")}
                {field("state", "State")}
              </>
            )}
            {["login", "register", "forgot", "resend"].includes(mode) &&
              field(
                "email",
                ["login", "register"].includes(mode) ? "Email / Username" : "Email",
                ["login", "register"].includes(mode) ? "text" : "email",
              )}
            {mode === "staff" && (
              <>
                {field("garmentId", "Garment ID")}
                {field("mobile", "Mobile", "tel")}
              </>
            )}
            {["login", "staff", "register", "reset"].includes(mode) &&
              field(
                "password",
                mode === "staff" ? "Login Code / Password" : "Password",
                "password",
              )}
            {["register", "reset"].includes(mode) && (
              <>
                {field("confirm", "Confirm password", "password")}
                <small>Use 5–128 characters.</small>
              </>
            )}
            {mode === "register" && (
              <label className="check">
                <input
                  type="checkbox"
                  checked={form.acceptTerms}
                  required
                  onChange={(e) =>
                    setForm({ ...form, acceptTerms: e.target.checked })
                  }
                />
                I accept the service terms and privacy notice shown below.
              </label>
            )}
          </div>
          {mode === "register" && (
            <details>
              <summary>Service terms and privacy notice</summary>
              <p>
                Your business administers employee information and must have
                permission to provide it. Protect your account credentials. The
                trial begins at first approved Owner login. Subscription expiry
                allows historical access. Contact the service provider for data
                correction and account closure requests.
              </p>
            </details>
          )}
          <Notice message={message} />
          <Submit busy={busy}>
            {mode === "verify"
              ? "Verify Email"
              : mode === "register"
                ? "Register"
                : mode === "forgot" || mode === "resend"
                  ? "Send Email"
                  : mode === "reset"
                    ? "Reset Password"
                    : "Sign In"}
          </Submit>
        </form>
        <div className="auth-links">
          {[
            ["login", "Business Owner Sign In"],
            ["staff", "Staff Sign In"],
            ["register", "Register"],
            ["forgot", "Forgot Password"],
            ["resend", "Resend Verification"],
          ]
            .filter(
              ([key]) =>
                key !== mode && (key !== "resend" || verificationRequired),
            )
            .map(([key, label]) => (
              <button
                key={key}
                onClick={() => {
                  setMode(key);
                  setMessage("");
                }}
              >
                {label}
              </button>
            ))}
        </div>
      </article>
    </div>
  );
}
export function Password({ onDone, temporary = false }) {
  const [form, setForm] = useState({
      currentPassword: "",
      password: "",
      confirm: "",
    }),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      if (form.password !== form.confirm) throw Error("Passwords must match.");
      await api("/auth/password", "POST", form);
      onDone();
    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className="card">
      <h2>{temporary ? "Set Your Permanent Password" : "Change Password"}</h2>
      <form onSubmit={submit}>
        <div className="form-grid password-grid">
          {[
            ["currentPassword", "Current password"],
            ["password", "New password"],
            ["confirm", "Confirm password"],
          ].map(([key, label]) => (
            <Field
              key={key}
              label={label}
              type="password"
              required
              value={form[key]}
              onChange={(e) => setForm({ ...form, [key]: e.target.value })}
            />
          ))}
        </div>
        <Notice message={message} />
        <Submit busy={busy}>Change Password</Submit>
      </form>
    </article>
  );
}

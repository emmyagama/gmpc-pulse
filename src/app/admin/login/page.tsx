"use client";

import { useState } from "react";

export default function AdminLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(""); setBusy(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Login failed.");
      window.location.href = "/admin";
    } catch (e: any) { setErr(e.message); setBusy(false); }
  };

  return (
    <div className="wrap" style={{ paddingTop: 60, maxWidth: 420 }}>
      <div className="card">
        <img src="/gmpc-logo.png" alt="Goldenmuv Premium Consulting Limited" style={{ height: 44, display: "block", marginBottom: 16 }} />
        <p className="eyebrow">GMPC team</p>
        <h2 style={{ marginTop: 0 }}>Consultant desk sign-in</h2>
        <form onSubmit={submit}>
          <div className="field">
            <label className="f">Email</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" placeholder="you@gmpc.example" />
          </div>
          <div className="field">
            <label className="f">Password</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" placeholder="••••••••" />
          </div>
          {err && <p className="err" role="alert">{err}</p>}
          <button className="btn gold block" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
        </form>
        <p className="tiny" style={{ marginTop: 14, marginBottom: 0 }}>
          Roles: <b>admin</b> (everything) · <b>consultant</b> (leads &amp; pipeline) · <b>viewer</b> (reports only).
          Passwords are hashed with scrypt; sessions are signed cookies.
        </p>
      </div>
    </div>
  );
}

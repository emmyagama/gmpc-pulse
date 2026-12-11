"use client";

import { useState } from "react";

export default function PasswordCard() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setErr(""); setMsg(""); setBusy(true);
    try {
      const res = await fetch("/api/admin/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ current, next }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Failed.");
      setMsg("✓ Password updated.");
      setCurrent(""); setNext("");
    } catch (e: any) { setErr(e.message); }
    setBusy(false);
  };

  return (
    <div className="card tight" style={{ marginTop: 16 }}>
      <p className="eyebrow" style={{ marginBottom: 8 }}>Account security</p>
      <p className="tiny" style={{ marginTop: 0 }}>
        Change your sign-in password — use at least 8 characters. Replace the seeded demo
        credentials before you share this link with anyone.
      </p>
      <div className="row" style={{ alignItems: "flex-end", gap: 10 }}>
        <div className="field" style={{ marginBottom: 0, flex: 1, minWidth: 170 }}>
          <label className="f">Current password</label>
          <input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" />
        </div>
        <div className="field" style={{ marginBottom: 0, flex: 1, minWidth: 170 }}>
          <label className="f">New password (min 8 chars)</label>
          <input type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" />
        </div>
        <button className="btn sm" onClick={submit} disabled={busy || !current || next.length < 8}>
          {busy ? "Updating…" : "Update password"}
        </button>
      </div>
      {msg && <p className="small" style={{ color: "var(--green)", fontWeight: 600, marginBottom: 0 }}>{msg}</p>}
      {err && <p className="err" style={{ marginBottom: 0 }}>{err}</p>}
    </div>
  );
}

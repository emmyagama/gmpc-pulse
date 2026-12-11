"use client";

import { useEffect, useState } from "react";

type User = { email: string; name: string; role: string; created_at: string };
const ROLES = ["admin", "consultant", "viewer"];
const ROLE_DESC: Record<string, string> = {
  admin: "Everything: leads, question bank, team, audit log",
  consultant: "Leads, pipeline, notes — no settings",
  viewer: "Read-only: leads and reports",
};

export default function Team() {
  const [users, setUsers] = useState<User[]>([]);
  const [me, setMe] = useState("");
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [f, setF] = useState({ email: "", name: "", role: "consultant", password: "" });
  const [busy, setBusy] = useState(false);

  const load = () =>
    fetch("/api/admin/users").then(async (r) => {
      const d = await r.json();
      if (!r.ok) { setErr(d.error || "Failed"); return; }
      setUsers(d.users); setMe(d.me);
    });
  useEffect(() => { load(); }, []);

  const create = async () => {
    setErr(""); setMsg(""); setBusy(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Failed");
      setMsg(`✓ ${f.email} added as ${f.role}. Share the credentials with them securely.`);
      setF({ email: "", name: "", role: "consultant", password: "" });
      load();
    } catch (e: any) { setErr(e.message); }
    setBusy(false);
  };

  const setRole = async (email: string, role: string) => {
    setErr(""); setMsg("");
    const res = await fetch("/api/admin/users", {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, role }),
    });
    const d = await res.json();
    if (!res.ok) { setErr(d.error || "Failed"); return; }
    setMsg(`✓ ${email} is now ${role}.`);
    load();
  };

  const remove = async (email: string) => {
    if (!confirm(`Remove ${email}? They will lose access immediately.`)) return;
    setErr(""); setMsg("");
    const res = await fetch(`/api/admin/users?email=${encodeURIComponent(email)}`, { method: "DELETE" });
    const d = await res.json();
    if (!res.ok) { setErr(d.error || "Failed"); return; }
    setMsg(`✓ ${email} removed.`);
    load();
  };

  if (err === "Only administrators can manage team accounts.") {
    return <div className="empty">Only administrators can manage team accounts.</div>;
  }

  return (
    <div>
      <div className="grid2">
        <div className="card">
          <p className="eyebrow">Add a team member</p>
          <div className="field"><label className="f">Email</label>
            <input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="consultant@gmpc.example" /></div>
          <div className="field"><label className="f">Name</label>
            <input type="text" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Full name" /></div>
          <div className="field"><label className="f">Role</label>
            <select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
              {ROLES.map((r) => <option key={r} value={r}>{r} — {ROLE_DESC[r]}</option>)}
            </select></div>
          <div className="field"><label className="f">Password (min 8 characters)</label>
            <input type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} autoComplete="new-password" /></div>
          {err && <p className="err">{err}</p>}
          {msg && <p className="small" style={{ color: "var(--green)", fontWeight: 600 }}>{msg}</p>}
          <button className="btn gold" onClick={create} disabled={busy || !f.email || f.password.length < 8}>
            {busy ? "Adding…" : "Add account"}
          </button>
        </div>

        <div className="card">
          <p className="eyebrow">Roles at a glance</p>
          {ROLES.map((r) => (
            <div key={r} style={{ padding: "10px 0", borderBottom: "1px solid var(--line)" }}>
              <b className="serif" style={{ color: "var(--brown)" }}>{r}</b>
              <p className="tiny" style={{ margin: "2px 0 0" }}>{ROLE_DESC[r]}</p>
            </div>
          ))}
          <p className="tiny" style={{ marginTop: 10 }}>
            Everyone signs in at <b>/admin/login</b>. All actions are recorded in the audit log.
          </p>
        </div>
      </div>

      <div className="card">
        <p className="eyebrow">Accounts</p>
        <table className="tbl">
          <thead><tr><th>Email</th><th>Name</th><th>Role</th><th>Created</th><th></th></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.email}>
                <td><b>{u.email}</b>{u.email === me && <span className="tag" style={{ marginLeft: 8 }}>you</span>}</td>
                <td>{u.name || "—"}</td>
                <td>
                  <select className="status-sel" value={u.role} disabled={u.email === me}
                    onChange={(e) => setRole(u.email, e.target.value)}>
                    {ROLES.map((r) => <option key={r}>{r}</option>)}
                  </select>
                </td>
                <td className="tiny">{new Date(u.created_at).toLocaleDateString()}</td>
                <td>
                  {u.email !== me && (
                    <button className="btn sm ghost" style={{ color: "var(--red)" }} onClick={() => remove(u.email)}>Remove</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";

export default function Audit() {
  const [rows, setRows] = useState<any[]>([]);
  const [err, setErr] = useState("");

  useEffect(() => {
    fetch("/api/admin/audit").then(async (r) => {
      const d = await r.json();
      if (!r.ok) { setErr(d.error || "Failed"); return; }
      setRows(d.entries);
    });
  }, []);

  if (err) return <div className="empty">{err}</div>;
  if (!rows.length) return <div className="loading">Loading audit log…</div>;

  return (
    <div className="card">
      <p className="eyebrow">Admin actions</p>
      <table className="tbl">
        <thead><tr><th>When</th><th>Who</th><th>Action</th><th>Detail</th></tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              <td className="tiny">{new Date(r.created_at).toLocaleString()}</td>
              <td className="tiny">{r.actor}</td>
              <td><span className="tag">{r.action}</span></td>
              <td className="tiny" style={{ fontFamily: "var(--mono)", maxWidth: 380, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {typeof r.detail === "object" ? JSON.stringify(r.detail) : String(r.detail ?? "")}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

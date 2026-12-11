"use client";

import { useEffect, useState } from "react";

type Lead = {
  token: string; name: string; business: string; email: string; phone: string;
  role: string; sector: string; employees: string; years: string; state: string;
  overall: number | null; band: string; persona: string; source: string;
  status: string; created_at: string; notes: string;
};

const STATUSES = ["New", "Contacted", "Consultation booked", "Consultation done", "Proposal sent", "Won", "Lost"];
const BANDS = [["", "Any band"], ["urgent", "Needs urgent attention"], ["developing", "Developing"], ["healthy", "Healthy"], ["thriving", "Thriving"]];

export default function Leads() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [f, setF] = useState({ q: "", status: "", band: "", sector: "", source: "", from: "", to: "" });
  const [sectors, setSectors] = useState<string[]>([]);
  const [sources, setSources] = useState<string[]>([]);

  const load = async (filters = f) => {
    setLoading(true);
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(filters)) if (v) p.set(k, v);
    const res = await fetch(`/api/admin/leads?${p}`);
    if (res.ok) {
      const d = await res.json();
      setLeads(d.leads); setTotal(d.total);
    }
    setLoading(false);
  };

  useEffect(() => {
    load();
    fetch("/api/admin/bank").then((r) => (r.ok ? r.json() : null)).then((d) => d && setSectors(d.doc?.sectors || []));
    fetch("/api/admin/leads").then((r) => (r.ok ? r.json() : null)).then((d) => {
      if (d?.leads) setSources([...new Set<string>(d.leads.map((l: Lead) => l.source))]);
    });
  }, []);

  const csvHref = () => {
    const p = new URLSearchParams({ format: "csv" });
    for (const [k, v] of Object.entries(f)) if (v) p.set(k, v);
    return `/api/admin/leads?${p}`;
  };

  return (
    <div>
      <div className="filter-row">
        <input placeholder="Search name, business, email…" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} style={{ minWidth: 240 }} />
        <select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>
          <option value="">Any status</option>
          {STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
        <select value={f.band} onChange={(e) => setF({ ...f, band: e.target.value })}>
          {BANDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <select value={f.sector} onChange={(e) => setF({ ...f, sector: e.target.value })}>
          <option value="">Any industry</option>
          {sectors.map((s) => <option key={s}>{s}</option>)}
        </select>
        <select value={f.source} onChange={(e) => setF({ ...f, source: e.target.value })}>
          <option value="">Any source</option>
          {sources.map((s) => <option key={s}>{s}</option>)}
        </select>
        <input type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} title="From date" />
        <input type="date" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} title="To date" />
        <button className="btn sm" onClick={() => load()}>Filter</button>
        <button className="btn sm ghost" onClick={() => { const c = { q: "", status: "", band: "", sector: "", source: "", from: "", to: "" }; setF(c); load(c); }}>Clear</button>
        <span style={{ flex: 1 }} />
        <a className="btn sm gold" href={csvHref()}>Export CSV</a>
      </div>

      <div className="card" style={{ overflowX: "auto" }}>
        {loading ? (
          <div className="loading">Loading leads…</div>
        ) : leads.length === 0 ? (
          <div className="empty">
            <p>No leads match these filters.</p>
            <p className="tiny">Completed assessments appear here automatically.</p>
          </div>
        ) : (
          <table className="tbl">
            <thead>
              <tr>
                <th>Business / contact</th><th>Score</th><th>Band</th><th>Industry</th>
                <th>Persona</th><th>Source</th><th>Status</th><th>Date</th>
              </tr>
            </thead>
            <tbody>
              {leads.map((l) => (
                <tr key={l.token} style={{ cursor: "pointer" }} onClick={() => (window.location.href = `/admin/leads/${l.token}`)}>
                  <td>
                    <b>{l.business || "—"}</b><br />
                    <span className="tiny">{l.name}{l.email ? ` · ${l.email}` : ""}</span>
                  </td>
                  <td className="num">{l.overall ?? "–"}</td>
                  <td><span className="tag">{l.band || "–"}</span></td>
                  <td className="tiny">{l.sector}</td>
                  <td className="tiny">{l.persona}</td>
                  <td className="tiny">{l.source}</td>
                  <td><span className="tag">{l.status}</span></td>
                  <td className="tiny">{new Date(l.created_at).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <p className="tiny">{total} lead{total === 1 ? "" : "s"} · click a row for the full readout</p>
    </div>
  );
}

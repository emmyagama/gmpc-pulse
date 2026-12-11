"use client";

import { useEffect, useState } from "react";
import PasswordCard from "@/components/PasswordCard";
import AiTestCard from "@/components/AiTestCard";

type A = {
  visits: number; started: number; completed: number; completionRate: number | null;
  avgScore: number | null; consultRequests: number; consultRate: number | null;
  bySource: { source: string; n: number }[];
  bySector: { sector: string; n: number }[];
  byBand: { band: string; n: number }[];
  pipeline: { pipeline: string; n: number }[];
  personas: { persona: string; n: number }[];
  daily: { day: string; started: number; completed: number }[];
  mode: string;
};

const BAND_LABEL: Record<string, string> = { urgent: "Needs urgent attention", developing: "Developing", healthy: "Healthy", thriving: "Thriving" };

export default function AdminHome() {
  const [a, setA] = useState<A | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    fetch("/api/admin/analytics").then(async (r) => {
      if (!r.ok) { setErr((await r.json()).error || "Failed to load"); return; }
      setA(await r.json());
    });
  }, []);

  if (err) return <div className="empty">{err}</div>;
  if (!a) return <div className="loading">Loading analytics…</div>;

  const funnel = [
    { k: "Visits", v: a.visits },
    { k: "Started", v: a.started },
    { k: "Completed", v: a.completed },
    { k: "Consult requests", v: a.consultRequests },
  ];

  return (
    <div>
      <div className="stat-grid">
        <div className="stat"><div className="v">{a.started}</div><div className="k">Assessments started</div></div>
        <div className="stat"><div className="v">{a.completed}</div><div className="k">Completed (leads)</div></div>
        <div className="stat"><div className="v">{a.completionRate ?? "–"}{a.completionRate != null && "%"}</div><div className="k">Completion rate</div></div>
        <div className="stat"><div className="v">{a.avgScore ?? "–"}</div><div className="k">Average score</div></div>
        <div className="stat"><div className="v">{a.consultRequests}</div><div className="k">Consult requests</div></div>
        <div className="stat"><div className="v">{a.consultRate ?? 0}%</div><div className="k">Request rate</div></div>
      </div>

      <div className="grid2">
        <div className="card">
          <h3>Funnel</h3>
          {funnel.map((f) => (
            <div className="dim-row" key={f.k} style={{ gridTemplateColumns: "140px 1fr 50px" }}>
              <div className="dname">{f.k}</div>
              <div className="dim-bar"><i style={{ width: `${a.visits ? (f.v / a.visits) * 100 : 0}%`, background: "var(--gold)" }} /></div>
              <div className="dim-pct">{f.v}</div>
            </div>
          ))}
          <p className="tiny" style={{ marginTop: 8 }}>
            Visits counted by pixel beacon (no cookies). Started = assessments created.
          </p>
        </div>

        <div className="card">
          <h3>Score bands</h3>
          {a.byBand.length === 0 && <p className="empty small">No completed assessments yet.</p>}
          {a.byBand.map((b) => (
            <div className="dim-row" key={b.band} style={{ gridTemplateColumns: "170px 1fr 40px" }}>
              <div className="dname">{BAND_LABEL[b.band] || b.band}</div>
              <div className="dim-bar"><i style={{ width: `${(b.n / Math.max(a.completed, 1)) * 100}%`, background: b.band === "urgent" ? "#9B2C1F" : b.band === "developing" ? "#B7761B" : b.band === "healthy" ? "#4F6B3A" : "#2F6B4F" }} /></div>
              <div className="dim-pct">{b.n}</div>
            </div>
          ))}
        </div>

        <div className="card">
          <h3>Leads by source</h3>
          <table className="tbl">
            <tbody>
              {a.bySource.map((s) => (
                <tr key={s.source}><td>{s.source}</td><td className="num" style={{ textAlign: "right" }}>{s.n}</td></tr>
              ))}
              {a.bySource.length === 0 && <tr><td className="muted">No data yet.</td></tr>}
            </tbody>
          </table>
        </div>

        <div className="card">
          <h3>Leads by industry</h3>
          <table className="tbl">
            <tbody>
              {a.bySector.map((s) => (
                <tr key={s.sector}><td>{s.sector}</td><td className="num" style={{ textAlign: "right" }}>{s.n}</td></tr>
              ))}
              {a.bySector.length === 0 && <tr><td className="muted">No data yet.</td></tr>}
            </tbody>
          </table>
        </div>

        <div className="card">
          <h3>Pipeline</h3>
          <table className="tbl">
            <tbody>
              {a.pipeline.map((s) => (
                <tr key={s.pipeline}><td>{s.pipeline}</td><td className="num" style={{ textAlign: "right" }}>{s.n}</td></tr>
              ))}
              {a.pipeline.length === 0 && <tr><td className="muted">No leads yet.</td></tr>}
            </tbody>
          </table>
        </div>

        <div className="card">
          <h3>Personas detected</h3>
          <table className="tbl">
            <tbody>
              {a.personas.map((s) => (
                <tr key={s.persona}><td>{s.persona}</td><td className="num" style={{ textAlign: "right" }}>{s.n}</td></tr>
              ))}
              {a.personas.length === 0 && <tr><td className="muted">No data yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {a.daily.length > 0 && (
        <div className="card">
          <h3>Last 30 days</h3>
          <table className="tbl">
            <thead><tr><th>Day</th><th>Started</th><th>Completed</th></tr></thead>
            <tbody>
              {[...a.daily].reverse().map((d) => (
                <tr key={d.day}><td>{d.day}</td><td>{d.started}</td><td>{d.completed}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="tiny">Data mode: {a.mode}</p>
      <PasswordCard />
      <AiTestCard />
    </div>
  );
}

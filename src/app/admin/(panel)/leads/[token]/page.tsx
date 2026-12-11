"use client";

import { useEffect, useState } from "react";
import { Radar, DimBars, tintFor } from "@/components/charts";

const STATUSES = ["New", "Contacted", "Consultation booked", "Consultation done", "Proposal sent", "Won", "Lost"];

export default function LeadDetail({ params }: { params: Promise<{ token: string }> }) {
  const [token, setToken] = useState("");
  const [d, setD] = useState<any>(null);
  const [err, setErr] = useState("");
  const [notes, setNotes] = useState("");
  const [saved, setSaved] = useState(false);
  const [role, setRole] = useState("");

  useEffect(() => {
    params.then(async ({ token }) => {
      setToken(token);
      const r = await fetch(`/api/admin/leads/${token}`);
      if (!r.ok) { setErr((await r.json()).error || "Not found"); return; }
      const data = await r.json();
      setD(data); setNotes(data.notes || "");
      const m = await fetch("/api/admin/logout"); // no-op GET returns session
      const me = await m.json(); if (me.role) setRole(me.role);
    });
  }, []);

  if (err) return <div className="empty">{err}</div>;
  if (!d) return <div className="loading">Loading lead…</div>;

  const p = d.profile || {};
  const sc = d.scores || {};
  const persona = d.persona ? (d.bank.personas as any)[d.persona.key] : null;
  const byDim: Record<string, any[]> = {};
  for (const q of d.questions || []) (byDim[q.dim] ||= []).push(q);
  const dims = (d.bank.dimensions || []) as any[];

  const patch = async (body: any) => {
    const r = await fetch(`/api/admin/leads/${token}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    if (r.ok) { setSaved(true); setTimeout(() => setSaved(false), 1500); if (body.pipeline) { const fresh = await (await fetch(`/api/admin/leads/${token}`)).json(); setD(fresh); } }
  };

  const del = async () => {
    if (!confirm("Permanently delete this lead and all answers? This cannot be undone (data-subject deletion).")) return;
    const r = await fetch(`/api/admin/leads/${token}`, { method: "DELETE" });
    if (r.ok) window.location.href = "/admin/leads";
  };

  const canEdit = role === "admin" || role === "consultant";

  return (
    <div>
      <div className="row between" style={{ marginBottom: 14 }}>
        <a className="btn ghost sm" href="/admin/leads">← All leads</a>
        <div className="row">
          {saved && <span className="tag" style={{ color: "var(--green)" }}>✓ saved</span>}
          {role === "admin" && <button className="btn sm ghost" style={{ color: "var(--red)" }} onClick={del}>Delete lead</button>}
        </div>
      </div>

      <div className="grid2">
        <div className="card">
          <p className="eyebrow" style={{ marginBottom: 6 }}>Contact</p>
          <h3 style={{ marginBottom: 4 }}>{p.business || "Unknown business"}</h3>
          <p className="small" style={{ marginBottom: 10 }}>
            {p.name}<br />
            {p.email && <a href={`mailto:${p.email}`}>{p.email}</a>}<br />
            {p.phone && <span className="tiny">{p.phone}</span>}
          </p>
          <div className="kv">
            <div><b>Role</b>{p.role}</div>
            <div><b>Industry</b>{p.sector}</div>
            <div><b>Size</b>{p.employees}</div>
            <div><b>Age</b>{p.years}</div>
            <div><b>State</b>{p.state}</div>
            <div><b>Registered</b>{p.registered}</div>
            <div><b>Turnover</b>{p.turnover || "—"}</div>
            <div><b>Records</b>{p.records || "—"}</div>
            <div><b>Branches</b>{p.branches ?? "—"}</div>
            <div><b>Source</b>{d.source}</div>
            <div><b>Bank v</b>{d.bankVersion}</div>
            <div><b>Packs fired</b>{(d.selection?.packs || []).join(", ") || "core only"}</div>
          </div>
          {Array.isArray(p.obligations) && p.obligations.length > 0 && (
            <div className="chips" style={{ marginTop: 10 }}>{p.obligations.map((o: string) => <span key={o} className="chip on">{o}</span>)}</div>
          )}
          {d.consult && (
            <div className="suggest" style={{ marginTop: 12 }}>
              <b>Consultation requested</b> — {d.consult.topic} · {d.consult.when} · {d.consult.phone || d.consult.email}
              <div className="tiny">{new Date(d.consult.at).toLocaleString()}</div>
            </div>
          )}
        </div>

        <div className="card">
          <div className="row between">
            <p className="eyebrow" style={{ marginBottom: 6 }}>Score</p>
            {canEdit && (
              <select className="status-sel" value={d.pipeline} onChange={(e) => patch({ pipeline: e.target.value })}>
                {STATUSES.map((s) => <option key={s}>{s}</option>)}
              </select>
            )}
          </div>
          <div className="row" style={{ gap: 18, alignItems: "center" }}>
            <div style={{ textAlign: "center" }}>
              <div className="serif" style={{ fontSize: "2.8rem", fontWeight: 700, color: "var(--brown)", lineHeight: 1 }}>
                {sc.overall ?? "–"}<span style={{ fontSize: ".4em", color: "var(--brown-mute)", fontWeight: 400 }}>/100</span>
              </div>
              {sc.band && <span className="band-pill" style={{ background: sc.band.tint, fontSize: ".74rem", padding: "5px 12px" }}>{sc.band.label}</span>}
            </div>
            <div style={{ flex: 1, minWidth: 200 }}>
              <Radar dims={(sc.dims || []).map((x: any) => ({ short: x.short, pct: x.pct }))} size={240} />
            </div>
          </div>
          {persona && (
            <div className="suggest" style={{ marginTop: 8 }}>
              <b>{persona.name}</b> — {persona.traits}. {persona.openLine}
              {d.persona?.evidence?.length > 0 && <div className="tiny" style={{ marginTop: 4 }}>{d.persona.evidence.join(" · ")}</div>}
            </div>
          )}
          {d.polish?.text && <p className="advisor-note small">{d.polish.text}</p>}
          {sc.verify?.length > 0 && (
            <div className="verify-box" style={{ marginTop: 10 }}>
              <b>Evidence flags ({sc.verify.length}):</b>
              <ul>{sc.verify.slice(0, 6).map((v: any) => <li key={v.qid} className="small">{v.choice}</li>)}</ul>
            </div>
          )}
        </div>
      </div>

      <div className="card">
        <p className="eyebrow">Answers by area</p>
        <DimBars dims={(sc.dims || []).map((x: any) => ({ name: x.name, pct: x.pct, tint: tintFor(x.pct) }))} />
        <hr className="sep" />
        {dims.map((dim) => {
          const qs = byDim[dim.id];
          if (!qs || !qs.length) return null;
          return (
            <div key={dim.id} style={{ marginBottom: 16 }}>
              <h3 style={{ marginBottom: 6 }}>{dim.name} <span className="tiny">({sc.dims?.find((x: any) => x.id === dim.id)?.pct ?? "–"}/100)</span></h3>
              {qs.map((q) => (
                <div key={q.id} style={{ padding: "8px 0", borderBottom: "1px dashed var(--line)" }}>
                  <p className="small" style={{ margin: 0, fontWeight: 600 }}>{q.question}</p>
                  <p className="small" style={{ margin: "2px 0 0", color: "var(--brown-soft)" }}>
                    <b style={{ color: q.p >= 3 ? "var(--green)" : q.p <= 1 ? "var(--red)" : "var(--gold)" }}>{q.p}/4</b> · {q.choice}
                    {q.ev && <span className="tiny"> · evidence: {q.ev === "rec" ? "record" : q.ev === "see" ? "sees it" : "believes"}</span>}
                    {q.note && <span className="tiny"> · note: {q.note}</span>}
                  </p>
                </div>
              ))}
            </div>
          );
        })}
        {(d.selection?.skipped || []).length > 0 && (
          <p className="tiny">Skipped as not applicable: {d.selection.skipped.map((s: any) => `${s.id} (${s.reason})`).join(", ")}</p>
        )}
      </div>

      <div className="card">
        <p className="eyebrow">Pipeline history</p>
        <table className="tbl">
          <tbody>
            {(d.status_history || []).length === 0 && <tr><td className="muted">No status changes yet.</td></tr>}
            {(d.status_history || []).map((h: any, i: number) => (
              <tr key={i}><td>{h.from} → <b>{h.to}</b></td><td className="tiny">{h.by}</td><td className="tiny">{new Date(h.at).toLocaleString()}</td></tr>
            ))}
          </tbody>
        </table>
        <hr className="sep" />
        <label className="f">Consultant notes</label>
        <textarea rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Call notes, next action, owner…" />
        <div className="row" style={{ marginTop: 8 }}>
          <button className="btn sm" disabled={!canEdit} onClick={() => patch({ notes })}>Save notes</button>
          <span className="tiny">{saved ? "✓" : ""}</span>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";

export default function BankEditor() {
  const [doc, setDoc] = useState<any>(null);
  const [versions, setVersions] = useState<any[]>([]);
  const [role, setRole] = useState("");
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [tab, setTab] = useState<"questions" | "recommendations" | "versions">("questions");
  const [openQ, setOpenQ] = useState<string | null>(null);

  const load = (version?: number) => {
    fetch(`/api/admin/bank${version ? `?version=${version}` : ""}`)
      .then(async (r) => { if (!r.ok) throw new Error((await r.json()).error || "Failed"); return r.json(); })
      .then((d) => { setDoc(d.doc); setVersions(d.versions); setRole(d.role); setMsg(""); setErr(""); })
      .catch((e) => setErr(e.message));
  };
  useEffect(() => load(), []);

  const save = async () => {
    setErr(""); setMsg("");
    const res = await fetch("/api/admin/bank", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ doc, note }),
    });
    const d = await res.json();
    if (!res.ok) { setErr(d.error || "Save failed"); return; }
    setMsg(`✓ Saved as version ${d.version}. New assessments will use it; existing ones keep their version.`);
    setNote("");
    load();
  };

  if (err && !doc) return <div className="empty">{err}</div>;
  if (!doc) return <div className="loading">Loading question bank…</div>;

  const isAdmin = role === "admin";
  const upQ = (id: string, patch: any) =>
    setDoc({ ...doc, questions: doc.questions.map((q: any) => (q.id === id ? { ...q, ...patch } : q)) });
  const upOpt = (id: string, oi: number, patch: any) =>
    setDoc({
      ...doc,
      questions: doc.questions.map((q: any) =>
        q.id === id ? { ...q, options: q.options.map((o: any, i: number) => (i === oi ? { ...o, ...patch } : o)) } : q
      ),
    });

  return (
    <div>
      <div className="row between" style={{ marginBottom: 12 }}>
        <div className="row">
          <span className="tag">v{doc.version} live</span>
          <span className="tiny">{doc.questions.length} questions · {doc.dimensions.length} dimensions</span>
        </div>
        <div className="row">
          <input placeholder="What changed and why…" value={note} onChange={(e) => setNote(e.target.value)} style={{ minWidth: 220 }} disabled={!isAdmin} />
          <button className="btn sm gold" onClick={save} disabled={!isAdmin}>Save as new version</button>
        </div>
      </div>
      {!isAdmin && <div className="suggest">You have <b>view-only</b> access to the question bank. An administrator can save changes.</div>}
      {msg && <div className="suggest" style={{ borderColor: "var(--green)", color: "var(--green)" }}>{msg}</div>}
      {err && <p className="err">{err}</p>}

      <div className="tab-row">
        {(["questions", "recommendations", "versions"] as const).map((t) => (
          <button key={t} className={`tab ${tab === t ? "active" : ""}`} onClick={() => setTab(t)}>
            {t === "questions" ? "Questions" : t === "recommendations" ? "Recommendations" : "Version history"}
          </button>
        ))}
      </div>

      {tab === "questions" && (
        <div>
          {doc.dimensions.map((dim: any) => (
            <div className="card" key={dim.id}>
              <div className="row between">
                <h3 style={{ margin: 0 }}>{dim.name}</h3>
                <span className="tiny">{doc.questions.filter((q: any) => q.dim === dim.id).length} questions</span>
              </div>
              <p className="tiny" style={{ margin: "4px 0 10px" }}>{dim.blurb} → GMPC: {dim.service}</p>
              {doc.questions.filter((q: any) => q.dim === dim.id).map((q: any) => (
                <div key={q.id} style={{ borderTop: "1px solid var(--line)", padding: "10px 0" }}>
                  <div className="row between" style={{ cursor: "pointer" }} onClick={() => setOpenQ(openQ === q.id ? null : q.id)}>
                    <span className="small">
                      <b className="gold" style={{ fontFamily: "var(--mono)", fontSize: ".75rem" }}>{q.id}</b>{" "}
                      {q.q.slice(0, 90)}{q.q.length > 90 ? "…" : ""}
                    </span>
                    <span className="row" style={{ gap: 6 }}>
                      {q.core && <span className="tag">core</span>}
                      {q.pack && <span className="tag">pack: {q.pack}</span>}
                      {q.kp && <span className="tag">key</span>}
                      {q.followup && <span className="tag">follow-up</span>}
                      <span className="tiny">{openQ === q.id ? "▲" : "▼"}</span>
                    </span>
                  </div>
                  {openQ === q.id && (
                    <div style={{ padding: "10px 0 4px" }}>
                      <div className="field">
                        <label className="f">Question text</label>
                        <textarea rows={2} value={q.q} disabled={!isAdmin} onChange={(e) => upQ(q.id, { q: e.target.value })} />
                      </div>
                      <div className="field">
                        <label className="f">Help tip (optional)</label>
                        <input type="text" value={q.tip || ""} disabled={!isAdmin} onChange={(e) => upQ(q.id, { tip: e.target.value })} />
                      </div>
                      <div className="row" style={{ gap: 14 }}>
                        <label className="small row" style={{ gap: 6 }}>
                          <input type="checkbox" checked={!!q.core} disabled={!isAdmin} onChange={(e) => upQ(q.id, { core: e.target.checked })} /> Core (always asked)
                        </label>
                        <label className="small row" style={{ gap: 6 }}>
                          <input type="checkbox" checked={!!q.kp} disabled={!isAdmin} onChange={(e) => upQ(q.id, { kp: e.target.checked })} /> Key practice
                        </label>
                        <label className="small row" style={{ gap: 6 }}>
                          <input type="checkbox" checked={!!q.followup} disabled={!isAdmin} onChange={(e) => upQ(q.id, { followup: e.target.checked })} /> Follow-up (injected)
                        </label>
                        <label className="small" style={{ display: "flex", gap: 6, alignItems: "center" }}>
                          Pack:
                          <select value={q.pack || ""} disabled={!isAdmin} onChange={(e) => upQ(q.id, { pack: e.target.value || undefined })} style={{ width: "auto", padding: "5px 8px", fontSize: ".8rem" }}>
                            <option value="">— none —</option>
                            {["team", "facility", "governance", "brand", "repeat", "maturity", "bench", "startup", "sec-nafdac", "sec-fin", "sec-con", "sec-edu"].map((p) => <option key={p}>{p}</option>)}
                          </select>
                        </label>
                      </div>
                      <div style={{ marginTop: 10 }}>
                        <label className="f">Options &amp; points (best → worst, 4 → 0)</label>
                        {q.options.map((o: any, i: number) => (
                          <div key={i} className="row" style={{ gap: 8, marginBottom: 6 }}>
                            <input type="number" min={0} max={4} value={o.p} disabled={!isAdmin} style={{ width: 74 }} onChange={(e) => upOpt(q.id, i, { p: Number(e.target.value) })} />
                            <input type="text" value={o.t} disabled={!isAdmin} onChange={(e) => upOpt(q.id, i, { t: e.target.value })} />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ))}
        </div>
      )}

      {tab === "recommendations" && (
        <div className="grid2">
          {doc.dimensions.map((dim: any) => {
            const r = doc.recommendations[dim.id] || {};
            const up = (tier: string, field: string, v: any) =>
              setDoc({
                ...doc,
                recommendations: {
                  ...doc.recommendations,
                  [dim.id]: { ...r, [tier]: { ...r[tier], [field]: v } },
                },
              });
            return (
              <div className="card" key={dim.id}>
                <h3>{dim.name}</h3>
                {["low", "mid", "high"].map((tier) => (
                  <div key={tier} style={{ marginBottom: 14, paddingBottom: 10, borderBottom: tier !== "high" ? "1px dashed var(--line)" : "none" }}>
                    <div className="row" style={{ gap: 8 }}>
                      <span className={`tier-tag tier-${tier}`}>{tier} (&lt;60 / 60–79 / 80+)</span>
                    </div>
                    <div className="field" style={{ marginTop: 8 }}>
                      <label className="f">Title</label>
                      <input type="text" value={r[tier]?.title || ""} disabled={!isAdmin} onChange={(e) => up(tier, "title", e.target.value)} />
                    </div>
                    <div className="field">
                      <label className="f">Actions (one per line)</label>
                      <textarea rows={3} value={(r[tier]?.actions || []).join("\n")} disabled={!isAdmin}
                        onChange={(e) => up(tier, "actions", e.target.value.split("\n").filter(Boolean))} />
                    </div>
                    <div className="field" style={{ marginBottom: 0 }}>
                      <label className="f">Insight line</label>
                      <input type="text" value={r[tier]?.insight || ""} disabled={!isAdmin} onChange={(e) => up(tier, "insight", e.target.value)} />
                    </div>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      )}

      {tab === "versions" && (
        <div className="card">
          <table className="tbl">
            <thead><tr><th>Version</th><th>Note</th><th>Saved by</th><th>When</th><th></th></tr></thead>
            <tbody>
              {versions.map((v) => (
                <tr key={v.version}>
                  <td className="num">v{v.version}{v.version === doc.version ? " (live)" : ""}</td>
                  <td>{v.note}</td>
                  <td className="tiny">{v.created_by}</td>
                  <td className="tiny">{new Date(v.created_at).toLocaleString()}</td>
                  <td>
                    <button className="btn sm ghost" onClick={() => load(v.version)}>View</button>{" "}
                    {isAdmin && v.version !== doc.version && (
                      <button className="btn sm ghost" onClick={() => { load(v.version); setMsg("Loaded into the editor — edit anything, then Save as new version to restore it."); setTab("questions"); }}>
                        Restore
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="tiny" style={{ marginTop: 10 }}>
            Assessments pin the version they started with, so historical scores stay valid after edits.
          </p>
        </div>
      )}
    </div>
  );
}

"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Answers, BankDoc, Selection } from "@/lib/engine/types";

/* deterministic per-question display order (anti-straight-lining), same as prototype */
function perm(id: string, n: number): number[] {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const a = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) {
    h = (h * 1664525 + 1013904223) >>> 0;
    const j = h % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

type Loaded = {
  token: string;
  status: string;
  bank: BankDoc;
  selection: Selection;
  answers: Answers;
  profile: any;
};

/* mirrors in the elevator: staged microcopy for the finish ride —
   narrates what the server is actually doing while the AI works */
const FINISH_STAGES = [
  "Saving your final answers…",
  "Scoring seven business areas…",
  "Detecting your decision style…",
  "Building your priorities…",
  "Preparing your results…",
];

export default function Assess() {
  const [data, setData] = useState<Loaded | null>(null);
  const [sec, setSec] = useState(0);
  const [err, setErr] = useState("");
  const [saveState, setSaveState] = useState<"saved" | "saving" | "idle">("idle");
  const [finishing, setFinishing] = useState(false); // full-screen finish ride (blocks double-submit)
  const [stage, setStage] = useState(0);
  const [finishErr, setFinishErr] = useState("");
  const [extra, setExtra] = useState<string[]>([]); // injected follow-ups per dim-section
  const answersRef = useRef<Answers>({});
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /* ---- load / resume ---- */
  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("token") || localStorage.getItem("pulse_token");
    if (!token) { window.location.href = "/start"; return; }
    fetch(`/api/assessments/${token}`)
      .then(async (r) => {
        if (!r.ok) throw new Error("This assessment link is no longer valid.");
        const d = await r.json();
        if (d.status === "completed") { window.location.href = `/results/${token}`; return; }
        answersRef.current = d.answers || {};
        setData(d);
        const saved = Number(localStorage.getItem("pulse_sec") || 0);
        setSec(Number.isFinite(saved) ? saved : 0);
      })
      .catch((e) => setErr(e.message));
  }, []);

  /* stage ticker while finishing — each line lands every ~850ms so the
     wait reads as progress instead of a dead spinner */
  useEffect(() => {
    if (!finishing) return;
    setStage(0);
    const t = setInterval(() => setStage((s) => Math.min(s + 1, FINISH_STAGES.length - 1)), 850);
    return () => clearInterval(t);
  }, [finishing]);

  const answers = data?.answers || {};

  /* recompute injected follow-ups whenever answers change */
  useEffect(() => {
    if (!data) return;
    const out: string[] = [];
    for (const f of data.selection.followups || []) {
      const a = answersRef.current[f.if.q];
      if (!a || a.p == null) continue;
      const hit = f.if.lte != null ? a.p <= f.if.lte : f.if.eq != null ? a.p === f.if.eq : false;
      if (hit && !out.includes(f.then)) out.push(f.then);
    }
    setExtra(out);
  }, [data, answers]);

  const persist = useCallback((next: Answers) => {
    answersRef.current = next;
    setSaveState("saving");
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      try {
        await fetch(`/api/assessments/${data!.token}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ answers: answersRef.current }),
        });
        setSaveState("saved");
      } catch { setSaveState("idle"); }
    }, 500);
  }, [data]);

  const answer = (qid: string, p: number, ev?: string) => {
    if (!data) return;
    const prev = answersRef.current[qid] || {};
    const next = { ...answersRef.current, [qid]: { ...prev, p, ...(ev ? { ev } : prev.ev ? { ev: prev.ev } : {}) } };
    persist(next);
    // force re-render with fresh answers object
    setData({ ...data, answers: next });
  };
  const setEv = (qid: string, ev: string) => {
    if (!data) return;
    const prev = answersRef.current[qid] || { p: null };
    const next = { ...answersRef.current, [qid]: { ...prev, ev } };
    persist(next);
    setData({ ...data, answers: next });
  };

  /* ---- section question lists (base + injected follow-ups for that dim) ---- */
  const sectionQuestions = useMemo(() => {
    if (!data) return [];
    const s = data.selection.sections[sec];
    if (!s) return [];
    const qById = new Map(data.bank.questions.map((q) => [q.id, q]));
    const list = [...s.questions];
    for (const fid of extra) {
      const fq = qById.get(fid);
      if (fq && fq.dim === s.dim && !list.includes(fid)) list.push(fid);
    }
    return list.map((id) => qById.get(id)!).filter(Boolean);
  }, [data, sec, extra]);

  if (err) {
    return (
      <div className="wrap" style={{ paddingTop: 60, maxWidth: 560 }}>
        <div className="card center">
          <h3>Link problem</h3>
          <p className="small muted">{err}</p>
          <a className="btn gold" href="/start">Start a new health check</a>
        </div>
      </div>
    );
  }
  if (!data) return <div className="wrap loading">Loading your questions…</div>;

  const sections = data.selection.sections;
  const s = sections[sec];
  const dim = data.bank.dimensions.find((d) => d.id === s?.dim);
  const allShown = sections.flatMap((x, i) =>
    i === sec ? sectionQuestions.map((q) => q.id) : x.questions
  );
  const answeredCount = allShown.filter((id) => answers[id]?.p != null).length;
  const totalActive = sections.reduce((a, x, i) => a + (i === sec ? sectionQuestions.length : x.questions.length), 0);
  const progress = Math.round((answeredCount / Math.max(totalActive, 1)) * 100);
  const allAnswered = sectionQuestions.every((q) => answers[q.id]?.p != null);
  const isLast = sec === sections.length - 1;

  const back = () => {
    if (sec === 0) { window.location.href = "/start"; return; }
    const n = sec - 1;
    setSec(n);
    localStorage.setItem("pulse_sec", String(n));
    window.scrollTo({ top: 0 });
  };
  const next = async () => {
    if (!allAnswered || finishing || saveState === "saving") return; // no double-submit: a second complete() would race the first
    if (isLast) {
      setFinishErr("");
      setFinishing(true); // instant takeover: overlay blocks every click under it
      setSaveState("saving");
      try {
        await fetch(`/api/assessments/${data.token}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ answers: answersRef.current }),
        });
        const res = await fetch(`/api/assessments/${data.token}/complete`, { method: "POST" });
        const out = await res.json();
        if (!res.ok) {
          setFinishing(false);
          setSaveState("saved");
          setFinishErr(out.error || "Could not finish.");
          return;
        }
        localStorage.setItem("pulse_done", "1");
        // overlay stays up until the results page paints — no flicker, no dead frame
        window.location.href = `/results/${data.token}`;
      } catch {
        setFinishing(false);
        setSaveState("saved");
        setFinishErr("Network problem — your answers are saved.");
      }
      return;
    }
    const n = sec + 1;
    setSec(n);
    localStorage.setItem("pulse_sec", String(n));
    window.scrollTo({ top: 0 });
  };

  const followupFor = (qid: string) => (data.selection.followups || []).find((f) => f.then === qid);

  return (
    <div className="wrap" style={{ paddingTop: 26, maxWidth: 760 }}>
      <div className="progress-head">
        <div>
          <span className="dim-tag" style={{ display: "inline-block", fontSize: ".68rem", fontWeight: 700, letterSpacing: ".12em", textTransform: "uppercase", color: "var(--cream)", background: "var(--brown)", padding: "4px 10px", borderRadius: 6 }}>
            Section {sec + 1} of {sections.length} · {dim?.name}
          </span>
        </div>
        <span className="progress-txt">
          {answeredCount}/{totalActive} answered · {saveState === "saving" ? "saving…" : saveState === "saved" ? "✓ saved" : ""}
        </span>
      </div>
      <div className="bar" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
        <i style={{ width: `${progress}%` }} />
      </div>

      {dim && (
        <div className="sec-head">
          <h2 style={{ marginBottom: 4 }}>{dim.name}</h2>
          <p className="small muted" style={{ margin: 0 }}>{dim.blurb}</p>
        </div>
      )}

      {sectionQuestions.map((q) => {
        const a = answers[q.id] || {};
        const order = perm(q.id, q.options.length);
        const fu = followupFor(q.id);
        const isInjected = !!fu;
        return (
          <div className="q-card" key={q.id}>
            {isInjected && <span className="followup-badge">Follow-up</span>}
            {isInjected && <p className="because">{fu!.because}</p>}
            <p className="q-text">{q.q}</p>
            {q.tip && <p className="q-tip">{q.tip}</p>}
            <div className="opts" role="radiogroup" aria-label={q.q}>
              {order.map((oi) => {
                const opt = q.options[oi];
                const sel = a.p === opt.p;
                return (
                  <button key={oi} className={`opt ${sel ? "sel" : ""}`} role="radio" aria-checked={sel}
                    onClick={() => answer(q.id, opt.p)}>
                    <span className="dot" />
                    <span>{opt.t}</span>
                  </button>
                );
              })}
            </div>
            {a.p != null && a.p >= 3 && (
              <div className="ev-row">
                <span className="lbl">How do you know?</span>
                {[["rec", "I can show a record"], ["see", "I see it myself"], ["bel", "I believe so / was told"]].map(([k, t]) => (
                  <button key={k} className={`ev ${a.ev === k ? "on" : ""}`} onClick={() => setEv(q.id, k)}>{t}</button>
                ))}
              </div>
            )}
          </div>
        );
      })}

      <div className="nav-btns">
        <button className="btn ghost" onClick={back}>← Back</button>
        <button className="btn gold" onClick={next} disabled={!allAnswered || finishing || saveState === "saving"}>
          {isLast ? (finishing ? "Finishing…" : "See my results →") : "Next section →"}
        </button>
      </div>
      {!allAnswered && <p className="tiny center" style={{ marginTop: 10 }}>Answer every question in this section to continue.</p>}
      {finishErr && (
        <p className="tiny center" style={{ marginTop: 10, color: "#9B2C1F", fontWeight: 600 }}>
          {finishErr} — your answers are saved; click “See my results →” to try again.
        </p>
      )}

      <div className="card tight" style={{ marginTop: 26, background: "transparent", borderStyle: "dashed", boxShadow: "none" }}>
        <p className="tiny" style={{ margin: 0 }}>
          <b>Your progress is saved automatically.</b> Bookmark this page or keep your private link —
          you can close it and come back without losing answers.
          {data.selection.skipped.length > 0 && (
            <> Not applicable to your business (skipped): {data.selection.skipped.map((x) => x.id).join(", ")}.</>
          )}
        </p>
      </div>

      {/* finish overlay — mirrors in the elevator: instant feedback,
          physically blocks double-clicks, narrates the wait */}
      {finishing && (
        <div className="finish-overlay" role="status" aria-live="polite">
          <div className="finish-card">
            <svg className="pulse-ecg" viewBox="0 0 300 80" aria-hidden="true">
              <path className="ecg-base" d="M0 40 H78 l8 -26 l10 52 l10 -26 h16 l7 -14 l9 28 l7 -14 H210 l8 10 l9 -20 l8 10 H300" />
              <path className="ecg-run" d="M0 40 H78 l8 -26 l10 52 l10 -26 h16 l7 -14 l9 28 l7 -14 H210 l8 10 l9 -20 l8 10 H300" />
            </svg>
            <p className="finish-msg" key={stage}>{FINISH_STAGES[stage]}</p>
            <div className="finish-bar"><i /></div>
            <p className="tiny" style={{ margin: 0 }}>
              Your answers are saved — just a few seconds.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

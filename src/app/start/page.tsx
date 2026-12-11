"use client";

import { useEffect, useMemo, useState } from "react";
import type { Profile } from "@/lib/engine/types";

const ROLES = ["Founder / CEO", "Finance Manager", "Operations Lead / Admin", "HR Officer", "Other"];
const SIZES = ["Just me", "1–9 employees (micro)", "10–49 employees (small)", "50–199 employees (medium)", "200+"];
const AGES = ["Startup (<2 yrs)", "2–5 years", "5+ years"];
const STATES = ["FCT — Abuja", "Lagos", "Kano", "Rivers", "Oyo", "Enugu", "Kaduna", "Other Nigeria", "Outside Nigeria"];
const REGISTERED = ["Registered & current", "Registered, but behind on filings", "Not registered yet", "I don't know"];
const TURNOVER = ["Under ₦3m a year", "₦3m – ₦25m a year", "₦25m – ₦100m a year", "₦100m – ₦1bn a year", "Above ₦1bn a year", "Prefer not to say"];
const RECORDS = ["Actual — prepared accounts", "Estimated", "Unavailable"];

const OBLIGATIONS: Record<string, string[]> = {
  "Agriculture & agro-processing": ["CAC registration", "NAFDAC (where you process food)", "SON standards", "Land or lease documentation"],
  "Construction & interiors": ["CAC registration", "COREN / NIQS practitioner licence", "Tax clearance certificate", "Insurance (contract works)"],
  "Education & training": ["CAC registration", "Ministry of Education approval", "Staff teaching licences", "Fire & safety certificate"],
  "Fashion & apparel": ["CAC registration", "SON standards (where applicable)", "Trademark of the brand name"],
  "Financial services": ["CAC registration", "CBN / SEC licence (where applicable)", "AML/CFT policy", "NDPA data-protection registration"],
  "Food & beverage": ["CAC registration", "NAFDAC licence", "SON standards", "Fire safety certificate"],
  "Healthcare & pharmacy": ["CAC registration", "NAFDAC / PCN licence", "Staff professional licences", "Medical waste compliance"],
  "Manufacturing": ["CAC registration", "SON standards", "NAFDAC (where applicable)", "Environmental permit (where applicable)"],
  "Professional services": ["CAC registration", "Tax clearance certificate", "Professional body licence", "NDPA data-protection registration"],
  "Real estate": ["CAC registration", "Land title verification", "Tax clearance certificate", "Insurance"],
  "Retail & distribution": ["CAC registration", "Tax clearance certificate", "SON standards (imported goods)", "Supplier contracts"],
  "Technology & SaaS": ["CAC registration", "NDPA data-protection registration", "Terms of service & privacy policy", "Cyber insurance (optional)"],
  "Transport & logistics": ["CAC registration", "FRSC / roadworthiness", "Insurance (fleet)", "Driver documentation"],
  "Other": ["CAC registration", "Tax clearance certificate"],
};
const SECTORS = Object.keys(OBLIGATIONS);

function turnoverSuggest(size: string): number | null {
  const map: Record<string, number> = { "Just me": 0, "1–9 employees (micro)": 1, "10–49 employees (small)": 2, "50–199 employees (medium)": 3, "200+": 4 };
  return size in map ? map[size] : null;
}
function recordsSuggest(size: string, years: string): number {
  if (size === "50–199 employees (medium)" || size === "200+") return 0;
  if (years === "5+ years" && size !== "Just me") return 0;
  return 1;
}

export default function Start() {
  const [f, setF] = useState<Profile>({
    name: "", business: "", email: "", phone: "", role: ROLES[0], sector: "",
    employees: "", years: "", state: STATES[0], registered: "", turnover: "",
    records: "", branches: undefined, obligations: [], consent: false,
  });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [resume, setResume] = useState<{ token: string; pct: number } | null>(null);
  const set = (k: keyof Profile, v: any) => setF((s) => ({ ...s, [k]: v }));

  /* resume detection */
  useEffect(() => {
    const t = localStorage.getItem("pulse_token");
    if (!t) return;
    fetch(`/api/assessments/${t}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && d.status === "in_progress") {
          const total = d.selection?.expectedCount || 1;
          const done = Object.keys(d.answers || {}).length;
          setResume({ token: t, pct: Math.round((done / total) * 100) });
        }
      })
      .catch(() => {});
  }, []);

  const obligations = f.sector ? OBLIGATIONS[f.sector] : [];
  const tSug = f.employees ? turnoverSuggest(f.employees) : null;
  const rSug = f.employees && f.years ? recordsSuggest(f.employees, f.years) : null;

  const applyTurnover = () => { if (tSug != null) set("turnover", TURNOVER[tSug]); };
  const applyRecords = () => { if (rSug != null) set("records", RECORDS[rSug]); };

  const toggleObligation = (o: string) => {
    const cur = f.obligations || [];
    set("obligations", cur.includes(o) ? cur.filter((x) => x !== o) : [...cur, o]);
  };

  const submit = async () => {
    setErr("");
    if (!f.name?.trim()) return setErr("Please enter your full name.");
    if (!f.business?.trim()) return setErr("Please enter your business name.");
    if (!f.email?.trim()) return setErr("Please enter your email (used only for your results and if you ask us to contact you).");
    if (!f.sector) return setErr("Please choose your industry.");
    if (!f.employees) return setErr("Please choose your business size.");
    if (!f.years) return setErr("Please choose how long you've been operating.");
    if (!f.registered) return setErr("Please tell us your registration status.");
    if (!f.consent) return setErr("Please agree to the privacy notice to continue.");
    setBusy(true);
    try {
      let source = "direct";
      try { source = new URLSearchParams(window.location.search).get("source") || localStorage.getItem("pulse_source") || "direct"; } catch {}
      const res = await fetch("/api/assessments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile: f, source }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Something went wrong.");
      localStorage.setItem("pulse_token", data.token);
      localStorage.setItem("pulse_sec", "0");
      window.location.href = `/assess?token=${data.token}`;
    } catch (e: any) {
      setErr(e.message || "Something went wrong. Please try again.");
      setBusy(false);
    }
  };

  return (
    <div className="wrap" style={{ paddingTop: 34, maxWidth: 720 }}>
      <p className="eyebrow">Step 1 of 3 · About your business</p>
      <h1>Tell us about the business</h1>
      <p className="lead small">
        These answers shape which questions you get — and let the system pre-fill what it can.
        Nothing here is scored.
      </p>

      {resume && (
        <div className="suggest" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <span><b>Welcome back.</b> You are {resume.pct}% through your health check.</span>
          <button className="btn sm gold" onClick={() => (window.location.href = `/assess?token=${resume.token}`)}>Resume →</button>
        </div>
      )}

      <div className="card">
        <div className="grid2">
          <div className="field"><label className="f">Your full name <span className="req">*</span></label>
            <input type="text" value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Adaeze Okonkwo" /></div>
          <div className="field"><label className="f">Business name <span className="req">*</span></label>
            <input type="text" value={f.business} onChange={(e) => set("business", e.target.value)} placeholder="e.g. Zuri Interiors Ltd" /></div>
          <div className="field"><label className="f">Email <span className="req">*</span></label>
            <input type="email" value={f.email} onChange={(e) => set("email", e.target.value)} placeholder="you@business.com" /></div>
          <div className="field"><label className="f">Phone / WhatsApp <span className="opt-tag">optional</span></label>
            <input type="tel" value={f.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+234 ..." /></div>
        </div>

        <div className="grid2">
          <div className="field"><label className="f">Your role</label>
            <select value={f.role} onChange={(e) => set("role", e.target.value)}>
              {ROLES.map((r) => <option key={r}>{r}</option>)}
            </select></div>
          <div className="field"><label className="f">State / location</label>
            <select value={f.state} onChange={(e) => set("state", e.target.value)}>
              {STATES.map((r) => <option key={r}>{r}</option>)}
            </select></div>
          <div className="field"><label className="f">Industry <span className="req">*</span></label>
            <select value={f.sector} onChange={(e) => { set("sector", e.target.value); set("obligations", []); }}>
              <option value="">Choose your industry…</option>
              {SECTORS.map((r) => <option key={r}>{r}</option>)}
            </select></div>
          <div className="field"><label className="f">Number of employees <span className="req">*</span></label>
            <select value={f.employees} onChange={(e) => set("employees", e.target.value)}>
              <option value="">Choose size…</option>
              {SIZES.map((r) => <option key={r}>{r}</option>)}
            </select></div>
          <div className="field"><label className="f">Years in operation <span className="req">*</span></label>
            <select value={f.years} onChange={(e) => set("years", e.target.value)}>
              <option value="">Choose…</option>
              {AGES.map((r) => <option key={r}>{r}</option>)}
            </select></div>
          <div className="field"><label className="f">CAC registration status <span className="req">*</span></label>
            <select value={f.registered} onChange={(e) => set("registered", e.target.value)}>
              <option value="">Choose…</option>
              {REGISTERED.map((r) => <option key={r}>{r}</option>)}
            </select></div>
        </div>

        {/* ---- smart prefill block ---- */}
        {f.employees && (
          <div className="suggest">
            <div style={{ marginBottom: 8 }}>
              <b>Smart pre-fill.</b> Based on a {f.employees.toLowerCase()}{f.sector ? ` ${f.sector.toLowerCase()} business` : ""}, we suggest:
            </div>
            <div className="row" style={{ gap: 16 }}>
              <span>
                Annual turnover:{" "}
                <b>{f.turnover || (tSug != null ? TURNOVER[tSug] : "—")}</b>{" "}
                {!f.turnover && tSug != null && (
                  <button className="ev on" style={{ marginLeft: 6 }} onClick={applyTurnover}>✓ Use this</button>
                )}
              </span>
              <span>
                Financial records:{" "}
                <b>{f.records || (rSug != null ? RECORDS[rSug] : "—")}</b>{" "}
                {!f.records && rSug != null && (
                  <button className="ev on" style={{ marginLeft: 6 }} onClick={applyRecords}>✓ Use this</button>
                )}
              </span>
            </div>
            <div className="hint" style={{ marginTop: 6 }}>Confirm or change these — they only shape your report, they are not scored.</div>
          </div>
        )}

        {f.turnover && (
          <div className="field"><label className="f">Annual turnover</label>
            <select value={f.turnover} onChange={(e) => set("turnover", e.target.value)}>
              {TURNOVER.map((r) => <option key={r}>{r}</option>)}
            </select></div>
        )}
        {f.records && (
          <div className="field"><label className="f">Financial records</label>
            <select value={f.records} onChange={(e) => set("records", e.target.value)}>
              {RECORDS.map((r) => <option key={r}>{r}</option>)}
            </select></div>
        )}
        {f.sector && (
          <div className="field">
            <label className="f">Licences &amp; obligations usually needed in {f.sector} <span className="opt-tag">tick the ones you have</span></label>
            <div className="chips">
              {obligations.map((o) => (
                <span key={o} className={`chip ${(f.obligations || []).includes(o) ? "on" : ""}`} onClick={() => toggleObligation(o)} role="checkbox" aria-checked={(f.obligations || []).includes(o)} tabIndex={0}
                  onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); toggleObligation(o); } }}>
                  {(f.obligations || []).includes(o) ? "✓ " : ""}{o}
                </span>
              ))}
            </div>
            <div className="hint">Used only in your report and recommendations — never scored.</div>
          </div>
        )}

        <div className="field"><label className="f">Number of locations / branches</label>
          <input type="number" min={0} max={999} value={f.branches ?? 1} onChange={(e) => set("branches", Number(e.target.value))} style={{ maxWidth: 160 }} />
        </div>

        <label className="check" style={{ marginTop: 6 }}>
          <input type="checkbox" checked={!!f.consent} onChange={(e) => set("consent", e.target.checked)} />
          <span>
            I agree that GMPC may process my answers to produce my health-check result, per the{" "}
            <a href="/privacy" target="_blank">privacy notice</a>. I understand the result is indicative,
            not a professional diagnosis. <span className="req">*</span>
          </span>
        </label>

        {err && <p className="err" role="alert">{err}</p>}

        <div className="row" style={{ marginTop: 18 }}>
          <button className="btn gold lg" onClick={submit} disabled={busy}>
            {busy ? "Preparing your questions…" : "Continue to the health check →"}
          </button>
          <span className="tiny">About 8 minutes · you can stop and resume</span>
        </div>
      </div>
    </div>
  );
}

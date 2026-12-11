"use client";

import { useState } from "react";

export default function ConsultForm({ token, score }: { token: string; score: number | null }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState("");
  const [f, setF] = useState({ name: "", email: "", phone: "", topic: "Discuss my results", when: "This week" });

  const submit = async () => {
    setErr("");
    if (!f.name.trim() || !f.email.trim()) { setErr("Name and email are required."); return; }
    setBusy(true);
    try {
      const res = await fetch("/api/consult", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, ...f }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Something went wrong.");
      setDone(true);
    } catch (e: any) { setErr(e.message); }
    setBusy(false);
  };

  if (done) {
    return (
      <div className="suggest" style={{ textAlign: "left" }}>
        <b>✓ Request received.</b> A GMPC consultant will reach out to you within one business day
        to discuss your score of {score ?? "—"} and what to fix first.
      </div>
    );
  }

  if (!open) {
    return (
      <button className="btn gold lg" onClick={() => setOpen(true)}>
        Talk to a GMPC consultant →
      </button>
    );
  }

  return (
    <div className="card tight" style={{ marginTop: 4 }}>
      <h3 style={{ marginTop: 0 }}>Request a conversation</h3>
      <p className="tiny">Tell us how to reach you. No payment, no obligation.</p>
      <div className="grid2">
        <div className="field"><label className="f">Full name *</label>
          <input type="text" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Your name" /></div>
        <div className="field"><label className="f">Email *</label>
          <input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="you@business.com" /></div>
        <div className="field"><label className="f">Phone / WhatsApp</label>
          <input type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="+234 ..." /></div>
        <div className="field"><label className="f">Preferred time</label>
          <select value={f.when} onChange={(e) => setF({ ...f, when: e.target.value })}>
            <option>This week</option><option>Next week</option>
            <option>Weekdays, mornings</option><option>Weekdays, afternoons</option>
          </select></div>
      </div>
      <div className="field"><label className="f">What do you want to discuss?</label>
        <select value={f.topic} onChange={(e) => setF({ ...f, topic: e.target.value })}>
          <option>Discuss my results</option>
          <option>Cash flow &amp; finance</option>
          <option>Compliance &amp; registrations</option>
          <option>Growth &amp; strategy</option>
          <option>Operations &amp; digital tools</option>
          <option>Something else</option>
        </select></div>
      {err && <p className="err">{err}</p>}
      <div className="row">
        <button className="btn gold" onClick={submit} disabled={busy}>{busy ? "Sending…" : "Send request"}</button>
        <button className="btn ghost" onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </div>
  );
}

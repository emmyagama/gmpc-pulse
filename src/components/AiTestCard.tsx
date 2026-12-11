"use client";

import { useState } from "react";

export default function AiTestCard() {
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState<{ ok: boolean; text: string } | null>(null);

  const test = async () => {
    setBusy(true); setOut(null);
    try {
      const res = await fetch("/api/admin/ai-test", { method: "POST" });
      const d = await res.json();
      if (d.ok) setOut({ ok: true, text: `✓ Connected — model ${d.model} replied in ${d.ms}ms${d.note || ""}: “${d.sample}…”` });
      else setOut({ ok: false, text: d.error || d.error?.error || "Test failed." });
    } catch (e: any) { setOut({ ok: false, text: String(e.message || e) }); }
    setBusy(false);
  };

  return (
    <div className="card tight" style={{ marginTop: 16 }}>
      <p className="eyebrow" style={{ marginBottom: 8 }}>AI result polish (Google AI Studio)</p>
      <p className="tiny" style={{ marginTop: 0 }}>
        Optional: rewrites each results intro for the reader&rsquo;s industry and profile.
        Scores are never affected. Model chain: <b>gemini-3.6-flash → gemini-3.1-flash-lite</b>
        (3.8 dropped: it congested on free tier while 3.6 answered) —
        busy models (HTTP 503/429) pass straight to the next model (each attempt waits up to ~4s);
        if all are busy, results use the built-in wording (step capped at ~8s). On failure it
        prints a connectivity probe (dns → Gemini API → general internet) so every error
        self-diagnoses — a green probe with a failing chain means Google-side load, not your setup.
      </p>
      <div className="row">
        <button className="btn sm gold" onClick={test} disabled={busy}>
          {busy ? "Calling Google…" : "Test connection"}
        </button>
        {out && (
          <span className="small" style={{ color: out.ok ? "var(--green)" : "var(--red)", fontWeight: 600, flex: 1 }}>
            {out.text}
          </span>
        )}
      </div>
    </div>
  );
}

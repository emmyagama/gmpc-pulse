"use client";

import { useEffect } from "react";

function source(): string {
  try {
    const p = new URLSearchParams(window.location.search);
    return p.get("utm_source") || p.get("ref") || "direct";
  } catch { return "direct"; }
}

export default function Landing() {
  useEffect(() => {
    const s = source();
    try { localStorage.setItem("pulse_source", s); } catch {}
    fetch(`/api/track?source=${encodeURIComponent(s)}`).catch(() => {});
  }, []);

  const start = () => {
    window.location.href = `/start?source=${encodeURIComponent(source())}`;
  };

  return (
    <>
      <div className="wrap hero">
        <div className="pill">Free · Private · <b>About 8 minutes</b></div>
        <h1>
          How healthy is your<br />
          business, really?
        </h1>
        <p className="lead" style={{ maxWidth: 640 }}>
          GMPC PULSE is a short, friendly health check for Nigerian and West African businesses.
          Answer plain questions about how you run things — get an instant score, the areas most
          likely to hurt you, and clear first steps. No jargon. No cost.
        </p>
        <div className="hero-cta">
          <button className="btn lg gold" onClick={start}>Start my free health check →</button>
          <a className="btn lg ghost" href="#how">See how it works</a>
        </div>
        <div className="trust">
          <span>✓ Your answers are private</span>
          <span>✓ Instant score &amp; report</span>
          <span>✓ Built on GMPC's consulting methodology</span>
        </div>
      </div>

      <div className="wrap" id="how" style={{ paddingTop: 18 }}>
        <p className="eyebrow">How it works</p>
        <div className="steps">
          <div className="step">
            <h3>Tell us about the business</h3>
            <p>Industry, size, age — the system adapts the questions to your situation and pre-fills what it can.</p>
          </div>
          <div className="step">
            <h3>Answer honest questions</h3>
            <p>Short sections across seven areas: strategy, people, operations, finance, customers, compliance and growth. Follow-up questions appear based on your answers.</p>
          </div>
          <div className="step">
            <h3>Get your score &amp; plan</h3>
            <p>An instant 0–100 score with bands, a radar of strengths and weaknesses, your top three priorities, and specific actions.</p>
          </div>
        </div>
      </div>

      <div className="wrap" style={{ paddingTop: 34 }}>
        <div className="card grid2" style={{ alignItems: "center" }}>
          <div>
            <p className="eyebrow">What you get</p>
            <h2>A readout you can act on this week</h2>
            <p className="small muted">
              Every result comes with a downloadable report you can share with your team, plus a direct
              line to a GMPC consultant if you want to go deeper. Your answers stay yours — we only use
              them to produce your result and, if you ask, to contact you.
            </p>
            <div className="row" style={{ marginTop: 8 }}>
              <span className="tag">7 health dimensions</span>
              <span className="tag">Instant PDF-ready report</span>
              <span className="tag">Priority actions</span>
            </div>
          </div>
          <div style={{ background: "var(--cream-deep)", borderRadius: 12, padding: 22, border: "1px solid var(--sand)" }}>
            <p className="tiny" style={{ margin: "0 0 6px", fontWeight: 700, letterSpacing: ".1em" }}>SAMPLE READINESS SCORE</p>
            <div className="serif" style={{ fontSize: "3.2rem", fontWeight: 700, color: "var(--brown)", lineHeight: 1 }}>58<span style={{ fontSize: ".4em", color: "var(--brown-mute)" }}>/100</span></div>
            <span className="band-pill" style={{ background: "#B7761B" }}>Developing</span>
            <p className="small" style={{ marginTop: 12, marginBottom: 0, color: "var(--brown-soft)" }}>
              “The basics are forming. Systemise them before you try to scale.” — plus your top three
              priority areas and what to do about each.
            </p>
          </div>
        </div>
      </div>

      <div className="wrap center" style={{ padding: "34px 20px 10px" }}>
        <p className="eyebrow">Ready?</p>
        <h2>Take your business's pulse</h2>
        <button className="btn lg gold" onClick={start}>Start my free health check →</button>
        <p className="tiny" style={{ marginTop: 14 }}>
          No account needed. You can stop and resume with your private link.
        </p>
      </div>
    </>
  );
}

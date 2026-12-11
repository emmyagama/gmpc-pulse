import { notFound } from "next/navigation";
import { q1, getBank } from "@/lib/db";
import { scoreAssessment } from "@/lib/engine/scoring";
import { detectPersona } from "@/lib/engine/persona";
import { buildRecommendations, topPriorities, personaHint } from "@/lib/engine/recommend";
import { ScoreRing, Radar, DimBars, tintFor } from "@/components/charts";
import ConsultForm from "@/components/ConsultForm";
import PrintButton from "@/components/PrintButton";
import RegenerateNote from "@/components/RegenerateNote";

export const dynamic = "force-dynamic";

function parse(v: any) { return typeof v === "string" ? JSON.parse(v) : v; }

export default async function Results({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const row = await q1("SELECT * FROM assessments WHERE token = $1", [token]);
  if (!row) notFound();
  if (row.status !== "completed") {
    // in progress → send them back to the quiz
    return (
      <div className="wrap" style={{ paddingTop: 60, maxWidth: 560 }}>
        <div className="card center">
          <h3>Your results aren't ready yet</h3>
          <p className="small muted">You still have questions to answer.</p>
          <a className="btn gold" href={`/assess?token=${token}`}>Continue the health check →</a>
        </div>
      </div>
    );
  }

  const bank = await getBank(row.bank_version);
  const answers = parse(row.answers) || {};
  const selection = parse(row.selection);
  const profile = parse(row.profile) || {};
  const scores = row.scores ? parse(row.scores) : scoreAssessment(answers, selection, bank);
  const persona = row.persona ? parse(row.persona) : detectPersona(scores, answers, bank);
  const polish = row.polish ? parse(row.polish) : null;
  const recs = buildRecommendations(scores, persona, bank);
  const tops = topPriorities(scores, 3);
  const personaCopy = (bank.personas as any)[persona.key];
  const band = scores.band;
  const overall = scores.overall ?? 0;

  const waText = encodeURIComponent(
    `Hello GMPC, I just took the PULSE business health check and scored ${overall}/100 (${band?.label}). ` +
    `My priority areas: ${tops.map((t) => t.short).join(", ")}. I'd like to discuss the results.`
  );
  const waNumber = (process.env.WHATSAPP_NUMBER || "+2348000000000").replace(/[^0-9]/g, "");

  return (
    <div className="wrap" style={{ paddingTop: 30, maxWidth: 900 }}>
      <p className="eyebrow">Your results · {profile.business || "Your business"}</p>

      {/* ---- hero score ---- */}
      <div className="card">
        <div className="score-hero">
          <div className="center">
            <ScoreRing score={overall} tint={tintFor(overall)} size={230} />
            {band && <div><span className="band-pill" style={{ background: band.tint }}>{band.label}</span></div>}
          </div>
          <div>
            <h1 style={{ marginBottom: 8 }}>Your business's pulse</h1>
            <p className="lead" style={{ marginBottom: 12 }}>
              {band?.note}
            </p>
            {scores.kp != null && (
              <p className="small" style={{ color: "var(--brown-soft)" }}>
                <b>Key-practice index: {scores.kp}/100</b> — how you score on the handful of habits
                that predict survival most strongly.
              </p>
            )}
            {polish?.text && <p className="advisor-note">{polish.text}</p>}
            <div className="row" style={{ marginTop: 14 }}>
              <a className="btn ghost sm" href={`/report/${token}`} target="_blank">Open printable report</a>
              <PrintButton />
              {polish?.text && <RegenerateNote token={token} />}
              <a className="btn ghost sm" href="/start">Retake later</a>
            </div>
          </div>
        </div>
      </div>

      {/* ---- radar + bars ---- */}
      <div className="grid2">
        <div className="card">
          <h3>Shape of the business</h3>
          <Radar dims={scores.dims.map((d: any) => ({ short: d.short, pct: d.pct }))} />
        </div>
        <div className="card">
          <h3>Scores by area</h3>
          <DimBars dims={scores.dims.map((d: any) => ({ name: d.name, pct: d.pct, tint: tintFor(d.pct) }))} />
          <div className="row" style={{ marginTop: 14, gap: 14 }} >
            {bank.bands.map((b) => (
              <span key={b.key} className="tiny" style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
                <i style={{ width: 10, height: 10, borderRadius: 3, background: b.tint, display: "inline-block" }} />
                {b.min}–{b.max} {b.label}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* ---- persona ---- */}
      <div className="card persona-card">
        <div className="row between">
          <div>
            <p className="eyebrow" style={{ marginBottom: 6 }}>How you make decisions</p>
            <div className="p-name">{personaCopy.name}</div>
            <div className="tiny">{personaCopy.traits} · {persona.confidence}% confidence</div>
          </div>
          <span className="tag">{personaCopy.hook}</span>
        </div>
        <p className="p-line" style={{ marginTop: 12, marginBottom: 8 }}>{personaCopy.openLine}</p>
        {persona.evidence.length > 0 && (
          <p className="tiny" style={{ margin: 0 }}>Detected from: {persona.evidence.join(" · ")}.</p>
        )}
      </div>

      {/* ---- top 3 priorities ---- */}
      <div className="card">
        <p className="eyebrow">Your three priorities</p>
        <h2>Fix these first</h2>
        {tops.map((t, i) => {
          const rec = recs.find((r) => r.dimId === t.id);
          return (
            <div key={t.id} className="q-card prio" style={{ boxShadow: "none" }}>
              <span className="rank">{i + 1}</span>
              <div className="row" style={{ gap: 8, marginBottom: 4 }}>
                <span className="tag">{t.name}</span>
                <span className={`tier-tag tier-${rec?.tier ?? "mid"}`}>{t.pct}/100</span>
              </div>
              <h3 style={{ marginBottom: 6 }}>{rec?.title ?? t.name}</h3>
              <ul className="rec-actions">
                {(rec?.actions ?? []).map((a, ai) => <li key={ai}>{a}</li>)}
              </ul>
              {rec?.insight && <p className="tiny" style={{ marginTop: 10, fontStyle: "italic" }}>{rec.insight}</p>}
            </div>
          );
        })}
        <p className="tiny">{personaHint(persona.key)}</p>
      </div>

      {/* ---- full recommendations ---- */}
      <div className="card">
        <p className="eyebrow">All seven areas</p>
        <h2>What to do, area by area</h2>
        {recs.map((r) => (
          <div key={r.dimId} style={{ padding: "16px 0", borderBottom: "1px solid var(--line)" }}>
            <div className="row between">
              <div className="row" style={{ gap: 10 }}>
                <h3 style={{ margin: 0 }}>{r.dimName}</h3>
                <span className={`tier-tag tier-${r.tier}`}>{r.pct}/100 · {r.tier === "low" ? "Priority" : r.tier === "mid" ? "Building" : "Strong"}</span>
              </div>
              <span className="tiny">GMPC: {r.service}</span>
            </div>
            <p className="small" style={{ margin: "8px 0 0", fontWeight: 600, color: "var(--brown-soft)" }}>{r.title}</p>
            <ul className="rec-actions">{r.actions.map((a, i) => <li key={i}>{a}</li>)}</ul>
          </div>
        ))}
      </div>

      {/* ---- verify flags ---- */}
      {scores.verify.length > 0 && (
        <div className="verify-box">
          <b>A note on evidence.</b> You rated these highly — worth double-checking they're backed by
          records before you act on them:
          <ul>{scores.verify.slice(0, 5).map((v: any) => <li key={v.qid} className="small">{v.choice}</li>)}</ul>
        </div>
      )}

      {/* ---- obligations reminder ---- */}
      {Array.isArray(profile.obligations) && profile.obligations.length > 0 && (
        <div className="card tight">
          <b className="small">Your confirmed licences &amp; obligations ({profile.sector}):</b>
          <div className="chips">{profile.obligations.map((o: string) => <span key={o} className="chip on">{o}</span>)}</div>
        </div>
      )}

      {/* ---- CTA ---- */}
      <div className="card" style={{ background: "var(--brown)", color: "var(--cream)", border: 0 }}>
        <div className="grid2" style={{ alignItems: "center" }}>
          <div>
            <h2 style={{ color: "var(--cream)" }}>Want a second opinion on this?</h2>
            <p className="small" style={{ color: "rgba(255,245,231,.8)" }}>
              A GMPC consultant can walk you through the score, challenge your answers, and help you
              pick the fixes that matter this quarter.
            </p>
            <div className="row">
              <ConsultForm token={token} score={scores.overall} />
              <a className="btn wa" href={`https://wa.me/${waNumber}?text=${waText}`} target="_blank" rel="noopener">WhatsApp us</a>
            </div>
          </div>
          <div className="disclaimer-box" style={{ background: "rgba(255,245,231,.08)", borderColor: "rgba(255,245,231,.25)", color: "rgba(255,245,231,.85)" }}>
            <b style={{ color: "var(--sand)" }}>Important.</b> {bank.disclaimer}
          </div>
        </div>
      </div>

      <div className="center" style={{ padding: "10px 0 30px" }}>
        <p className="tiny">
          Score {overall}/100 · {band?.label} · assessed {new Date(row.completed_at ?? Date.now()).toLocaleDateString("en-NG", { day: "numeric", month: "long", year: "numeric" })}
          {" · "}your answers are private to you and the GMPC team.
        </p>
      </div>
    </div>
  );
}

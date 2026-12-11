import { notFound } from "next/navigation";
import { q1, getBank } from "@/lib/db";
import { scoreAssessment } from "@/lib/engine/scoring";
import { detectPersona } from "@/lib/engine/persona";
import { buildRecommendations, topPriorities } from "@/lib/engine/recommend";
import { DimBars, tintFor } from "@/components/charts";
import PrintButton from "@/components/PrintButton";

export const dynamic = "force-dynamic";

function parse(v: any) { return typeof v === "string" ? JSON.parse(v) : v; }

export default async function Report({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const row = await q1("SELECT * FROM assessments WHERE token = $1", [token]);
  if (!row || row.status !== "completed") notFound();

  const bank = await getBank(row.bank_version);
  const answers = parse(row.answers) || {};
  const selection = parse(row.selection);
  const profile = parse(row.profile) || {};
  const scores = row.scores ? parse(row.scores) : scoreAssessment(answers, selection, bank);
  const persona = row.persona ? parse(row.persona) : detectPersona(scores, answers, bank);
  const polish = row.polish ? parse(row.polish) : null;
  const recs = buildRecommendations(scores, persona, bank);
  const tops = topPriorities(scores, 3);
  const band = scores.band;
  const overall = scores.overall ?? 0;
  const date = new Date(row.completed_at ?? Date.now()).toLocaleDateString("en-NG", { day: "numeric", month: "long", year: "numeric" });
  const waNumber = (process.env.WHATSAPP_NUMBER || "+2348000000000").replace(/[^0-9]/g, "");
  const site = process.env.GMPC_WEBSITE || "https://gmpc.example";

  return (
    <div className="wrap" style={{ paddingTop: 26, maxWidth: 860 }}>
      <div className="row between no-print" style={{ marginBottom: 14 }}>
        <a className="btn ghost sm" href={`/results/${token}`}>← Back to results</a>
        <PrintButton label="Print / Save as PDF" className="btn gold sm" />
      </div>

      <div className="report-page" id="report">
        <div className="report-head">
          <div>
            <img src="/gmpc-logo.png" alt="Goldenmuv Premium Consulting Limited" style={{ height: 46, display: "block", marginBottom: 6 }} />
            <div className="tiny" style={{ letterSpacing: ".14em", textTransform: "uppercase", fontWeight: 700, color: "var(--brown)" }}>
              PULSE · Business Health Check
            </div>
          </div>
          <div className="report-meta">
            <b>{profile.business || "Business"}</b><br />
            {profile.name ? `${profile.name}` : ""}<br />
            {profile.sector} · {profile.employees}<br />
            Assessed {date}
          </div>
        </div>

        {/* score block */}
        <div className="report-sec" style={{ display: "flex", gap: 26, alignItems: "center", flexWrap: "wrap" }}>
          <div style={{ textAlign: "center" }}>
            <div className="serif" style={{ fontSize: "3.6rem", fontWeight: 700, color: "var(--brown)", lineHeight: 1 }}>
              {overall}<span style={{ fontSize: ".38em", color: "var(--brown-mute)", fontWeight: 400 }}>/100</span>
            </div>
            <span className="band-pill" style={{ background: band?.tint, fontSize: ".8rem" }}>{band?.label}</span>
          </div>
          <div style={{ flex: 1, minWidth: 260 }}>
            <p className="small" style={{ marginBottom: 6 }}><b>Overall assessment.</b> {band?.note}</p>
            {scores.kp != null && <p className="small" style={{ margin: 0 }}>Key-practice index: <b>{scores.kp}/100</b></p>}
            <p className="tiny" style={{ margin: "6px 0 0" }}>
              Profile: {(bank.personas as any)[persona.key]?.name} · {profile.state} · {profile.years} in operation
            </p>
          </div>
        </div>

        {/* AI advisor note (same text as results page; part of the printable report) */}
        {polish?.text && (
          <div className="report-sec">
            <p className="tiny" style={{ letterSpacing: ".12em", textTransform: "uppercase", fontWeight: 700, color: "var(--brown)", margin: "0 0 6px" }}>
              Advisor&rsquo;s note
            </p>
            <p className="advisor-note" style={{ margin: 0 }}>{polish.text}</p>
          </div>
        )}

        {/* dimension scores */}
        <div className="report-sec">
          <h3>Scores by area</h3>
          <DimBars dims={scores.dims.map((d: any) => ({ name: d.name, pct: d.pct, tint: tintFor(d.pct) }))} />
        </div>

        {/* priorities */}
        <div className="report-sec">
          <h3>Top three priorities</h3>
          {tops.map((t, i) => {
            const rec = recs.find((r) => r.dimId === t.id);
            return (
              <div key={t.id} style={{ marginBottom: 12 }}>
                <p className="small" style={{ margin: "0 0 4px" }}>
                  <b>{i + 1}. {rec?.title ?? t.name}</b> <span className="tiny">({t.name}: {t.pct}/100)</span>
                </p>
                <ul className="rec-actions" style={{ marginTop: 4 }}>
                  {(rec?.actions ?? []).slice(0, 2).map((a, ai) => <li key={ai} style={{ fontSize: ".86rem" }}>{a}</li>)}
                </ul>
              </div>
            );
          })}
        </div>

        {/* all areas */}
        <div className="report-sec">
          <h3>Recommended actions by area</h3>
          {recs.map((r) => (
            <div key={r.dimId} style={{ marginBottom: 12, breakInside: "avoid" }}>
              <p className="small" style={{ margin: "0 0 3px" }}>
                <b>{r.dimName}</b> <span className="tiny">· {r.pct}/100 · GMPC service: {r.service}</span>
              </p>
              <p className="tiny" style={{ margin: "0 0 4px", fontWeight: 600, color: "var(--brown-soft)" }}>{r.title}</p>
              <ul className="rec-actions">
                {r.actions.map((a, ai) => <li key={ai} style={{ fontSize: ".84rem" }}>{a}</li>)}
              </ul>
            </div>
          ))}
        </div>

        {/* obligations */}
        {Array.isArray(profile.obligations) && profile.obligations.length > 0 && (
          <div className="report-sec">
            <h3>Confirmed licences &amp; obligations</h3>
            <p className="small">{profile.obligations.join(" · ")}</p>
          </div>
        )}

        <div className="disclaimer-box report-sec">
          <b>Important.</b> {bank.disclaimer}
        </div>

        <div className="report-sec" style={{ display: "flex", justifyContent: "space-between", gap: 16, flexWrap: "wrap", borderTop: "1px solid var(--line)", paddingTop: 14 }}>
          <div className="tiny">
            <b style={{ color: "var(--brown)" }}>GMPC Advisory Desk</b><br />
            Goldenmuv Premium Consulting Limited · Abuja, Nigeria<br />
            WhatsApp: {process.env.WHATSAPP_NUMBER || "+2348000000000"} · {site}
          </div>
          <div className="tiny" style={{ textAlign: "right" }}>
            Reference: {token}<br />
            Generated {date}<br />
            <a href={`${site}`}>gmpc.example</a>
          </div>
        </div>
      </div>

      <div className="center no-print" style={{ padding: "22px 0 40px" }}>
        <a className="btn gold" href={`/results/${token}`}>See the full interactive results →</a>
      </div>
    </div>
  );
}

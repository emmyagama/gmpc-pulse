import { NextResponse } from "next/server";
import { q, q1, getBank } from "@/lib/db";
import { scoreAssessment } from "@/lib/engine/scoring";
import { detectPersona } from "@/lib/engine/persona";
import { buildRecommendations, topPriorities } from "@/lib/engine/recommend";
import { polishResults } from "@/lib/llm";

export const dynamic = "force-dynamic";

function parse(v: any) { return typeof v === "string" ? JSON.parse(v) : v; }

/* POST /api/assessments/[token]/complete — authoritative server-side scoring */
export async function POST(_req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const row = await q1(`SELECT * FROM assessments WHERE token = $1`, [token]);
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const bank = await getBank(row.bank_version);
  const answers = parse(row.answers) ?? {};
  const selection = parse(row.selection);
  if (!selection?.sections?.length) {
    return NextResponse.json({ error: "Assessment not initialised." }, { status: 400 });
  }

  // completeness: every non-follow-up question shown must be answered
  const missing: string[] = [];
  for (const s of selection.sections) {
    for (const id of s.questions) {
      if (answers[id]?.p == null) missing.push(id);
    }
  }
  if (missing.length) {
    return NextResponse.json({ error: "Please answer all questions before seeing results.", missing }, { status: 422 });
  }

  const scores = scoreAssessment(answers, selection, bank);
  if (scores.overall == null) {
    return NextResponse.json({ error: "Not enough answered questions to score." }, { status: 422 });
  }
  const persona = detectPersona(scores, answers, bank);

  // snapshot recommendations (deterministic part) so results stay stable
  const recs = buildRecommendations(scores, persona, bank);
  const tops = topPriorities(scores, 3);

  // IDEMPOTENCY: a repeated complete (double-click / retry while the AI
  // call is in flight) must never re-run side effects — and must never
  // overwrite the stored AI note with null, which is exactly what the
  // old unconditional UPDATE did on a second call.
  if (row.status === "completed") {
    return NextResponse.json({
      ok: true,
      alreadyCompleted: true,
      overall: scores.overall,
      band: scores.band,
      persona,
      priorities: tops.map((t) => ({ id: t.id, name: t.name, pct: t.pct })),
      recommendations: recs,
      polished: !!row.polish,
    });
  }

  // optional AI polish (never affects scores)
  const polish = await polishResults({
    scores, persona, profile: parse(row.profile) ?? {}, bank,
    priorities: tops.map((t) => t.short),
  });

  await q(
    `UPDATE assessments
     SET status='completed', completed_at=now(), updated_at=now(),
         scores=$2, persona=$3, polish=COALESCE($4, polish)
     WHERE token=$1`,
    [token, JSON.stringify(scores), JSON.stringify(persona),
     polish ? JSON.stringify(polish) : null]
  );
  await q("INSERT INTO events (type, token, source) VALUES ('complete',$1,$2)",
    [token, row.source ?? "direct"]);

  return NextResponse.json({
    ok: true,
    overall: scores.overall,
    band: scores.band,
    persona,
    priorities: tops.map((t) => ({ id: t.id, name: t.name, pct: t.pct })),
    recommendations: recs,
    polished: !!polish,
  });
}

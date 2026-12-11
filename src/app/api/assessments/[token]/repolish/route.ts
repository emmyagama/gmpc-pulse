import { NextResponse } from "next/server";
import { q1, getBank } from "@/lib/db";
import { scoreAssessment } from "@/lib/engine/scoring";
import { detectPersona } from "@/lib/engine/persona";
import { topPriorities } from "@/lib/engine/recommend";
import { polishResults } from "@/lib/llm";
import { rateLimit } from "@/lib/util";

export const dynamic = "force-dynamic";

function parse(v: any) { return typeof v === "string" ? JSON.parse(v) : v; }

/* POST /api/assessments/[token]/repolish — rewrite the AI advisor note
   for an already-completed result (capability = knowing the token).
   Rate-limited 5/hour per token. Never touches scores. */
export async function POST(_req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;

  if (!rateLimit(`repolish:${token}`, 5, 60 * 60 * 1000)) {
    return NextResponse.json(
      { error: "Too many regeneration attempts for this result (5 per hour). Try again later." },
      { status: 429 },
    );
  }

  const row = await q1("SELECT * FROM assessments WHERE token = $1", [token]);
  if (!row || row.status !== "completed") {
    return NextResponse.json({ error: "Result not found." }, { status: 404 });
  }

  if (!process.env.GEMINI_API_KEY?.trim()) {
    return NextResponse.json(
      { error: "AI polish is not configured on this deployment (set GEMINI_API_KEY on Vercel, then Redeploy)." },
      { status: 400 },
    );
  }

  const bank = await getBank(row.bank_version);
  const answers = parse(row.answers) || {};
  const selection = parse(row.selection);
  const profile = parse(row.profile) || {};
  const scores = row.scores ? parse(row.scores) : scoreAssessment(answers, selection, bank);
  const persona = row.persona ? parse(row.persona) : detectPersona(scores, answers, bank);
  const tops = topPriorities(scores, 3);

  const polish = await polishResults({
    scores, persona, profile, bank,
    priorities: tops.map((t) => t.short),
  });
  if (!polish) {
    return NextResponse.json(
      { error: "AI is busy or unreachable right now — wait a minute and try again. (Details are in Vercel → Logs as [llm] lines.)" },
      { status: 502 },
    );
  }

  await q1("UPDATE assessments SET polish = $2, updated_at = now() WHERE token = $1", [
    token, JSON.stringify(polish),
  ]);
  return NextResponse.json({ ok: true, text: polish.text, model: polish.model, meta: polish.meta });
}

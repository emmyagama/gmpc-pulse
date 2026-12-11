import { NextResponse } from "next/server";
import { q, q1, getBank } from "@/lib/db";
import { requireSession, audit } from "@/lib/auth";

export const dynamic = "force-dynamic";

function parse(v: any) { return typeof v === "string" ? JSON.parse(v) : v; }

const PIPELINE = ["New", "Contacted", "Consultation booked", "Consultation done", "Proposal sent", "Won", "Lost"];

/* GET /api/admin/leads/[token] — full lead detail (answers, scores, history) */
export async function GET(_req: Request, ctx: { params: Promise<{ token: string }> }) {
  const s = await requireSession(["admin", "consultant", "viewer"]);
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { token } = await ctx.params;

  const row = await q1("SELECT * FROM assessments WHERE token = $1", [token]);
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const bank = await getBank(row.bank_version);
  const answers = parse(row.answers) || {};
  const selection = parse(row.selection) || { sections: [] };

  // hydrate answered questions with their text/options
  const qById = new Map(bank.questions.map((q: any) => [q.id, q]));
  const answeredDetail = Object.entries(answers).map(([id, a]: [string, any]) => {
    const qd = qById.get(id) as any;
    if (!qd) return null;
    const opt = qd.options?.find((o: any) => o.p === a.p);
    return { id, dim: qd.dim, question: qd.q, choice: opt?.t ?? "", p: a.p, ev: a.ev ?? null, note: a.note ?? null };
  }).filter(Boolean);

  return NextResponse.json({
    token: row.token,
    status: row.status,
    profile: parse(row.profile),
    source: row.source,
    scores: row.scores ? parse(row.scores) : null,
    persona: row.persona ? parse(row.persona) : null,
    polish: row.polish ? parse(row.polish) : null,
    consult: row.consult ? parse(row.consult) : null,
    pipeline: row.pipeline,
    status_history: parse(row.status_history) || [],
    notes: row.notes || "",
    created_at: row.created_at,
    completed_at: row.completed_at,
    bankVersion: row.bank_version,
    selection: { packs: selection.packs ?? [], skipped: selection.skipped ?? [], expectedCount: selection.expectedCount },
    questions: answeredDetail,
    recommendations: null, // assembled client-side from scores + bank
    bank,
  });
}

/* PATCH /api/admin/leads/[token] — pipeline status, notes, or delete */
export async function PATCH(req: Request, ctx: { params: Promise<{ token: string }> }) {
  const s = await requireSession(["admin", "consultant"]);
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { token } = await ctx.params;
  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid body" }, { status: 400 }); }

  const row = await q1("SELECT token, pipeline, notes FROM assessments WHERE token = $1", [token]);
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (typeof body.pipeline === "string") {
    if (!PIPELINE.includes(body.pipeline)) return NextResponse.json({ error: "Unknown status" }, { status: 400 });
    if (body.pipeline !== row.pipeline) {
      const history = parse(row.status_history) ?? [];
      history.push({ from: row.pipeline, to: body.pipeline, by: s.email, at: new Date().toISOString() });
      await q("UPDATE assessments SET pipeline=$2, status_history=$3, updated_at=now() WHERE token=$1",
        [token, body.pipeline, JSON.stringify(history)]);
      await audit(s.email, "pipeline", { token, from: row.pipeline, to: body.pipeline });
    }
  }
  if (typeof body.notes === "string") {
    await q("UPDATE assessments SET notes=$2, updated_at=now() WHERE token=$1", [token, body.notes.slice(0, 5000)]);
    await audit(s.email, "notes", { token });
  }
  return NextResponse.json({ ok: true });
}

/* DELETE /api/admin/leads/[token] — data-subject deletion (NDPA) */
export async function DELETE(_req: Request, ctx: { params: Promise<{ token: string }> }) {
  const s = await requireSession(["admin"]);
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { token } = await ctx.params;
  await q("DELETE FROM assessments WHERE token = $1", [token]);
  await audit(s.email, "delete_lead", { token });
  return NextResponse.json({ ok: true });
}

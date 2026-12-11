import { NextResponse } from "next/server";
import { q, q1, getBank } from "@/lib/db";

export const dynamic = "force-dynamic";

function parse(v: any) { return typeof v === "string" ? JSON.parse(v) : v; }

/* GET /api/assessments/[token] — hydrate/resume (token = capability) */
export async function GET(_req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const row = await q1(`SELECT * FROM assessments WHERE token = $1`, [token]);
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const bank = await getBank(row.bank_version);
  return NextResponse.json({
    token: row.token,
    status: row.status,
    profile: parse(row.profile),
    answers: parse(row.answers),
    selection: parse(row.selection),
    prefill: parse(row.prefill),
    persona: row.persona ? parse(row.persona) : null,
    scores: row.scores ? parse(row.scores) : null,
    polish: row.polish ? parse(row.polish) : null,
    source: row.source,
    created_at: row.created_at,
    completed_at: row.completed_at,
    bank,
  });
}

/* PATCH /api/assessments/[token] — autosave profile edits + answers */
export async function PATCH(req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid body" }, { status: 400 }); }

  const row = await q1(`SELECT token, status, answers, profile FROM assessments WHERE token = $1`, [token]);
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (row.status === "completed") {
    return NextResponse.json({ error: "This assessment is already complete." }, { status: 409 });
  }

  const sets: string[] = [];
  const params: any[] = [];
  let i = 1;

  if (body.answers && typeof body.answers === "object") {
    const bank = await getBank();
    const valid = new Set(bank.questions.map((q: any) => q.id));
    const clean: Record<string, any> = {};
    for (const [id, a] of Object.entries<any>(body.answers)) {
      if (!valid.has(id)) continue;
      const p = a?.p;
      if (p == null) continue;
      const pi = Number(p);
      if (!Number.isInteger(pi) || pi < 0 || pi > 4) continue;
      clean[id] = {
        p: pi,
        ...(a.ev === "rec" || a.ev === "see" || a.ev === "bel" ? { ev: a.ev } : {}),
        ...(typeof a.note === "string" && a.note.trim() ? { note: a.note.slice(0, 500) } : {}),
      };
    }
    sets.push(`answers = $${i++}`); params.push(JSON.stringify(clean));
  }

  if (body.profile && typeof body.profile === "object") {
    const old = typeof row.profile === "string" ? JSON.parse(row.profile) : row.profile;
    const merged = { ...old };
    for (const k of ["name", "business", "email", "phone", "turnover", "records", "registered"]) {
      if (typeof body.profile[k] === "string") merged[k] = String(body.profile[k]).slice(0, 200);
    }
    if (Array.isArray(body.profile.obligations)) {
      merged.obligations = body.profile.obligations.filter((x: any) => typeof x === "string").slice(0, 12);
    }
    if (typeof body.profile.branches === "number" && body.profile.branches >= 0 && body.profile.branches <= 999) {
      merged.branches = Math.round(body.profile.branches);
    }
    sets.push(`profile = $${i++}`); params.push(JSON.stringify(merged));
  }

  if (!sets.length) return NextResponse.json({ error: "Nothing to save" }, { status: 400 });
  sets.push(`updated_at = now()`);
  params.push(token);
  await q(`UPDATE assessments SET ${sets.join(", ")} WHERE token = $${i}`, params);
  return NextResponse.json({ ok: true });
}

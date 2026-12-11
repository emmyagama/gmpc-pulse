import { NextResponse } from "next/server";
import { getBank, listBankVersions, nextBankVersion, q1 } from "@/lib/db";
import { requireSession, audit } from "@/lib/auth";

export const dynamic = "force-dynamic";

/* GET /api/admin/bank — current doc + version history (?version=N for restore) */
export async function GET(req: Request) {
  const s = await requireSession(["admin", "consultant", "viewer"]);
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const v = new URL(req.url).searchParams.get("version");
  const doc = await getBank(v ? Number(v) : undefined);
  const versions = await listBankVersions();
  return NextResponse.json({ doc, versions, role: s.role });
}

/* POST /api/admin/bank — save as a NEW version (admin only) */
export async function POST(req: Request) {
  const s = await requireSession(["admin"]);
  if (!s) return NextResponse.json({ error: "Only administrators can edit the question bank." }, { status: 403 });
  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid body" }, { status: 400 }); }

  const doc = body?.doc;
  const note = String(body?.note ?? "").slice(0, 300);
  if (!doc || typeof doc !== "object") return NextResponse.json({ error: "Missing doc" }, { status: 400 });
  if (!Array.isArray(doc.dimensions) || !Array.isArray(doc.questions) || !doc.recommendations) {
    return NextResponse.json({ error: "Doc must contain dimensions, questions and recommendations." }, { status: 400 });
  }
  // sanity: unique ids, valid points
  const ids = new Set<string>();
  for (const q of doc.questions) {
    if (!q.id || !q.q || !q.dim || !Array.isArray(q.options) || q.options.length < 2) {
      return NextResponse.json({ error: `Question ${q.id ?? "(no id)"} is malformed (need id, text, dim, ≥2 options).` }, { status: 400 });
    }
    if (ids.has(q.id)) return NextResponse.json({ error: `Duplicate question id: ${q.id}` }, { status: 400 });
    ids.add(q.id);
    for (const o of q.options) {
      if (!Number.isInteger(o.p) || o.p < 0 || o.p > 4) {
        return NextResponse.json({ error: `Question ${q.id}: option points must be integers 0–4.` }, { status: 400 });
      }
    }
  }
  const version = await nextBankVersion(doc, note || "Edited in admin", s.email);
  await audit(s.email, "bank_save", { version, note, questions: doc.questions.length });
  return NextResponse.json({ ok: true, version });
}

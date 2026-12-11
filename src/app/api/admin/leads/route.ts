import { NextResponse } from "next/server";
import { q, q1 } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { toCsv } from "@/lib/util";

export const dynamic = "force-dynamic";

function parse(v: any) { return typeof v === "string" ? JSON.parse(v) : v; }

/* GET /api/admin/leads?status=&band=&sector=&source=&q=&from=&to=&format=csv */
export async function GET(req: Request) {
  const s = await requireSession(["admin", "consultant", "viewer"]);
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const url = new URL(req.url);
  const p = (k: string) => url.searchParams.get(k) || "";

  const where: string[] = [];
  const params: any[] = [];
  const add = (sql: string, val: any) => { params.push(val); where.push(sql.replace("?", `$${params.length}`)); };

  where.push(`status = 'completed'`);
  if (p("status")) add(`pipeline = ?`, p("status"));
  if (p("sector")) add(`profile->>'sector' = ?`, p("sector"));
  if (p("source")) add(`source = ?`, p("source"));
  if (p("from")) add(`created_at >= ?::timestamptz`, p("from"));
  if (p("to")) add(`created_at <= ?::timestamptz`, p("to") + (p("to").length === 10 ? "T23:59:59" : ""));
  if (p("q")) {
    params.push(`%${p("q")}%`);
    const i = params.length;
    where.push(`(profile->>'name' ILIKE $${i} OR profile->>'business' ILIKE $${i} OR profile->>'email' ILIKE $${i})`);
  }
  if (p("band")) {
    // band filter by overall score range
    const bands: Record<string, [number, number]> = { urgent: [0, 39], developing: [40, 59], healthy: [60, 79], thriving: [80, 100] };
    const r = bands[p("band")];
    if (r) { params.push(r[0]); const a = params.length; params.push(r[1]); const b = params.length; where.push(`(scores->>'overall')::numeric BETWEEN $${a} AND $${b}`); }
  }

  const rows = await q(
    `SELECT token, profile, source, scores, persona, pipeline, consult, created_at, completed_at, notes
     FROM assessments WHERE ${where.join(" AND ")}
     ORDER BY created_at DESC LIMIT 500`, params);

  const shaped = rows.map((r) => {
    const sc = parse(r.scores) || {};
    const pr = parse(r.profile) || {};
    const pe = parse(r.persona) || {};
    return {
      token: r.token,
      name: pr.name || "", business: pr.business || "", email: pr.email || "",
      phone: pr.phone || "", role: pr.role || "", sector: pr.sector || "",
      employees: pr.employees || "", years: pr.years || "", state: pr.state || "",
      overall: sc.overall ?? null, band: sc.band?.label ?? "",
      persona: pe.key ?? "", source: r.source, status: r.pipeline,
      consult: r.consult ? parse(r.consult) : null,
      created_at: r.created_at, completed_at: r.completed_at, notes: r.notes || "",
    };
  });

  if (p("format") === "csv") {
    const csv = toCsv(shaped, ["created_at", "name", "business", "email", "phone", "role", "sector",
      "employees", "years", "state", "overall", "band", "persona", "source", "status", "notes"]);
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="gmpc-pulse-leads-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  }
  return NextResponse.json({ leads: shaped, total: shaped.length });
}

/* POST /api/admin/leads — create manual lead (consultant note-taking off-platform) */
export async function POST(req: Request) {
  const s = await requireSession(["admin", "consultant"]);
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ error: "Use the public assessment flow to create leads." }, { status: 400 });
}

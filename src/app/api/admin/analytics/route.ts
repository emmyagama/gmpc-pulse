import { NextResponse } from "next/server";
import { q } from "@/lib/db";
import { requireSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

function parse(v: any) { return typeof v === "string" ? JSON.parse(v) : v; }

/* GET /api/admin/analytics — funnel + score + source + pipeline metrics */
export async function GET() {
  const s = await requireSession(["admin", "consultant", "viewer"]);
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [visits, starts, completes, consults] = await Promise.all([
    q<{ n: string }>(`SELECT count(*)::text AS n FROM events WHERE type='visit'`),
    q<{ n: string }>(`SELECT count(*)::text AS n FROM events WHERE type='start'`),
    q<{ n: string }>(`SELECT count(*)::text AS n FROM assessments WHERE status='completed'`),
    q<{ n: string }>(`SELECT count(*)::text AS n FROM assessments WHERE consult IS NOT NULL`),
  ]);

  const bySource = await q(`SELECT source, count(*)::int AS n FROM events WHERE type='start' GROUP BY source ORDER BY n DESC LIMIT 20`);
  const bySector = await q(`SELECT profile->>'sector' AS sector, count(*)::int AS n FROM assessments WHERE status='completed' GROUP BY 1 ORDER BY n DESC`);
  const byBand = await q(`
    SELECT CASE
      WHEN (scores->>'overall')::numeric < 40 THEN 'urgent'
      WHEN (scores->>'overall')::numeric < 60 THEN 'developing'
      WHEN (scores->>'overall')::numeric < 80 THEN 'healthy'
      ELSE 'thriving' END AS band, count(*)::int AS n
    FROM assessments WHERE status='completed' GROUP BY 1`);
  const pipeline = await q(`SELECT pipeline, count(*)::int AS n FROM assessments WHERE status='completed' GROUP BY 1 ORDER BY n DESC`);
  const avg = await q<{ avg: string | null }>(
    `SELECT round(avg((scores->>'overall')::numeric))::text AS avg FROM assessments WHERE status='completed'`);
  const personas = await q(`SELECT persona->>'key' AS persona, count(*)::int AS n FROM assessments WHERE status='completed' AND persona IS NOT NULL GROUP BY 1`);
  const daily = await q(`
    SELECT to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day,
           count(*) FILTER (WHERE status='completed')::int AS completed,
           count(*)::int AS started
    FROM assessments WHERE created_at > now() - interval '30 days'
    GROUP BY 1 ORDER BY 1`);

  const v = Number(visits[0]?.n ?? 0);
  const st = Number(starts[0]?.n ?? 0);
  const cp = Number(completes[0]?.n ?? 0);

  return NextResponse.json({
    visits: v,
    started: st,
    completed: cp,
    completionRate: st ? Math.round((cp / st) * 100) : null,
    avgScore: avg[0]?.avg ? Number(avg[0].avg) : null,
    consultRequests: Number(consults[0]?.n ?? 0),
    consultRate: cp ? Math.round((Number(consults[0]?.n ?? 0) / cp) * 100) : null,
    bySource, bySector, byBand, pipeline, personas,
    daily: daily.map((d) => ({ ...d, started: Number(d.started), completed: Number(d.completed) })),
    mode: process.env.DATABASE_URL ? "neon" : "embedded (set DATABASE_URL for production)",
  });
}

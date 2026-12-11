import { NextResponse } from "next/server";
import { q } from "@/lib/db";
import { requireSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

/* GET /api/admin/audit — admin action log */
export async function GET() {
  const s = await requireSession(["admin"]);
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const rows = await q(`SELECT actor, action, detail, created_at FROM audit_log ORDER BY created_at DESC LIMIT 200`);
  return NextResponse.json({ entries: rows });
}

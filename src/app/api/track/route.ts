import { NextResponse } from "next/server";
import { q } from "@/lib/db";
import { rateLimit, clientIp } from "@/lib/util";

export const dynamic = "force-dynamic";

/* GET /api/track?source=… — lightweight visit beacon (no cookies) */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const source = (url.searchParams.get("source") || "direct").slice(0, 60);
  if (rateLimit(`visit:${clientIp(req)}`, 120, 60 * 1000)) {
    try {
      await q("INSERT INTO events (type, source) VALUES ('visit',$1)", [source]);
    } catch { /* tracking must never break the page */ }
  }
  return new NextResponse(null, { status: 204 });
}

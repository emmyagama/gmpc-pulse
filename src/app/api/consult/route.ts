import { NextResponse } from "next/server";
import { q, q1 } from "@/lib/db";
import { rateLimit, clientIp } from "@/lib/util";

export const dynamic = "force-dynamic";

/* POST /api/consult — "Talk to a GMPC consultant" request from results */
export async function POST(req: Request) {
  const ip = clientIp(req);
  if (!rateLimit(`consult:${ip}`, 20, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429 });
  }
  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid body" }, { status: 400 }); }

  const { token, name, email, phone, topic, when } = body ?? {};
  if (!token || typeof token !== "string") return NextResponse.json({ error: "Missing assessment reference." }, { status: 400 });
  if (!name || !email) return NextResponse.json({ error: "Name and email are required." }, { status: 400 });
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(email))) return NextResponse.json({ error: "Please enter a valid email." }, { status: 400 });

  const row = await q1("SELECT token, consult FROM assessments WHERE token = $1", [token]);
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const consult = {
    name: String(name).slice(0, 120),
    email: String(email).slice(0, 200),
    phone: String(phone ?? "").slice(0, 40),
    topic: String(topic ?? "Discuss my results").slice(0, 200),
    when: String(when ?? "This week").slice(0, 60),
    at: new Date().toISOString(),
  };
  await q("UPDATE assessments SET consult=$2, updated_at=now() WHERE token=$1", [token, JSON.stringify(consult)]);
  await q("INSERT INTO events (type, token, source, meta) VALUES ('consult',$1,$2,$3)",
    [token, "direct", JSON.stringify({ topic: consult.topic })]);

  return NextResponse.json({ ok: true, message: "Request received. A GMPC consultant will reach out." });
}

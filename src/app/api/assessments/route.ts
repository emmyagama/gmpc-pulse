import { NextResponse } from "next/server";
import { q, q1, getBank } from "@/lib/db";
import { selectFor, suggestPrefill } from "@/lib/engine/select";
import { newToken, sourceFrom, rateLimit, clientIp } from "@/lib/util";
import type { Profile } from "@/lib/engine/types";

export const dynamic = "force-dynamic";

const REQUIRED = ["role", "sector", "employees", "years", "state"];

/* POST /api/assessments — create an assessment (profile step complete) */
export async function POST(req: Request) {
  const ip = clientIp(req);
  if (!rateLimit(`create:${ip}`, 30, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429 });
  }
  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid body" }, { status: 400 }); }

  const profile: Profile = body?.profile ?? {};
  for (const f of REQUIRED) {
    if (!(profile as any)[f]) return NextResponse.json({ error: `Missing field: ${f}` }, { status: 400 });
  }
  if (!profile.consent) {
    return NextResponse.json({ error: "Consent is required to continue." }, { status: 400 });
  }
  if (profile.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(profile.email)) {
    return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
  }

  const bank = await getBank();
  const selection = selectFor(profile, bank);
  const prefill = suggestPrefill(profile, bank);
  const token = newToken();
  const source = typeof body?.source === "string" && body.source.length <= 60 ? body.source : "direct";

  await q(
    `INSERT INTO assessments (token, bank_version, profile, source, selection, prefill, status)
     VALUES ($1,$2,$3,$4,$5,$6,'in_progress')`,
    [token, bank.version, JSON.stringify(profile), source,
     JSON.stringify(selection), JSON.stringify(prefill)]
  );
  await q("INSERT INTO events (type, token, source) VALUES ('start',$1,$2)", [token, source]);

  return NextResponse.json({
    token,
    bankVersion: bank.version,
    selection,
    prefill,
    expectedCount: selection.expectedCount,
  });
}

/* GET /api/assessments — landing-page resume helper not needed; token-scoped below */
export async function GET() {
  return NextResponse.json({ ok: true });
}

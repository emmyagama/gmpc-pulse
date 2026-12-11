import { NextResponse } from "next/server";
import { clearCookie, getSession, audit } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST() {
  const s = await getSession();
  if (s) await audit(s.email, "logout", {});
  const res = NextResponse.json({ ok: true });
  res.headers.set("Set-Cookie", clearCookie());
  return res;
}

export async function GET() {
  const s = await getSession();
  return NextResponse.json(s ? { email: s.email, name: s.name, role: s.role } : { role: null });
}

import { NextResponse } from "next/server";
import { q1 } from "@/lib/db";
import { verifyPassword, encodeSession, sessionCookie, audit } from "@/lib/auth";
import { rateLimit, clientIp } from "@/lib/util";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const ip = clientIp(req);
  if (!rateLimit(`login:${ip}`, 10, 15 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many attempts. Try again in 15 minutes." }, { status: 429 });
  }
  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid body" }, { status: 400 }); }
  const email = String(body?.email ?? "").trim().toLowerCase();
  const password = String(body?.password ?? "");
  if (!email || !password) return NextResponse.json({ error: "Email and password required." }, { status: 400 });

  const user = await q1<{ email: string; name: string; role: string; password_hash: string }>(
    "SELECT email, name, role, password_hash FROM admin_users WHERE lower(email) = $1", [email]);
  if (!user || !(await verifyPassword(password, user.password_hash))) {
    return NextResponse.json({ error: "Incorrect email or password." }, { status: 401 });
  }

  const token = encodeSession({ email: user.email, name: user.name, role: user.role as any });
  await audit(user.email, "login", { ip });
  const res = NextResponse.json({ ok: true, role: user.role, name: user.name });
  res.headers.set("Set-Cookie", sessionCookie(token));
  return res;
}

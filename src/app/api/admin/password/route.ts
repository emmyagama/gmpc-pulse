import { NextResponse } from "next/server";
import { q, q1 } from "@/lib/db";
import { getSession, verifyPassword, hashPassword, audit } from "@/lib/auth";
import { rateLimit, clientIp } from "@/lib/util";

export const dynamic = "force-dynamic";

/* POST /api/admin/password — change your own password (any role) */
export async function POST(req: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!rateLimit(`pw:${s.email}`, 10, 15 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many attempts. Try again in 15 minutes." }, { status: 429 });
  }
  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid body" }, { status: 400 }); }

  const current = String(body?.current ?? "");
  const next = String(body?.next ?? "");
  if (next.length < 8) return NextResponse.json({ error: "New password must be at least 8 characters." }, { status: 400 });

  const user = await q1<{ password_hash: string }>(
    "SELECT password_hash FROM admin_users WHERE email = $1", [s.email]);
  if (!user || !(await verifyPassword(current, user.password_hash))) {
    return NextResponse.json({ error: "Current password is incorrect." }, { status: 401 });
  }
  await q("UPDATE admin_users SET password_hash = $2 WHERE email = $1",
    [s.email, await hashPassword(next)]);
  await audit(s.email, "password_change", {});
  return NextResponse.json({ ok: true });
}

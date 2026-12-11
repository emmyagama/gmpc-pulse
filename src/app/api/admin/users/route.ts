import { NextResponse } from "next/server";
import { q, q1 } from "@/lib/db";
import { requireSession, hashPassword, audit } from "@/lib/auth";
import { rateLimit, clientIp } from "@/lib/util";

export const dynamic = "force-dynamic";

const ROLES = ["admin", "consultant", "viewer"];

/* GET /api/admin/users — list team accounts (admin only) */
export async function GET() {
  const s = await requireSession(["admin"]);
  if (!s) return NextResponse.json({ error: "Only administrators can manage team accounts." }, { status: 403 });
  const rows = await q("SELECT email, name, role, created_at FROM admin_users ORDER BY created_at");
  return NextResponse.json({ users: rows, me: s.email });
}

/* POST /api/admin/users — create an account (admin only) */
export async function POST(req: Request) {
  const s = await requireSession(["admin"]);
  if (!s) return NextResponse.json({ error: "Only administrators can manage team accounts." }, { status: 403 });
  if (!rateLimit(`user:${s.email}`, 20, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many attempts." }, { status: 429 });
  }
  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid body" }, { status: 400 }); }

  const email = String(body?.email ?? "").trim().toLowerCase();
  const name = String(body?.name ?? "").slice(0, 120);
  const role = String(body?.role ?? "");
  const password = String(body?.password ?? "");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return NextResponse.json({ error: "Enter a valid email." }, { status: 400 });
  if (!ROLES.includes(role)) return NextResponse.json({ error: "Unknown role." }, { status: 400 });
  if (password.length < 8) return NextResponse.json({ error: "Password must be at least 8 characters." }, { status: 400 });

  const exists = await q1("SELECT email FROM admin_users WHERE lower(email)=$1", [email]);
  if (exists) return NextResponse.json({ error: "That email already has an account." }, { status: 409 });

  await q("INSERT INTO admin_users (email, name, role, password_hash) VALUES ($1,$2,$3,$4)",
    [email, name, role, await hashPassword(password)]);
  await audit(s.email, "user_create", { email, role });
  return NextResponse.json({ ok: true });
}

/* PATCH /api/admin/users — change a role (admin only) */
export async function PATCH(req: Request) {
  const s = await requireSession(["admin"]);
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid body" }, { status: 400 }); }
  const email = String(body?.email ?? "").toLowerCase();
  const role = String(body?.role ?? "");
  if (!ROLES.includes(role)) return NextResponse.json({ error: "Unknown role." }, { status: 400 });
  if (email === s.email && role !== "admin") {
    return NextResponse.json({ error: "You cannot remove your own admin role." }, { status: 400 });
  }
  const target = await q1("SELECT email FROM admin_users WHERE lower(email)=$1", [email]);
  if (!target) return NextResponse.json({ error: "Account not found." }, { status: 404 });
  await q("UPDATE admin_users SET role=$2 WHERE lower(email)=$1", [email, role]);
  await audit(s.email, "user_role", { email, role });
  return NextResponse.json({ ok: true });
}

/* DELETE /api/admin/users?email=… — remove an account (admin only, not self) */
export async function DELETE(req: Request) {
  const s = await requireSession(["admin"]);
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  const email = new URL(req.url).searchParams.get("email") || "";
  if (email.toLowerCase() === s.email) return NextResponse.json({ error: "You cannot delete your own account." }, { status: 400 });
  const target = await q1("SELECT email FROM admin_users WHERE lower(email)=$1", [email.toLowerCase()]);
  if (!target) return NextResponse.json({ error: "Account not found." }, { status: 404 });
  await q("DELETE FROM admin_users WHERE lower(email)=$1", [email.toLowerCase()]);
  await audit(s.email, "user_delete", { email });
  return NextResponse.json({ ok: true });
}

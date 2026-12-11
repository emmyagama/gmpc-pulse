/* ============================================================
   ADMIN AUTH — scrypt password hashes + HMAC-signed session
   cookies. No external auth service; works on Vercel as-is.
   ============================================================ */
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { q1 } from "./db";

const COOKIE = "pulse_session";
const WEEK = 60 * 60 * 24 * 7;

function secret(): string {
  const s = process.env.AUTH_SECRET;
  if (s && s.length >= 16) return s;
  if (process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET must be set in production");
  }
  return "gmpc-pulse-dev-secret-do-not-use-in-prod";
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = await new Promise<string>((res, rej) =>
    crypto.scrypt(password, salt, 64, (err, buf) => err ? rej(err) : res(buf.toString("hex")))
  );
  return `scrypt$${salt}$${hash}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [alg, salt, hash] = (stored || "").split("$");
  if (alg !== "scrypt" || !salt || !hash) return false;
  const calc = await new Promise<string>((res, rej) =>
    crypto.scrypt(password, salt, 64, (err, buf) => err ? rej(err) : res(buf.toString("hex")))
  );
  const a = Buffer.from(calc, "hex"), b = Buffer.from(hash, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export type Session = { email: string; name: string; role: "admin" | "consultant" | "viewer"; exp: number };

function sign(payload: string): string {
  return crypto.createHmac("sha256", secret()).update(payload).digest("base64url");
}

export function encodeSession(s: Omit<Session, "exp">): string {
  const payload = Buffer.from(JSON.stringify({ ...s, exp: Date.now() + WEEK * 1000 })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function decodeSession(token: string | undefined): Session | null {
  if (!token) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expect = sign(payload);
  const a = Buffer.from(sig), b = Buffer.from(expect);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const s = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (typeof s.exp !== "number" || s.exp < Date.now()) return null;
    return s as Session;
  } catch { return null; }
}

export async function getSession(): Promise<Session | null> {
  const store = await cookies();
  return decodeSession(store.get(COOKIE)?.value);
}

export async function requireSession(roles?: Session["role"][]): Promise<Session | null> {
  const s = await getSession();
  if (!s) return null;
  if (roles && !roles.includes(s.role)) return null;
  return s;
}

export function sessionCookie(token: string): string {
  return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${WEEK}${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;
}

export function clearCookie(): string {
  return `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;
}

export async function audit(actor: string, action: string, detail: any) {
  try {
    const { q } = await import("./db");
    await q("INSERT INTO audit_log (actor, action, detail) VALUES ($1,$2,$3)",
      [actor, action, JSON.stringify(detail ?? {})]);
  } catch { /* never block the main action */ }
}

import crypto from "node:crypto";

export function newToken(): string {
  return crypto.randomBytes(12).toString("base64url"); // 16 chars, URL-safe
}

export function esc(s: any): string {
  return String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
}

export function nowIso(): string {
  return new Date().toISOString();
}

/* Best-effort per-IP rate limiting (per serverless instance).
   Good enough for MVP spam control; document the caveat. */
const buckets = new Map<string, { n: number; t: number }>();
export function rateLimit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || now - b.t > windowMs) {
    buckets.set(key, { n: 1, t: now });
    if (buckets.size > 5000) buckets.clear();
    return true;
  }
  if (b.n >= max) return false;
  b.n++;
  return true;
}

export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  return (fwd ? fwd.split(",")[0].trim() : "local") || "local";
}

/* UTM / source capture */
export function sourceFrom(url: URL): string {
  const utm = url.searchParams.get("utm_source");
  const ref = url.searchParams.get("ref");
  return utm || ref || "direct";
}

export function toCsv(rows: Record<string, any>[], columns?: string[]): string {
  if (!rows.length) return "";
  const cols = columns || Object.keys(rows[0]);
  const cell = (v: any) => {
    const s = v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.join(","), ...rows.map((r) => cols.map((c) => cell(r[c])).join(","))].join("\n");
}

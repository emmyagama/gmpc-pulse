/* ============================================================
   DATABASE LAYER
   · Production/dev-with-Neon: DATABASE_URL → Neon HTTP driver
     (serverless-friendly, no connection pooling issues).
   · No DATABASE_URL: embedded PGlite (real Postgres, file-backed
     in dev, memory on read-only hosts) — zero-setup demo mode.
   Both speak the same $1-parameterised SQL.

   Init is split to avoid re-entrancy deadlock:
     connReady  → driver connected
     schemaReady → DDL + bootstrap seed (uses raw queries only)
   ============================================================ */
import fs from "node:fs";
import path from "node:path";

export type Row = Record<string, any>;

let pgClient: any = null;
let neonSql: any = null;
let mode: "neon" | "pglite" | null = null;
let connReady: Promise<void> | null = null;
let schemaReady: Promise<void> | null = null;

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS bank_versions (
  version     INT PRIMARY KEY,
  doc         JSONB NOT NULL,
  note        TEXT DEFAULT '',
  created_by  TEXT DEFAULT '',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS assessments (
  token         TEXT PRIMARY KEY,
  bank_version  INT NOT NULL DEFAULT 1,
  profile       JSONB NOT NULL DEFAULT '{}',
  source        TEXT DEFAULT 'direct',
  answers       JSONB NOT NULL DEFAULT '{}',
  selection     JSONB NOT NULL DEFAULT '{}',
  prefill       JSONB NOT NULL DEFAULT '{}',
  persona       JSONB,
  scores        JSONB,
  polish        JSONB,
  status        TEXT NOT NULL DEFAULT 'in_progress',
  pipeline      TEXT NOT NULL DEFAULT 'New',
  status_history JSONB NOT NULL DEFAULT '[]',
  notes         TEXT DEFAULT '',
  consult       JSONB,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at  TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_assessments_status ON assessments(status);
CREATE INDEX IF NOT EXISTS idx_assessments_created ON assessments(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_assessments_pipeline ON assessments(pipeline);
CREATE TABLE IF NOT EXISTS events (
  id           BIGSERIAL PRIMARY KEY,
  type         TEXT NOT NULL,
  token        TEXT,
  source       TEXT,
  meta         JSONB,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_events_type ON events(type, created_at DESC);
CREATE TABLE IF NOT EXISTS admin_users (
  email         TEXT PRIMARY KEY,
  name          TEXT DEFAULT '',
  role          TEXT NOT NULL DEFAULT 'consultant',
  password_hash TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS audit_log (
  id         BIGSERIAL PRIMARY KEY,
  actor      TEXT DEFAULT '',
  action     TEXT NOT NULL,
  detail     JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_log(created_at DESC);
`;

async function initConn(): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const { neon } = await import("@neondatabase/serverless");
    neonSql = neon(url);
    mode = "neon";
  } else {
    const { PGlite } = await import("@electric-sql/pglite");
    let dataDir: string | undefined;
    try {
      const dir = path.join(process.cwd(), ".pglite");
      fs.mkdirSync(dir, { recursive: true });
      dataDir = dir;
    } catch {
      dataDir = undefined; // read-only fs → in-memory
    }
    pgClient = new PGlite(dataDir ? { dataDir } : undefined);
    await pgClient.waitReady;
    mode = "pglite";
  }
}

async function runSql(sqlText: string, params: any[] = []): Promise<Row[]> {
  if (mode === "neon") {
    const res = await neonSql(sqlText, params);
    return (res as unknown as Row[]) ?? [];
  }
  const res = await pgClient.query(sqlText, params);
  return (res?.rows ?? []) as Row[];
}

/* Multi-statement DDL: PGlite needs exec(), Neon needs one statement at a time */
async function runSchema(): Promise<void> {
  if (mode === "neon") {
    const stmts = SCHEMA_SQL.split(";").map((s) => s.trim()).filter(Boolean);
    for (const s of stmts) await neonSql(s, []);
  } else {
    await pgClient.exec(SCHEMA_SQL);
  }
}

function ensureInit(): void {
  if (!connReady) connReady = initConn();
  if (!schemaReady) {
    schemaReady = (async () => {
      await connReady;
      await runSchema();
      await ensureSeed();
    })();
  }
}

/** Parameterised query: $1, $2 … → Row[] */
export async function q<T = Row>(text: string, params: any[] = []): Promise<T[]> {
  ensureInit();
  await connReady;
  await schemaReady;
  return (await runSql(text, params)) as T[];
}

/** Single row or null */
export async function q1<T = Row>(text: string, params: any[] = []): Promise<T | null> {
  const rows = await q<T>(text, params);
  return rows[0] ?? null;
}

export async function dbMode(): Promise<"neon" | "pglite"> {
  ensureInit();
  await connReady;
  await schemaReady;
  return mode!;
}

/* ---- bootstrap: default bank v1 + admin user when empty ----
   Uses runSql directly (connection is up; schema applied just before). */
async function ensureSeed(): Promise<void> {
  const { defaultBank } = await import("./bank");
  const banks = await runSql("SELECT count(*)::text AS n FROM bank_versions");
  if (Number(banks[0]?.n) === 0) {
    await runSql("INSERT INTO bank_versions (version, doc, note, created_by) VALUES ($1,$2,$3,$4)",
      [1, JSON.stringify(defaultBank(1)), "Initial question bank (developer brief)", "system"]);
  }
  const users = await runSql("SELECT count(*)::text AS n FROM admin_users");
  const { hashPassword } = await import("./auth");
  if (Number(users[0]?.n) === 0) {
    const email = process.env.ADMIN_EMAIL || "admin@gmpc.example";
    const password = process.env.ADMIN_PASSWORD || "pulse1234";
    const name = process.env.ADMIN_NAME || "GMPC Admin";
    await runSql("INSERT INTO admin_users (email, name, role, password_hash) VALUES ($1,$2,$3,$4)",
      [email, name, "admin", await hashPassword(password)]);
  }
  // demo viewer account (read-only role) for testing role restrictions
  const viewer = await runSql("SELECT count(*)::text AS n FROM admin_users WHERE role='viewer'");
  if (Number(viewer[0]?.n) === 0) {
    await runSql("INSERT INTO admin_users (email, name, role, password_hash) VALUES ($1,$2,$3,$4)",
      ["viewer@gmpc.example", "Read-only Viewer", "viewer", await hashPassword("viewer1234")]);
  }
}

/* ---- bank access ---- */
export async function getBank(version?: number): Promise<import("./bank").BankDoc> {
  const row = version
    ? await q1<{ doc: any }>("SELECT doc FROM bank_versions WHERE version = $1", [version])
    : await q1<{ doc: any }>("SELECT doc FROM bank_versions ORDER BY version DESC LIMIT 1");
  if (!row) {
    const { defaultBank } = await import("./bank");
    return defaultBank();
  }
  return row.doc as import("./bank").BankDoc;
}

export async function listBankVersions(): Promise<Row[]> {
  return q("SELECT version, note, created_by, created_at FROM bank_versions ORDER BY version DESC");
}

export async function nextBankVersion(doc: any, note: string, by: string): Promise<number> {
  const row = await q1<{ v: string }>("SELECT COALESCE(MAX(version),0)::text AS v FROM bank_versions");
  const v = Number(row?.v ?? 0) + 1;
  await q("INSERT INTO bank_versions (version, doc, note, created_by) VALUES ($1,$2,$3,$4)",
    [v, JSON.stringify({ ...doc, version: v }), note, by]);
  return v;
}

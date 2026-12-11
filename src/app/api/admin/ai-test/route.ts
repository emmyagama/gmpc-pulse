import { NextResponse } from "next/server";
import { requireSession, audit } from "@/lib/auth";
import { testAi } from "@/lib/llm";
import { rateLimit } from "@/lib/util";

export const dynamic = "force-dynamic";

/* POST /api/admin/ai-test — live check of the Gemini key + model chain (admin only) */
export async function POST() {
  const s = await requireSession(["admin"]);
  if (!s) return NextResponse.json({ error: "Only administrators can test the AI connection." }, { status: 403 });
  if (!rateLimit(`aitest:${s.email}`, 10, 15 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many tests. Try again in 15 minutes." }, { status: 429 });
  }
  const result = await testAi();
  await audit(s.email, "ai_test", { ok: result.ok, ...(result.ok ? { model: result.model } : { error: result.error.slice(0, 200) }) });
  return NextResponse.json(result);
}

/* ============================================================
   OPTIONAL AI POLISH — Google AI Studio (Gemini API) free tier.
   Rewrites the results intro paragraph to sound tailored to the
   persona + industry + scores. NEVER touches scores or selection;
   failures fall back silently to authored copy — but they are
   LOGGED so Vercel logs show exactly why.

   Model chain (Gemini Developer API, AI Studio keys):
   · gemini-3.8-flash        — current stable flash (GA Sep 2026)
   · gemini-3.6-flash        — Google's listed replacement for 2.0-flash
   · gemini-3.1-flash-lite   — cheap, long-lived fallback
   gemini-2.0-flash was shut down 2026-06-01 (404) and is NOT used.
   On 404 (model gone) we advance to the next model; any other
   error (bad key, quota) stops the chain and is logged.
   ============================================================ */
import type { PersonaResult, ScoreResult, Profile, BankDoc } from "./engine/types";

const BASE = "https://generativelanguage.googleapis.com/v1beta/models";
const MODELS = ["gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.1-flash-lite"];

type GenResult =
  | { ok: true; text: string; model: string; ms: number }
  | { ok: false; model: string; status: number; message: string; modelGone: boolean };

async function generate(key: string, model: string, prompt: string, maxTokens: number): Promise<GenResult> {
  const started = Date.now();
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 12000);
    const res = await fetch(`${BASE}/${model}:generateContent?key=${encodeURIComponent(key)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: ctl.signal,
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { maxOutputTokens: maxTokens, temperature: 0.7 },
      }),
    });
    clearTimeout(timer);
    const bodyText = await res.text();
    if (!res.ok) {
      let message = bodyText.slice(0, 500);
      try { message = JSON.parse(bodyText)?.error?.message || message; } catch {}
      const modelGone = res.status === 404 || /not found|no longer available|is not supported/i.test(message);
      return { ok: false, model, status: res.status, message, modelGone };
    }
    let text = "";
    try { text = JSON.parse(bodyText)?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || ""; } catch {}
    if (!text || text.length < 40) {
      return { ok: false, model, status: 200, message: "Empty or too-short response", modelGone: false };
    }
    return { ok: true, text, model, ms: Date.now() - started };
  } catch (e: any) {
    return {
      ok: false, model, status: 0,
      message: e?.name === "AbortError" ? "Timed out after 12s" : String(e?.message || e),
      modelGone: false,
    };
  }
}

/** Walk the model chain. Stops on first success or non-model error. */
async function generateWithFallback(key: string, prompt: string, maxTokens: number): Promise<GenResult> {
  let last: GenResult | null = null;
  for (const model of MODELS) {
    last = await generate(key, model, prompt, maxTokens);
    if (last.ok) return last;
    console.error(`[llm] ${model} failed (HTTP ${last.status}): ${last.message}`);
    if (!last.modelGone) return last; // key/quota/network problems won't be fixed by another model
  }
  return last!;
}

function buildPrompt(args: {
  scores: ScoreResult; persona: PersonaResult; profile: Profile; bank: BankDoc; priorities: string[];
}): string {
  const { scores, persona, profile, bank, priorities } = args;
  const personaCopy = bank.personas[persona.key];
  const dimsLine = scores.dims.filter((d) => d.pct != null).map((d) => `${d.short} ${d.pct}`).join(", ");
  return [
    "You are a warm, plain-English business advisor at GMPC, a West African consulting firm.",
    "Write ONE short paragraph (max 70 words) that opens a business health-check results page.",
    `Context: a ${profile.employees || "small"} business in ${profile.sector || "Nigeria"}, ${profile.years || "operating"} old, located in ${profile.state || "Nigeria"}.`,
    `Overall score ${scores.overall}/100, band: ${scores.band?.label}. Dimension scores: ${dimsLine}.`,
    `Weakest areas (priorities): ${priorities.join(", ")}.`,
    `Reader profile: ${personaCopy.name} — ${personaCopy.speak}`,
    `Their likely reaction to advice: they value ${personaCopy.wants} and reject ${personaCopy.rejects}.`,
    "Rules: no greeting, no headings, no numbers beyond what is given, no em dashes, plain words, address them as 'you'.",
    "Sound like a sharp human advisor, not a marketing bot.",
  ].join("\n");
}

export async function polishResults(args: {
  scores: ScoreResult;
  persona: PersonaResult;
  profile: Profile;
  bank: BankDoc;
  priorities: string[];
}): Promise<{ text: string; model: string } | null> {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return null;
  const result = await generateWithFallback(key, buildPrompt(args), 160);
  if (!result.ok) {
    // already logged inside generateWithFallback
    return null;
  }
  return { text: result.text, model: result.model };
}

/* Admin diagnostic: prove the key + model chain work, with the exact error if not. */
export async function testAi(): Promise<
  { ok: true; model: string; ms: number; sample: string } | { ok: false; error: string }
> {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) {
    return { ok: false, error: "GEMINI_API_KEY is not set on this deployment (Vercel → Settings → Environment Variables → add it, then Redeploy)." };
  }
  if (key.length < 30 || !key.startsWith("AIza")) {
    return { ok: false, error: `Key looks wrong: it should start with "AIza" and be ~39 characters (yours is ${key.length} chars). Check for spaces or a truncated paste.` };
  }
  const result = await generateWithFallback(key, "Reply with exactly the word: ready", 50);
  if (!result.ok) {
    return { ok: false, error: `Model ${result.model} → HTTP ${result.status}: ${result.message}` };
  }
  return { ok: true, model: result.model, ms: result.ms, sample: result.text.slice(0, 80) };
}

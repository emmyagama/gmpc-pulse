/* ============================================================
   OPTIONAL AI POLISH — Google AI Studio (Gemini API) free tier.
   Rewrites the results intro paragraph to sound tailored to the
   persona + industry + scores. NEVER touches scores or selection;
   failures fall back silently to authored copy — but they are
   LOGGED so Vercel logs show exactly why.

   Keys (checked against Google's docs, Dec 2026):
   · New AI Studio keys (since 2026-05-28) are "auth keys":
     start with "AQ.", ~53 chars, Gemini-only by default.
   · Legacy "AIza…" standard keys (39 chars) are being retired.
   → NEVER validate a key by prefix or length. Google's API is
     the only authority; it returns a precise error if the key
     is wrong, and we surface that error verbatim.
   Auth transport: x-goog-api-key HEADER (Google's documented
   method; new AQ. keys fail with the legacy ?key= query param).

   Resilience chain (per polish call, hard cap ~8s so assessment
   completion is never delayed by AI):
   · transient error (429/5xx/network/timeout) → retry SAME model
     once after ~0.8s → if still busy, move to NEXT model;
   · retired model (404) → skip to next model immediately;
   · empty/short response → skip to next model;
   · auth/quota error (400/401/403) → stop (another model won't
     help) and log;
   · all models exhausted → polishResults returns null → built-in
     wording is used. Test button reports the full chain.

   Model chain (Gemini Developer API):
   · gemini-3.8-flash        — current stable flash (GA Sep 2026)
   · gemini-3.6-flash        — Google's listed replacement for 2.0-flash
   · gemini-3.1-flash-lite   — cheap, long-lived fallback
   gemini-2.0-flash was shut down 2026-06-01 (404) and is NOT used.
   ============================================================ */
import type { PersonaResult, ScoreResult, Profile, BankDoc } from "./engine/types";

const BASE = "https://generativelanguage.googleapis.com/v1beta/models";
const MODELS = ["gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.1-flash-lite"];

type Attempt =
  | { ok: true; text: string; model: string; ms: number }
  | { ok: false; model: string; status: number; message: string; modelGone: boolean };

type ChainOk = Attempt & { ok: true; failures: string[] };
type ChainFail = Attempt & { ok: false; failures: string[] };
export type ChainResult = ChainOk | ChainFail;

export type ChainOpts = {
  fetchImpl?: typeof fetch; // test injection
  budgetMs?: number;        // total wall-clock cap (default 8000)
  backoffMs?: number;       // pause before a same-model retry (default 800)
};

const TRANSIENT = new Set([429, 500, 502, 503, 504]);
const isTransient = (status: number) => status === 0 || TRANSIENT.has(status); // 0 = network/timeout
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function generate(
  key: string, model: string, prompt: string, maxTokens: number,
  timeoutMs: number, fetchImpl: typeof fetch,
): Promise<Attempt> {
  const started = Date.now();
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), timeoutMs);
    const res = await fetchImpl(`${BASE}/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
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
      message: e?.name === "AbortError" ? `Timed out after ${timeoutMs}ms` : String(e?.message || e),
      modelGone: false,
    };
  }
}

/**
 * Walk the model chain with retry-on-transient. Stops early on
 * non-retryable errors (bad key/quota). Always returns the chain's
 * failure history in `failures` for diagnostics.
 */
export async function generateWithFallback(
  key: string, prompt: string, maxTokens: number, opts: ChainOpts = {},
): Promise<ChainResult> {
  const fetchImpl = opts.fetchImpl ?? fetch;
  const budget = Math.max(1, opts.budgetMs ?? 8000);
  const backoff = Math.max(0, opts.backoffMs ?? 800);
  const t0 = Date.now();
  const failures: string[] = [];
  let last: Attempt | null = null;

  for (const model of MODELS) {
    for (let attempt = 1; ; attempt++) {
      const elapsed = Date.now() - t0;
      if (elapsed >= budget) {
        failures.push(`gave up after ${budget}ms budget`);
        if (!last) {
          last = { ok: false, model: MODELS[0], status: 0, message: `No attempt made (${budget}ms budget)`, modelGone: false };
        }
        return { ...last, failures };
      }
      last = await generate(key, model, prompt, maxTokens, Math.min(6000, budget - elapsed), fetchImpl);
      if (last.ok) return { ...last, failures };
      console.error(`[llm] ${model} attempt ${attempt} failed (HTTP ${last.status}): ${last.message}`);

      if (last.status === 200) {
        // empty/short response — a model-specific quirk; try the next model
        failures.push(`${model}: empty response`);
        break;
      }
      if (last.modelGone) {
        failures.push(`${model}: retired (HTTP 404)`);
        break;
      }
      if (!isTransient(last.status)) {
        // auth/quota/validation — another model won't fix it
        failures.push(`${model}: HTTP ${last.status}`);
        return { ...last, failures };
      }
      // transient (429 / 5xx / network / timeout): retry once, then move on
      failures.push(`${model}: HTTP ${last.status}${attempt === 1 ? " retrying" : ""}`);
      if (attempt >= 2) break;
      if (Date.now() - t0 + backoff >= budget) break; // no time left to back off
      await sleep(backoff);
    }
  }
  if (!last) {
    last = { ok: false, model: MODELS[0], status: 0, message: "No models attempted", modelGone: false };
  }
  return { ...last, failures };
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
  const result = await generateWithFallback(key, buildPrompt(args), 160); // defaults: 8s budget, 0.8s backoff
  if (!result.ok) {
    // chain already logged every attempt as [llm] lines
    return null; // → built-in wording, results never break
  }
  return { text: result.text, model: result.model };
}

/* Admin diagnostic: prove the key + model chain work, with the exact error if not.
   NO prefix/length pre-check — Google decides whether the key is valid. */
export async function testAi(): Promise<
  { ok: true; model: string; ms: number; sample: string; note: string } | { ok: false; error: string }
> {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) {
    return { ok: false, error: "GEMINI_API_KEY is not set on this deployment (Vercel → Settings → Environment Variables → add it, then Redeploy)." };
  }
  const result = await generateWithFallback(key, "Reply with exactly the word: ready", 50);
  if (!result.ok) {
    let error = `Model ${result.model} → HTTP ${result.status}: ${result.message}`;
    if (result.failures.length > 1) error += ` · chain: ${result.failures.join(" · ")}`;
    if (/[\s"=]/.test(key)) {
      error += ` — tip: the value looks like it contains spaces, quotes, or "=". Paste only the key itself (new keys are ~53 chars starting with "AQ."; legacy ones are 39 chars starting with "AIza").`;
    }
    return { ok: false, error };
  }
  return {
    ok: true, model: result.model, ms: result.ms, sample: result.text.slice(0, 80),
    note: result.failures.length ? ` (after ${result.failures.join(" · ")})` : "",
  };
}

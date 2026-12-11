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
   · busy model (429/5xx, incl. "503 high demand") → move to the
     NEXT model immediately — retrying the busy one wastes budget;
     pass 2 gives every model a second chance if time remains;
   · single timeout/network error → next model (could be a blip);
   · TWO consecutive timeouts → the host is unreachable, stop;
   · retired model (404) or empty response → next model;
   · auth/quota error (400/401/403) → stop, another model won't
     help;
   · budget exhausted or all models failed → polishResults returns
     null → built-in wording is used.
   Each attempt waits patiently up to ~4s (generation under load
   can take seconds; a fast timeout would false-fail).
   Acceptance length is per path: the Test prompt expects a short
   answer ("ready") so minTextLen=1 there; real polish paragraphs
   must be ≥40 chars (minTextLen=40). Output budgets are generous
   (400/700 tokens) because "thinking" models can consume small
   budgets entirely and return empty content.
   The Test button runs a connectivity probe FIRST (dns → Gemini
   API GET → general internet control) so every failure is
   self-diagnosing: probe green + chain failing = Google-side
   load, not your setup.

   Model chain (Gemini Developer API):
   · gemini-3.6-flash        — first choice (answered consistently
   · gemini-3.1-flash-lite   — cheap long-lived fallback
   gemini-2.0-flash: shut down 2026-06-01 (404) — never used.
   gemini-3.8-flash: dropped from the chain after it repeatedly
   congested on free-tier accounts (503/timeouts) while 3.6
   answered — re-add only after live evidence says it's healthy.
   ============================================================ */
import type { PersonaResult, ScoreResult, Profile, BankDoc } from "./engine/types";
import { promises as dnsPromises } from "node:dns";

const BASE = "https://generativelanguage.googleapis.com/v1beta/models";
const MODELS = ["gemini-3.6-flash", "gemini-3.1-flash-lite"];

type Attempt =
  | { ok: true; text: string; model: string; ms: number }
  | { ok: false; model: string; status: number; message: string; modelGone: boolean };

type ChainOk = Attempt & { ok: true; failures: string[] };
type ChainFail = Attempt & { ok: false; failures: string[] };
export type ChainResult = ChainOk | ChainFail;

export type ChainOpts = {
  fetchImpl?: typeof fetch; // test injection
  budgetMs?: number;        // total wall-clock cap (default 8000)
  minTextLen?: number;      // minimum acceptable answer length (default 40)
};

const TRANSIENT = new Set([429, 500, 502, 503, 504]);
const isTransient = (status: number) => status === 0 || TRANSIENT.has(status); // 0 = network/timeout

async function generate(
  key: string, model: string, prompt: string, maxTokens: number, minTextLen: number,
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
    try {
      const parts = JSON.parse(bodyText)?.candidates?.[0]?.content?.parts ?? [];
      // skip "thinking" parts — only the visible answer counts
      text = parts.filter((p: any) => !p.thought).map((p: any) => p.text || "").join("").trim();
    } catch {}
    if (!text || text.length < minTextLen) {
      return {
        ok: false, model, status: 200,
        message: `Empty or too-short response (${text.length} chars, need ≥${minTextLen})`,
        modelGone: false,
      };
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
 * Walk the model chain: busy → next model immediately (pass 2 =
 * second chance for each if budget remains). Stops early on
 * non-retryable errors and on two consecutive timeouts.
 */
export async function generateWithFallback(
  key: string, prompt: string, maxTokens: number, opts: ChainOpts = {},
): Promise<ChainResult> {
  const fetchImpl = opts.fetchImpl ?? fetch;
  const budget = Math.max(1, opts.budgetMs ?? 8000);
  const minTextLen = opts.minTextLen ?? 40;
  const t0 = Date.now();
  const failures: string[] = [];
  let last: Attempt | null = null;
  let consecutiveTimeouts = 0;

  for (let pass = 1; pass <= 2; pass++) {
    for (const model of MODELS) {
      const elapsed = Date.now() - t0;
      if (elapsed >= budget) {
        failures.push(`gave up after ${budget}ms budget`);
        if (!last) {
          last = { ok: false, model: MODELS[0], status: 0, message: `No attempt made (${budget}ms budget)`, modelGone: false };
        }
        return { ...last, failures };
      }
      last = await generate(key, model, prompt, maxTokens, minTextLen, Math.min(4000, budget - elapsed), fetchImpl);
      if (last.ok) return { ...last, failures };
      console.error(`[llm] ${model} pass ${pass} failed (HTTP ${last.status}): ${last.message}`);

      if (last.status === 0) {
        consecutiveTimeouts++;
        if (consecutiveTimeouts >= 2) {
          failures.push(`${model}: two consecutive timeouts — server cannot reach Google, stopping`);
          return { ...last, failures };
        }
      } else {
        consecutiveTimeouts = 0;
      }
      if (last.status === 200) {
        failures.push(`${model}: empty response${pass === 2 ? " (2nd try)" : ""}`);
        continue;
      }
      if (last.modelGone) {
        failures.push(`${model}: retired (HTTP 404)`);
        continue;
      }
      if (!isTransient(last.status)) {
        // auth/quota/validation — another model won't fix it
        failures.push(`${model}: HTTP ${last.status}`);
        return { ...last, failures };
      }
      // busy/transient → straight to the next model (pass 2 = second chance)
      failures.push(`${model}: HTTP ${last.status}${pass === 2 ? " (2nd try)" : ""}`);
    }
  }
  if (!last) {
    last = { ok: false, model: MODELS[0], status: 0, message: "No models attempted", modelGone: false };
  }
  return { ...last, failures };
}

/* ---------- connectivity probe (admin diagnostics) ----------
   Answers "WHERE does it stall?" — DNS resolution, the Gemini API
   itself, and a general-internet control — in under ~2.1s worst
   case. Only used by the Test button, never in the results path. */

export type ProbeOpts = {
  fetchImpl?: typeof fetch;
  lookup?: (host: string) => Promise<Array<{ address: string; family: number }>>;
};

async function probeGet(
  fetchImpl: typeof fetch, url: string, timeoutMs: number, label: string, key?: string,
): Promise<{ line: string; status: number | null; message: string }> {
  const t0 = Date.now();
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), timeoutMs);
    const res = await fetchImpl(url, {
      method: "GET",
      headers: key ? { "x-goog-api-key": key } : {},
      signal: ctl.signal,
    });
    clearTimeout(timer);
    let message = "";
    if (!res.ok) {
      const b = await res.text();
      try { message = JSON.parse(b)?.error?.message || b.slice(0, 200); } catch { message = b.slice(0, 200); }
    }
    return { line: `${label} → HTTP ${res.status} in ${Date.now() - t0}ms`, status: res.status, message };
  } catch (e: any) {
    const why = e?.name === "AbortError" ? `TIMEOUT after ${timeoutMs}ms` : String(e?.message || e);
    return { line: `${label} → ${why} (${Date.now() - t0}ms)`, status: null, message: why };
  }
}

export async function probeConnectivity(key: string, opts: ProbeOpts = {}): Promise<{
  lines: string; apiStatus: number | null; apiMessage: string;
  reachable: boolean; keyRejected: boolean; hint: string;
}> {
  const fetchImpl = opts.fetchImpl ?? fetch;
  const lookup = opts.lookup ?? ((host: string) => dnsPromises.lookup(host, { all: true }));
  const parts: string[] = [];

  try {
    const t0 = Date.now();
    const addrs = await Promise.race([
      lookup("generativelanguage.googleapis.com"),
      new Promise<never>((_, rej) => setTimeout(() => rej(new Error("DNS timeout")), 800)),
    ]);
    parts.push(`dns → ${addrs.map((a) => `v${a.family} ${a.address}`).join(", ") || "none"} (${Date.now() - t0}ms)`);
  } catch (e: any) {
    parts.push(`dns → FAILED: ${String(e?.message || e)}`);
  }

  const api = await probeGet(fetchImpl, "https://generativelanguage.googleapis.com/v1beta/models", 1800, "Gemini API", key);
  parts.push(api.line);
  const net = await probeGet(fetchImpl, "https://www.google.com/generate_204", 1000, "general internet");
  parts.push(net.line);

  const reachable = api.status !== null;
  const internetOk = net.status !== null && net.status < 400;
  let hint = "";
  if (!reachable && internetOk) {
    hint = " → the server reaches the internet but NOT Google's Gemini API (transient route problem? run Test again; if it persists check status.cloud.google.com and your Vercel function region)";
  } else if (!reachable && !internetOk) {
    hint = " → the server has no working outbound internet right now";
  }
  return {
    lines: parts.join(" | "), apiStatus: api.status, apiMessage: api.message,
    reachable, keyRejected: api.status === 400 || api.status === 401 || api.status === 403, hint,
  };
}

/* ---------- prompts + production polish ---------- */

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
  // 700 tokens: thinking models can burn small budgets and return empty content
  const result = await generateWithFallback(key, buildPrompt(args), 700, { minTextLen: 40 });
  if (!result.ok) {
    // chain already logged every attempt as [llm] lines
    return null; // → built-in wording, results never break
  }
  return { text: result.text, model: result.model };
}

/* Admin diagnostic: probe FIRST (fast, definitive), then chain.
   NO prefix/length pre-check — Google decides whether the key is valid. */
export async function testAi(): Promise<
  { ok: true; model: string; ms: number; sample: string; note: string } | { ok: false; error: string }
> {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) {
    return { ok: false, error: "GEMINI_API_KEY is not set on this deployment (Vercel → Settings → Environment Variables → add it, then Redeploy)." };
  }
  const tip = /[\s"=]/.test(key)
    ? ` — tip: the value contains spaces, quotes, or "=". Paste only the key itself (new keys are ~53 chars starting with "AQ."; legacy ones are 39 chars starting with "AIza").`
    : "";
  const t0 = Date.now();
  const probe = await probeConnectivity(key);

  // key rejected by Google itself → exact error, no need to run the chain
  if (probe.keyRejected) {
    return { ok: false, error: `Google rejected the key → HTTP ${probe.apiStatus}: ${probe.apiMessage} · probe: ${probe.lines}${tip}` };
  }
  // host unreachable → the chain would just time out; report the diagnosis instead
  if (!probe.reachable) {
    return { ok: false, error: `Cannot reach Google's Gemini API from this server · probe: ${probe.lines}${probe.hint}${tip}` };
  }

  // probe proved key + route; chain gets the remaining, generous time.
  // minTextLen=1: the test prompt expects a SHORT answer ("ready").
  const chainBudget = Math.min(7000, Math.max(3000, 8300 - (Date.now() - t0)));
  const result = await generateWithFallback(key, "Reply with exactly the word: ready", 400, {
    budgetMs: chainBudget, minTextLen: 1,
  });
  if (!result.ok) {
    let error = `Model ${result.model} → HTTP ${result.status}: ${result.message}`;
    if (result.failures.length > 1) error += ` · chain: ${result.failures.join(" · ")}`;
    error += ` · probe: ${probe.lines}`;
    if (probe.apiStatus === 200 && (result.status === 0 || result.status === 429 || result.status >= 500)) {
      error += " → Google is reachable and your key is valid (probe HTTP 200); the generation endpoint is just busy/slow right now — wait a minute and run Test again. Results meanwhile use the built-in wording.";
    }
    return { ok: false, error: error + tip };
  }
  return {
    ok: true, model: result.model, ms: result.ms, sample: result.text.slice(0, 80),
    note: result.failures.length ? ` (after ${result.failures.join(" · ")})` : "",
  };
}

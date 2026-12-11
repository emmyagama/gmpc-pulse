/* ============================================================
   OPTIONAL AI POLISH — Google AI Studio (Gemini) free tier.
   Rewrites the results intro paragraph to sound tailored to the
   persona + industry + scores. NEVER touches scores or selection;
   failures fall back silently to authored copy.
   ============================================================ */
import type { PersonaResult, ScoreResult, Profile, BankDoc } from "./engine/types";

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent";

export async function polishResults(args: {
  scores: ScoreResult;
  persona: PersonaResult;
  profile: Profile;
  bank: BankDoc;
  priorities: string[];
}): Promise<{ text: string; model: string } | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  const { scores, persona, profile, bank, priorities } = args;
  const personaCopy = bank.personas[persona.key];

  const dimsLine = scores.dims.filter((d) => d.pct != null)
    .map((d) => `${d.short} ${d.pct}`).join(", ");

  const prompt = [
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

  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 9000);
    const res = await fetch(`${ENDPOINT}?key=${key}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: ctl.signal,
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { maxOutputTokens: 160, temperature: 0.7 },
      }),
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!text || text.length < 40) return null;
    return { text, model: "gemini-2.0-flash" };
  } catch {
    return null;
  }
}

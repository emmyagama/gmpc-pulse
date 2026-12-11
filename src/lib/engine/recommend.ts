import type { BankDoc, PersonaResult, RecommendationItem, ScoreResult } from "./types";

/* ============================================================
   RECOMMENDATION ASSEMBLY
   dimension score → tier → library text, then persona framing:
   · firefighter → "top 3 urgent fixes" ordering, 24–48h wins first
   · guardian    → exposure/protection framing
   · optimizer   → measure-this metric line
   · visionary   → scale/readiness framing
   ============================================================ */

export function tierFor(pct: number | null): "low" | "mid" | "high" {
  if (pct == null) return "mid";
  if (pct < 60) return "low";
  if (pct < 80) return "mid";
  return "high";
}

const PERSONA_ACTION_HINT: Record<PersonaResult["key"], string> = {
  firefighter: "Do the first action within 48 hours — it is the cheapest win on this list.",
  guardian: "Treat this as exposure reduction: the goal is removing a future shock, not chasing growth.",
  optimizer: "Put a number against each action before you start, so you can tell whether it worked.",
  visionary: "View this as scaffolding for scale — each fix raises what the business can absorb.",
};

export function buildRecommendations(
  scores: ScoreResult,
  persona: PersonaResult,
  bank: BankDoc
): RecommendationItem[] {
  const items: RecommendationItem[] = [];
  for (const d of scores.dims) {
    if (d.pct == null) continue;
    const tier = tierFor(d.pct);
    const lib = bank.recommendations[d.id]?.[tier];
    if (!lib) continue;
    let actions = [...lib.actions];
    // firefighter: only the two quickest wins, explicitly ordered
    if (persona.key === "firefighter" && tier === "low") actions = actions.slice(0, 2);
    items.push({
      dimId: d.id, dimName: d.name, tier, title: lib.title,
      actions, insight: lib.insight, service: d.service, pct: d.pct,
    });
  }
  // weakest first
  items.sort((a, b) => (a.pct ?? 99) - (b.pct ?? 99));
  return items;
}

/* Top N priority areas as simple dim refs (for hero + report). */
export function topPriorities(scores: ScoreResult, n = 3) {
  return scores.dims
    .filter((d) => d.pct != null)
    .sort((a, b) => (a.pct as number) - (b.pct as number))
    .slice(0, n);
}

export function personaHint(key: PersonaResult["key"]): string {
  return PERSONA_ACTION_HINT[key];
}

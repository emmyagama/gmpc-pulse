import type { BankDoc, Profile, Selection, FollowupRule } from "./types";

/* ============================================================
   ADAPTIVE SELECTION ENGINE
   profile (industry, size, age, role, registration) →
     · which conditional packs fire
     · which questions are skipped as not-applicable
     · the dimension order (pain-first)
     · live follow-up rules
   Pure & deterministic — the same profile always yields the
   same selection. Nothing here touches scoring.
   ============================================================ */

function hasStaff(p: Profile) {
  return !!p.employees && p.employees !== "Just me";
}
function isScaled(p: Profile) {
  return ["10–49 employees (small)", "50–199 employees (medium)", "200+"].includes(p.employees || "");
}
function isStartup(p: Profile) {
  return p.years === "Startup (<2 yrs)";
}
function isMature(p: Profile) {
  return p.years === "2–5 years" || p.years === "5+ years";
}
function registeredYes(p: Profile) {
  return p.registered === "Registered & current" || p.registered === "Registered, but behind on filings";
}
function turnoverAtLeastSmall(p: Profile) {
  const i = ["Under ₦3m a year", "₦3m – ₦25m a year", "₦25m – ₦100m a year", "₦100m – ₦1bn a year", "Above ₦1bn a year", "Prefer not to say"]
    .indexOf(p.turnover || "");
  return i >= 2; // ₦25m+
}

export function selectFor(profile: Profile, bank: BankDoc): Selection {
  const packs = new Set<string>();
  const skipped: { id: string; reason: string }[] = [];

  /* ---- pack rules (industry / size / age / registration driven) ---- */
  if (isScaled(profile)) packs.add("team");
  if (isMature(profile)) packs.add("maturity");
  if (isStartup(profile)) packs.add("startup");
  if (isScaled(profile) || (profile.years === "5+ years")) packs.add("bench");
  if (registeredYes(profile) || turnoverAtLeastSmall(profile)) {
    packs.add("facility");
    packs.add("governance");
  }
  if (profile.role === "Founder / CEO" && !registeredYes(profile) && !isScaled(profile)) {
    packs.add("governance"); // solo founders still answer who decides
  }
  if (registeredYes(profile) || isScaled(profile) || ["Fashion & apparel", "Retail & distribution", "Food & beverage", "Technology & SaaS", "Healthcare & pharmacy"].includes(profile.sector || "")) {
    packs.add("brand");
  }
  if (isMature(profile) || ["Retail & distribution", "Food & beverage", "Healthcare & pharmacy", "Education & training"].includes(profile.sector || "")) {
    packs.add("repeat");
  }
  // sector-specific compliance packs
  if (["Food & beverage", "Healthcare & pharmacy", "Manufacturing", "Agriculture & agro-processing"].includes(profile.sector || "")) packs.add("sec-nafdac");
  if (profile.sector === "Financial services") packs.add("sec-fin");
  if (profile.sector === "Construction & interiors") packs.add("sec-con");
  if (profile.sector === "Education & training") packs.add("sec-edu");

  /* ---- candidate questions: core, or in a fired pack ---- */
  const candidates = bank.questions.filter((q) =>
    !q.followup && (q.core || (q.pack && packs.has(q.pack)))
  );

  /* ---- not-applicable rules (intelligent N/A — excluded from scoring) ---- */
  const naRules: { test: boolean; ids: string[]; reason: string }[] = [
    { test: !hasStaff(profile), ids: ["p2", "p4", "s2"], reason: "No staff yet" },
    { test: isStartup(profile), ids: ["g5", "g2", "g4"], reason: "Business under 2 years old" },
  ];
  const skipIds = new Set<string>();
  for (const rule of naRules) {
    if (!rule.test) continue;
    for (const id of rule.ids) {
      if (candidates.some((q) => q.id === id)) {
        skipIds.add(id);
        skipped.push({ id, reason: rule.reason });
      }
    }
  }

  /* ---- build sections: surviving candidates, per dimension ---- */
  const byDim = new Map<string, string[]>();
  for (const dim of bank.dimensions) byDim.set(dim.id, []);
  for (const q of candidates) {
    if (skipIds.has(q.id)) continue;
    byDim.get(q.dim)?.push(q.id);
  }

  /* ---- pain-first ordering ---- */
  const wantsFinanceFirst = isStartup(profile) || profile.records === "Estimated" || profile.records === "Unavailable" ||
    profile.registered === "Registered, but behind on filings" || profile.registered === "Not registered yet";
  const base = ["strategy", "finance", "customers", "operations", "people", "compliance", "growth"];
  const order = wantsFinanceFirst ? ["finance", "strategy", "customers", "operations", "people", "compliance", "growth"] : base;
  // keep only dims that still have questions
  const finalOrder = order.filter((d) => (byDim.get(d) || []).length > 0);

  const sections = finalOrder.map((dim) => ({ dim, questions: byDim.get(dim) || [] }));

  /* ---- live follow-up rules (client injects `then` when `if` matches) ---- */
  const followups: FollowupRule[] = [
    { if: { q: "f1", lte: 1 }, then: "fuf", because: "Because you rarely review cash — what do you rely on instead?" },
    { if: { q: "c2", lte: 1 }, then: "fuc", because: "Because new business is hard to trace — where did your last three customers come from?" },
  ];
  // drop rules whose trigger question was skipped
  const activeFollowups = followups.filter((f) => !skipIds.has(f.if.q));

  const expectedCount = sections.reduce((a, s) => a + s.questions.length, 0);

  return { order: finalOrder, sections, skipped, packs: [...packs].sort(), followups: activeFollowups, expectedCount };
}

/* Which follow-ups should currently be visible given answers so far? */
export function activeFollowups(selection: Selection, answers: Record<string, { p: number | null }>): string[] {
  const out: string[] = [];
  for (const f of selection.followups) {
    const a = answers[f.if.q];
    if (!a || a.p == null) continue;
    const cond = f.if;
    const hit = cond.lte != null ? a.p <= cond.lte : cond.eq != null ? a.p === cond.eq : false;
    if (hit) out.push(f.then);
  }
  return out;
}

/* The full set of question ids the user has been shown (sections + injected follow-ups). */
export function shownQuestionIds(selection: Selection, answers: Record<string, { p: number | null }>): string[] {
  const ids: string[] = [];
  for (const s of selection.sections) ids.push(...s.questions);
  ids.push(...activeFollowups(selection, answers));
  return ids;
}

/* ---- SMART PREFILL: what the system suggests before questions start ---- */
export type PrefillSuggestion = {
  turnover?: { value: string; why: string };
  records?: { value: string; why: string };
  branches?: { value: number; why: string };
  obligations: { list: string[]; why: string };
};

export function suggestPrefill(profile: Profile, bank: BankDoc): PrefillSuggestion {
  const pf = bank.prefill;
  const out: PrefillSuggestion = { obligations: { list: [], why: "" } };

  const size = profile.employees || "Just me";
  const ti = (pf.turnoverSuggestionBySize as Record<string, number>)[size];
  if (ti != null && !profile.turnover) {
    out.turnover = { value: pf.turnoverOptions[ti], why: `Businesses your size typically land here — confirm or change it.` };
  }
  if (!profile.records) {
    let ri = (pf.recordsSuggestionBySize as Record<string, number>)[size] ?? 1;
    const rule = pf.recordsMaturityRule;
    if (rule.years.includes(profile.years || "") && !rule.excludeSizes.includes(size)) ri = rule.value;
    out.records = { value: pf.recordsOptions[ri], why: ri === 0 ? "At your scale, prepared accounts are the norm — confirm." : "Most businesses at your stage keep estimates — confirm or upgrade." };
  }
  if (profile.branches == null) {
    out.branches = { value: pf.defaults.branches, why: "Default single location — add branches if you have them." };
  }
  const obl = (pf.obligationsBySector as Record<string, string[]>)[profile.sector || ""];
  if (obl) {
    out.obligations = { list: obl, why: `${profile.sector} businesses in Nigeria usually need these — tick the ones you already have.` };
  }
  return out;
}

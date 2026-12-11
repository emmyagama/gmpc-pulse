import type { Answers, BankDoc, PersonaResult, ScoreResult } from "./types";

/* ============================================================
   PERSONA INFERENCE — the four psychographic profiles from the
   B2B market-data doc, inferred from the answer pattern.
   Pure rules, deterministic, evidence strings for transparency.
   ============================================================ */

export function detectPersona(scores: ScoreResult, answers: Answers, bank: BankDoc): PersonaResult {
  const pct = (id: string) => scores.dims.find((d) => d.id === id)?.pct;
  const fin = pct("finance") ?? 50;
  const ops = pct("operations") ?? 50;
  const comp = pct("compliance") ?? 50;
  const growth = pct("growth") ?? 50;
  const strat = pct("strategy") ?? 50;
  const cust = pct("customers") ?? 50;

  const sub: Record<PersonaResult["key"], number> = { optimizer: 0, firefighter: 0, guardian: 0, visionary: 0 };
  const ev: Record<PersonaResult["key"], string[]> = { optimizer: [], firefighter: [], guardian: [], visionary: [] };

  // Firefighter: cash pain + operational sprawl
  if (fin <= 49) { sub.firefighter += 2; ev.firefighter.push(`Finance scores ${fin}/100 — cash is under pressure`); }
  if (fin <= 39) sub.firefighter += 1;
  if (ops <= 49) { sub.firefighter += 1; ev.firefighter.push(`Operations ${ops}/100 — daily work is eating the business`); }
  if (scores.verify.length >= 3) { sub.firefighter += 1; ev.firefighter.push("Several strong answers without records behind them"); }

  // Guardian: compliance strong or the fear is regulatory, growth cautious
  if (comp >= 65) { sub.guardian += 2; ev.guardian.push(`Compliance ${comp}/100 — protection is a priority`); }
  if (growth <= 49 && comp >= 55) { sub.guardian += 1; ev.guardian.push("Solid compliance but cautious on growth"); }
  if (bank.questions.some((q) => q.kp && q.id === "r1") && (answers.r1?.p ?? 2) >= 3 && (answers.r5?.p ?? 2) >= 2) {
    sub.guardian += 1; ev.guardian.push("Registration and protection answers are deliberate");
  }

  // Optimizer: evidence discipline + systemised operations/finance
  let evidenced = 0, strong = 0;
  for (const a of Object.values(answers)) {
    if (!a || a.p == null) continue;
    if (a.p >= 2) strong++;
    if (a.ev === "rec" || a.ev === "see") evidenced++;
  }
  const evRatio = strong ? evidenced / strong : 0;
  if (evRatio >= 0.6 && strong >= 5) { sub.optimizer += 2; ev.optimizer.push(`${Math.round(evRatio * 100)}% of your strong answers are backed by records or direct observation`); }
  if (ops >= 65) { sub.optimizer += 1; ev.optimizer.push(`Operations ${ops}/100 — systems over heroics`); }
  if (fin >= 65) { sub.optimizer += 1; ev.optimizer.push(`Finance ${fin}/100 — numbers are reviewed`); }

  // Visionary: strategy + growth strong, maturity in business
  if (strat >= 65 && growth >= 65) { sub.visionary += 2; ev.visionary.push(`Strategy ${strat}/100 and Growth ${growth}/100 — built for scale`); }
  if (growth >= 60) sub.visionary += 1;
  if (cust >= 60) { sub.visionary += 1; ev.visionary.push(`Customers ${cust}/100 — market position is working`); }
  if (scores.overall != null && scores.overall >= 65) sub.visionary += 1;

  // Default leanings when everything is flat
  if (Object.values(sub).every((v) => v === 0)) {
    if ((scores.overall ?? 50) < 45) { sub.firefighter = 1; ev.firefighter.push("Overall score points to immediate pressure"); }
    else { sub.optimizer = 1; ev.optimizer.push("Even profile — defaulting to an evidence-first reading"); }
  }

  let key: PersonaResult["key"] = "optimizer";
  let best = -1;
  // stable tie-break order: firefighter, guardian, optimizer, visionary
  const order: PersonaResult["key"][] = ["firefighter", "guardian", "optimizer", "visionary"];
  for (const k of order) if (sub[k] > best) { best = sub[k]; key = k; }
  const total = Object.values(sub).reduce((a, b) => a + b, 0) || 1;
  return { key, confidence: Math.round((best / total) * 100), evidence: ev[key] };
}

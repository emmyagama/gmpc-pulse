import type { Answers, BankDoc, DimScore, ScoreResult, Selection } from "./types";

/* ============================================================
   SCORING ENGINE — pure, deterministic, unit-tested.
   Dimension score = points earned ÷ maximum points × 100
   Overall = weighted average of dimension scores (equal at launch)
   Only questions actually shown & answered count. Questions
   skipped as not-applicable are excluded from the denominator.
   ============================================================ */

export function bandFor(score: number, bank: BankDoc) {
  return bank.bands.find((b) => score >= b.min && score <= b.max) || bank.bands[0];
}

export function scoreAssessment(
  answers: Answers,
  selection: Selection,
  bank: BankDoc
): ScoreResult {
  const qById = new Map(bank.questions.map((q) => [q.id, q]));
  const weights = new Map(bank.dimensions.map((d) => [d.id, d.weight]));

  // every question that was shown (sections + injected follow-ups that got answered)
  const shownSet = new Set<string>();
  for (const s of selection.sections) for (const id of s.questions) shownSet.add(id);
  for (const q of bank.questions) {
    if (q.followup && answers[q.id] != null) shownSet.add(q.id);
  }

  const dims: DimScore[] = [];
  for (const dim of bank.dimensions) {
    const ids = [...shownSet].filter((id) => qById.get(id)?.dim === dim.id);
    let earned = 0, max = 0, n = 0, ns = 0;
    for (const id of ids) {
      const q = qById.get(id)!;
      const a = answers[id];
      if (!a || a.p == null) { ns++; continue; }
      earned += a.p;
      max += 4; // every option set is 0–4; max per question = 4
      n++;
    }
    const pct = n >= 2 && max > 0 ? Math.round((earned / max) * 100) : null;
    dims.push({
      id: dim.id, name: dim.name, short: dim.short, pct,
      earned, max, n, ns, weight: weights.get(dim.id) ?? 1,
      service: dim.service, blurb: dim.blurb,
    });
  }

  const scored = dims.filter((d) => d.pct !== null);
  const wsum = scored.reduce((a, d) => a + d.weight, 0);
  const overall = scored.length
    ? Math.round(scored.reduce((a, d) => a + (d.pct as number) * d.weight, 0) / wsum)
    : null;

  // key-practice index (kp-flagged questions)
  const kpQs = bank.questions.filter((q) => q.kp && shownSet.has(q.id));
  let kpE = 0, kpN = 0;
  for (const q of kpQs) {
    const a = answers[q.id];
    if (a && a.p != null) { kpE += a.p; kpN++; }
  }
  const kp = kpN ? Math.round((kpE / (kpN * 4)) * 100) : null;

  // verification flags: strong claim (p≥3) without evidence of a record/observation
  const verify: { qid: string; q: string; choice: string }[] = [];
  for (const q of bank.questions) {
    if (!shownSet.has(q.id)) continue;
    const a = answers[q.id];
    if (a && a.p != null && a.p >= 3 && a.ev !== "rec" && a.ev !== "see") {
      const opt = q.options.find((x) => x.p === a.p);
      verify.push({ qid: q.id, q: q.q, choice: opt ? opt.t : "" });
    }
  }

  const band = overall != null ? bandFor(overall, bank) : null;
  return {
    dims, overall, band, kp, verify,
    answered: Object.values(answers).filter((a) => a && a.p != null).length,
    shown: shownSet.size,
  };
}

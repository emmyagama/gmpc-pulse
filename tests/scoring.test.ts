import { test } from "node:test";
import assert from "node:assert/strict";
import { defaultBank } from "../src/lib/bank";
import { selectFor, activeFollowups, suggestPrefill } from "../src/lib/engine/select";
import { scoreAssessment } from "../src/lib/engine/scoring";
import { detectPersona } from "../src/lib/engine/persona";
import { buildRecommendations, topPriorities, tierFor } from "../src/lib/engine/recommend";
import type { Answers, Profile } from "../src/lib/engine/types";

const bank = defaultBank();

const microSolo: Profile = {
  role: "Founder / CEO", sector: "Retail & distribution", employees: "Just me",
  years: "Startup (<2 yrs)", state: "FCT — Abuja", registered: "Not registered yet",
};

const mediumReg: Profile = {
  role: "Founder / CEO", sector: "Manufacturing", employees: "50–199 employees (medium)",
  years: "5+ years", state: "Lagos", registered: "Registered & current",
  turnover: "₦100m – ₦1bn a year", records: "Actual — prepared accounts", branches: 3,
};

function answerAll(sel: ReturnType<typeof selectFor>, p: number): Answers {
  const a: Answers = {};
  for (const s of sel.sections) for (const id of s.questions) a[id] = { p };
  return a;
}

test("selection: micro solo startup gets core questions only, no team/facility packs", () => {
  const sel = selectFor(microSolo, bank);
  assert.ok(!sel.packs.includes("team"));
  assert.ok(!sel.packs.includes("facility"));
  assert.ok(sel.packs.includes("startup"));
  const all = sel.sections.flatMap((s) => s.questions);
  assert.ok(!all.includes("p2"), "no JD question without staff");
  assert.ok(!all.includes("p4"), "no churn question without staff");
  assert.ok(all.includes("g6"), "startup time-split question present");
  assert.ok(!all.includes("g5"), "bench question skipped for startups");
  // every dim represented
  assert.equal(sel.order.length, 7);
  // realistic length: 15–28 questions
  assert.ok(all.length >= 15 && all.length <= 28, `got ${all.length}`);
});

test("selection: medium registered manufacturer gets the deep packs", () => {
  const sel = selectFor(mediumReg, bank);
  const all = sel.sections.flatMap((s) => s.questions);
  for (const id of ["p2", "p4", "s2", "o5", "f5", "c3", "c4", "r3", "r5", "r6n", "g2", "g4", "g5"]) {
    assert.ok(all.includes(id), `expected ${id} for medium registered manufacturer`);
  }
  assert.ok(!all.includes("g6"), "no startup question for a 5+ year business");
  assert.ok(all.length >= 30 && all.length <= 42, `deep profile length ${all.length}`);
  // pain-first not triggered (actual records, registered current, mature)
  assert.equal(sel.order[0], "strategy");
});

test("selection: finance-first ordering for startup with estimated records", () => {
  const sel = selectFor({ ...microSolo, records: "Estimated" }, bank);
  assert.equal(sel.order[0], "finance");
});

test("selection: follow-up rules attach to the right trigger and skip untriggered", () => {
  const sel = selectFor(microSolo, bank);
  assert.equal(sel.followups.length, 2);
  const none = activeFollowups(sel, {});
  assert.deepEqual(none, []);
  const triggered = activeFollowups(sel, { f1: { p: 1 }, c2: { p: 4 } });
  assert.deepEqual(triggered, ["fuf"]);
});

test("scoring: all-max answers → every dimension 100, overall 100, band thriving", () => {
  const sel = selectFor(mediumReg, bank);
  const answers = answerAll(sel, 4);
  for (const a of Object.values(answers)) a.ev = "rec"; // strong answers backed by records
  const r = scoreAssessment(answers, sel, bank);
  for (const d of r.dims) assert.equal(d.pct, 100, d.id);
  assert.equal(r.overall, 100);
  assert.equal(r.band?.key, "thriving");
  assert.equal(r.kp, 100);
  assert.equal(r.verify.length, 0);
});

test("scoring: hand-calculated mixed case (exact numbers)", () => {
  const sel = selectFor(mediumReg, bank);
  const answers = answerAll(sel, 4);
  // flip known answers: s1→2 (finance? no s1=strategy), f1→1, r1→0, g1→3
  answers.s1 = { p: 2 };   // strategy: 3 core + s2 + s5 = 5 questions, one at 2 → earned 14+2=16? compute below
  answers.f1 = { p: 1 };   // finance: f1,f2,f3,f4,f5 = 5 qs → 4*4+1 = 17/20
  answers.r1 = { p: 0 };   // compliance: r1,r2,r3,r4,r5,r6n = 6 qs → 5*4+0 = 20/24
  answers.g1 = { p: 3 };   // growth: g1,g2,g3,g4,g5 = 5 qs → 4*4+3 = 19/20
  const r = scoreAssessment(answers, sel, bank);
  const get = (id: string) => r.dims.find((d) => d.id === id)!;

  // strategy: s1=2,s2=4,s3=4,s4=4,s5=4 → 18/20 → 90
  assert.equal(get("strategy").pct, 90);
  // finance: 17/20 → 85
  assert.equal(get("finance").pct, 85);
  // compliance: r1=0 rest 4 → 20/24 → 83.33 → 83
  assert.equal(get("compliance").pct, 83);
  // growth: 19/20 → 95
  assert.equal(get("growth").pct, 95);
  // others untouched at 100
  assert.equal(get("people").pct, 100);
  assert.equal(get("operations").pct, 100);
  assert.equal(get("customers").pct, 100);

  // overall = mean of 7 dims: (90+100+100+85+100+83+95)/7 = 653/7 = 93.285… → 93
  assert.equal(r.overall, 93);
  assert.equal(r.band?.key, "thriving");
});

test("scoring: unanswered questions are excluded, not zeroed", () => {
  const sel = selectFor(mediumReg, bank);
  const answers = answerAll(sel, 4);
  delete answers.f5; // one finance question never answered
  delete answers.f4;
  const r = scoreAssessment(answers, sel, bank);
  const fin = r.dims.find((d) => d.id === "finance")!;
  // f1,f2,f3 answered at 4 → 12/12 = 100; f4,f5 excluded
  assert.equal(fin.pct, 100);
  assert.equal(fin.n, 3);
  assert.equal(fin.ns, 2);
});

test("scoring: dimension with fewer than 2 answers is null and drops out of overall", () => {
  const sel = selectFor(mediumReg, bank);
  const answers = answerAll(sel, 4);
  delete answers.g2; delete answers.g3; delete answers.g4; delete answers.g5; // growth left with g1 only
  const r = scoreAssessment(answers, sel, bank);
  const growth = r.dims.find((d) => d.id === "growth")!;
  assert.equal(growth.pct, null);
  // overall = mean of remaining 6 = (100*6 + 100)/... all others 100 → 100
  assert.equal(r.overall, 100);
  // 6 scored dims contribute
  assert.equal(r.dims.filter((d) => d.pct != null).length, 6);
});

test("scoring: weights adjust the overall (weighted average)", () => {
  const weighted = { ...bank, dimensions: bank.dimensions.map((d) => d.id === "finance" ? { ...d, weight: 3 } : d) };
  const sel = selectFor(mediumReg, weighted);
  const answers = answerAll(sel, 4);
  answers.f1 = { p: 0 }; // finance 4×4+0=16/20 → 80, weight 3; others 100 weight 1
  const r = scoreAssessment(answers, sel, weighted);
  // (100*6*1 + 80*3) / (6+3) = 840/9 = 93.33 → 93
  assert.equal(r.overall, 93);
});

test("scoring: verify flags fire for strong answers without evidence", () => {
  const sel = selectFor(mediumReg, bank);
  const answers = answerAll(sel, 4);
  for (const a of Object.values(answers)) a.ev = "rec"; // all evidenced
  let r = scoreAssessment(answers, sel, bank);
  assert.equal(r.verify.length, 0);
  answers.s1 = { p: 4 }; // strong claim, no evidence
  r = scoreAssessment(answers, sel, bank);
  assert.equal(r.verify.length, 1);
  assert.equal(r.verify[0].qid, "s1");
});

test("scoring: kp index tracks key-practice questions only", () => {
  const sel = selectFor(mediumReg, bank);
  const answers = answerAll(sel, 4);
  answers.f1 = { p: 0 }; answers.r1 = { p: 0 }; // 2 of 6 kp at 0
  const r = scoreAssessment(answers, sel, bank);
  // 6 kp questions (s1,f1,f4,r1,o4,c1,g1 → check bank flags: s1,f1,f4,r1,o4,c1,g1 = 7?) — compute from bank
  const kpIds = bank.questions.filter((q) => q.kp && sel.sections.some((s) => s.questions.includes(q.id)));
  const kpCount = kpIds.length;
  const zeros = kpIds.filter((q) => q.id === "f1" || q.id === "r1").length;
  const expected = Math.round(((kpCount - zeros) * 4 / (kpCount * 4)) * 100);
  assert.equal(r.kp, expected);
});

test("persona: cash-strapped, unevidenced pattern → firefighter", () => {
  const sel = selectFor(microSolo, bank);
  const answers = answerAll(sel, 1); // weak across the board
  answers.f1 = { p: 0 }; answers.f2 = { p: 0 };
  const r = scoreAssessment(answers, sel, bank);
  const p = detectPersona(r, answers, bank);
  assert.equal(p.key, "firefighter");
  assert.ok(p.evidence.length > 0);
});

test("persona: systemised + evidenced → optimizer; strong strategy+growth → visionary", () => {
  const sel = selectFor(mediumReg, bank);
  const answers = answerAll(sel, 4);
  for (const a of Object.values(answers)) a.ev = "rec";
  const r = scoreAssessment(answers, sel, bank);
  const p = detectPersona(r, answers, bank);
  assert.ok(p.key === "optimizer" || p.key === "visionary", `got ${p.key}`);
});

test("recommendations: tiers and persona framing", () => {
  assert.equal(tierFor(30), "low");
  assert.equal(tierFor(60), "mid");
  assert.equal(tierFor(80), "high");
  const sel = selectFor(mediumReg, bank);
  const answers = answerAll(sel, 1);
  const r = scoreAssessment(answers, sel, bank);
  const persona = detectPersona(r, answers, bank);
  const recs = buildRecommendations(r, persona, bank);
  assert.ok(recs.length >= 5, `recs for ${recs.length} dims`);
  // weakest first
  for (let i = 1; i < recs.length; i++) assert.ok((recs[i].pct ?? 0) >= (recs[i - 1].pct ?? 99));
  // firefighter low-tier keeps only 2 actions
  if (persona.key === "firefighter") {
    const low = recs.find((x) => x.tier === "low");
    if (low) assert.equal(low.actions.length, 2);
  }
  const tops = topPriorities(r, 3);
  assert.equal(tops.length, 3);
  assert.ok((tops[0].pct ?? 99) <= (tops[1].pct ?? 99));
});

test("prefill: turnover + records + obligations suggested from profile", () => {
  const s = suggestPrefill({ sector: "Food & beverage", employees: "10–49 employees (small)", years: "2–5 years" }, bank);
  assert.equal(s.turnover?.value, "₦25m – ₦100m a year");
  assert.equal(s.records?.value, "Estimated"); // small + 2–5y: estimates are the norm
  assert.ok(s.obligations.list.includes("NAFDAC licence"));
  const s2 = suggestPrefill({ sector: "Technology & SaaS", employees: "Just me", years: "Startup (<2 yrs)" }, bank);
  assert.equal(s2.turnover?.value, "Under ₦3m a year");
  assert.equal(s2.records?.value, "Estimated");
  assert.ok(s2.obligations.list.includes("NDPA data-protection registration"));
});

test("follow-up injection adds the follow-up question to scoring", () => {
  const sel = selectFor(microSolo, bank);
  const answers = answerAll(sel, 4);
  answers.f1 = { p: 0 };
  answers.fuf = { p: 2 }; // injected follow-up answered
  const r = scoreAssessment(answers, sel, bank);
  const fin = r.dims.find((d) => d.id === "finance")!;
  // finance core for solo: f1..f4 (no facility pack) = 4 qs + fuf = 5
  // earned: f1=0, f2=4, f3=4, f4=4, fuf=2 → 14/20 → 70
  assert.equal(fin.n, 5);
  assert.equal(fin.pct, 70);
});

import type { BankDoc } from "../bank";

export type Profile = {
  name?: string;
  business?: string;
  email?: string;
  phone?: string;
  role?: string;
  sector?: string;
  employees?: string;
  years?: string;
  state?: string;
  registered?: string;
  turnover?: string;
  records?: string;
  branches?: number;
  obligations?: string[]; // which sector obligations the user confirmed they have
  consent?: boolean;
};

export type Answer = { p: number | null; ev?: string; note?: string };

export type Answers = Record<string, Answer>;

export type Section = {
  dim: string;
  questions: string[]; // question ids in display order (includes injected follow-ups)
};

export type Selection = {
  order: string[]; // dimension ids
  sections: Section[];
  skipped: { id: string; reason: string }[];
  packs: string[]; // which conditional packs fired — for admin insight
  followups: FollowupRule[]; // rules the client evaluates live
  expectedCount: number;
};

export type FollowupRule = {
  if: { q: string; lte?: number; eq?: number };
  then: string;
  because: string;
};

export type DimScore = {
  id: string;
  name: string;
  short: string;
  pct: number | null;
  earned: number;
  max: number;
  n: number;
  ns: number; // not shown / unanswered
  weight: number;
  service: string;
  blurb: string;
};

export type ScoreResult = {
  dims: DimScore[];
  overall: number | null;
  band: { key: string; label: string; tint: string; note: string; min: number; max: number } | null;
  kp: number | null; // key-practice index 0-100
  verify: { qid: string; q: string; choice: string }[]; // strong claims without evidence
  answered: number;
  shown: number;
};

export type PersonaResult = {
  key: "optimizer" | "firefighter" | "guardian" | "visionary";
  confidence: number;
  evidence: string[];
};

export type RecommendationItem = {
  dimId: string;
  dimName: string;
  tier: "low" | "mid" | "high";
  title: string;
  actions: string[];
  insight: string;
  service: string;
  pct: number | null;
};

export type { BankDoc };

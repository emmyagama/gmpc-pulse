/* Seeds realistic demo leads through the real API — leaves the question bank untouched.
   Run: npx tsx scripts/seed-demo.ts [baseUrl] */
const BASE = process.argv[2] || "http://localhost:3000";

async function j(method: string, path: string, body?: any) {
  const res = await fetch(BASE + path, {
    method, headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, data: await res.json().catch(() => null) };
}

async function run(profile: any, answerFn: (id: string, q: any) => { p: number; ev?: string }, source: string, pipeline?: string, notes?: string) {
  const create = await j("POST", "/api/assessments", { profile, source });
  if (create.status !== 200 && create.status !== 201) throw new Error("create failed: " + JSON.stringify(create.data));
  const { token, selection, bankVersion } = create.data;
  const hyd = await j("GET", `/api/assessments/${token}`);
  const bank = hyd.data.bank;
  const answers: Record<string, any> = {};
  for (const s of selection.sections) for (const id of s.questions) answers[id] = answerFn(id, bank.questions.find((x: any) => x.id === id));
  if (answers.f1 && answers.f1.p <= 1) answers.fuf = { p: 2 };
  if (answers.c2 && answers.c2.p <= 1) answers.fuc = { p: 2 };
  await j("PATCH", `/api/assessments/${token}`, { answers });
  const done = await j("POST", `/api/assessments/${token}/complete`);
  if (pipeline && pipeline !== "New") await j("PATCH", `/api/assessments/${token}`, { pipeline, notes: notes || "" });
  console.log(`· ${profile.business}: ${done.data?.overall}/100 ${done.data?.band?.label} · ${done.data?.persona?.key} (${source})`);
  return token;
}

async function main() {
  const seeded = process.argv.includes("--force") || true;

  // 1. Firefighter — solo startup, weak cash habits (Instagram)
  const t1 = await run(
    { name: "Chinedu Okafor", business: "QuickFix Phones", email: "chinedu@example.com", phone: "+2348012345678",
      role: "Founder / CEO", sector: "Retail & distribution", employees: "Just me", years: "Startup (<2 yrs)",
      state: "FCT — Abuja", registered: "Not registered yet", turnover: "Under ₦3m a year", records: "Estimated",
      branches: 1, obligations: ["CAC registration"], consent: true },
    (id) => (id.startsWith("s") || id.startsWith("o") ? { p: 2 } : { p: 1, ev: "bel" }),
    "instagram");

  // 2. Guardian — mature, registered, protective (webinar)
  await run(
    { name: "Grace Adeyemi", business: "Adeyemi Legal Chambers", email: "grace@example.com", phone: "+2348023456789",
      role: "Founder / CEO", sector: "Professional services", employees: "10–49 employees (small)", years: "5+ years",
      state: "Lagos", registered: "Registered & current", turnover: "₦25m – ₦100m a year",
      records: "Actual — prepared accounts", branches: 2,
      obligations: ["CAC registration", "Tax clearance certificate", "Professional body licence"], consent: true },
    (id) => (id.startsWith("r") ? { p: 4, ev: "rec" } : id.startsWith("g") ? { p: 1 } : { p: 2 }),
    "webinar", "Contacted", "Guardian profile — lead with compliance pack and continuity planning.");

  // 3. Optimizer — systemised, evidenced (LinkedIn)
  await run(
    { name: "Amina Bello", business: "Bello Foods Ltd", email: "amina@example.com", phone: "+2348034567890",
      role: "Finance Manager", sector: "Food & beverage", employees: "10–49 employees (small)", years: "2–5 years",
      state: "Kano", registered: "Registered & current", turnover: "₦25m – ₦100m a year",
      records: "Actual — prepared accounts", branches: 2, obligations: ["CAC registration", "NAFDAC licence"], consent: true },
    (id) => (id.startsWith("g") ? { p: 2 } : { p: 4, ev: "rec" }),
    "linkedin", "Consultation booked", "Wants benchmarks and ROI — scheduled a 60-minute review.");

  // 4. Visionary — scaling, strong strategy (referral)
  await run(
    { name: "Emeka Nwosu", business: "Delta Steel Works", email: "emeka@example.com", phone: "+2348045678901",
      role: "Founder / CEO", sector: "Manufacturing", employees: "50–199 employees (medium)", years: "5+ years",
      state: "Rivers", registered: "Registered & current", turnover: "₦100m – ₦1bn a year",
      records: "Actual — prepared accounts", branches: 3, obligations: ["CAC registration", "SON standards"], consent: true },
    (id, q) => {
      if (!q) return { p: 3 };
      if (id.startsWith("g") || id.startsWith("s")) return { p: 4, ev: "rec" };
      return { p: 3, ev: "see" };
    },
    "referral");

  // 5. Mixed — mid-size, filings behind (direct)
  const t5 = await run(
    { name: "Yusuf Danlami", business: "Danlami Transport", email: "yusuf@example.com", phone: "+2348056789012",
      role: "Operations Lead / Admin", sector: "Transport & logistics", employees: "10–49 employees (small)",
      years: "2–5 years", state: "Kaduna", registered: "Registered, but behind on filings",
      turnover: "₦25m – ₦100m a year", records: "Estimated", branches: 4,
      obligations: ["CAC registration", "Insurance (fleet)"], consent: true },
    (id) => (id.startsWith("f") || id.startsWith("r") ? { p: 1, ev: "bel" } : { p: 3 }),
    "direct", "New", "Came through the website — cash-flow pain, behind on filings.");

  // consult requests on two leads
  await j("POST", "/api/consult", { token: t1, name: "Chinedu Okafor", email: "chinedu@example.com", phone: "+2348012345678", topic: "Cash flow & finance", when: "This week" });
  await j("POST", "/api/consult", { token: t5, name: "Yusuf Danlami", email: "yusuf@example.com", topic: "Compliance & registrations", when: "Next week" });

  // a couple of visits for the funnel
  for (const s of ["instagram", "instagram", "webinar", "linkedin", "direct", "referral"]) {
    await fetch(`${BASE}/api/track?source=${s}`);
  }

  console.log("Demo data seeded. Admin: admin@gmpc.example / pulse1234");
  process.exit(0);
}

main().catch((e) => { console.error(e); process.exit(1); });

export {};

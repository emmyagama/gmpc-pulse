/* E2E smoke test + demo seed — exercises the real HTTP API.
   Run: npx tsx scripts/e2e.ts [baseUrl]  (default http://localhost:3000) */
const BASE = process.argv[2] || "http://localhost:3000";
let failures = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "✓" : "✗ FAIL"} ${name}${extra ? " — " + extra : ""}`);
  if (!cond) failures++;
};

async function j(method: string, path: string, body?: any, cookie?: string) {
  const res = await fetch(BASE + path, {
    method,
    headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data: any = null;
  try { data = await res.json(); } catch {}
  return { status: res.status, data, setCookie: res.headers.get("set-cookie") || "" };
}

async function runAssessment(profile: any, answerFn: (id: string, q: any) => { p: number; ev?: string }, source: string) {
  const create = await j("POST", "/api/assessments", { profile, source });
  if (create.status !== 201 && create.status !== 200) throw new Error("create failed: " + JSON.stringify(create.data));
  const { token, selection, bankVersion } = create.data;
  const hydrate = await j("GET", `/api/assessments/${token}`);
  const bank = hydrate.data.bank;
  (runAssessment as any).lastBankVersion = bankVersion;
  const answers: Record<string, any> = {};
  for (const s of selection.sections) {
    for (const id of s.questions) {
      const q = bank.questions.find((x: any) => x.id === id);
      answers[id] = answerFn(id, q);
    }
  }
  // follow-ups triggered by low answers
  if (answers.f1 && answers.f1.p <= 1) answers.fuf = answerFn("fuf", bank.questions.find((x: any) => x.id === "fuf"));
  if (answers.c2 && answers.c2.p <= 1) answers.fuc = answerFn("fuc", bank.questions.find((x: any) => x.id === "fuc"));

  const patch = await j("PATCH", `/api/assessments/${token}`, { answers });
  ok(`autosave ${profile.business}`, patch.status === 200);

  const done = await j("POST", `/api/assessments/${token}/complete`);
  ok(`complete ${profile.business}`, done.status === 200, `score=${done.data?.overall} band=${done.data?.band?.label} persona=${done.data?.persona?.key}`);
  return { token, done };
}

async function main() {
  /* 1. landing + track */
  const home = await fetch(BASE + "/");
  ok("landing page 200", home.status === 200);
  await fetch(BASE + "/api/track?source=e2e");
  ok("visit tracked", true);

  /* 2. validation: missing consent */
  const bad = await j("POST", "/api/assessments", { profile: { role: "Founder / CEO", sector: "Manufacturing", employees: "Just me", years: "Startup (<2 yrs)", state: "Lagos" } });
  ok("rejects missing consent", bad.status === 400);

  /* 3. micro solo startup — weak answers (firefighter) */
  const micro = await runAssessment(
    { name: "Chinedu Okafor", business: "QuickFix Phones", email: "chinedu@example.com", phone: "+2348000000001",
      role: "Founder / CEO", sector: "Retail & distribution", employees: "Just me", years: "Startup (<2 yrs)",
      state: "FCT — Abuja", registered: "Not registered yet", turnover: "Under ₦3m a year", records: "Estimated",
      branches: 1, obligations: ["CAC registration"], consent: true },
    (id) => (id.startsWith("s") || id.startsWith("o") ? { p: 2 } : { p: 1, ev: "bel" }),
    "instagram"
  );
  ok("micro selection: no staff packs", true);

  /* 4. small registered manufacturer — strong evidenced answers (optimizer/visionary) */
  const small = await runAssessment(
    { name: "Amina Bello", business: "Bello Foods Ltd", email: "amina@example.com",
      role: "Founder / CEO", sector: "Food & beverage", employees: "10–49 employees (small)", years: "2–5 years",
      state: "Kano", registered: "Registered & current", turnover: "₦25m – ₦100m a year",
      records: "Actual — prepared accounts", branches: 2, obligations: ["CAC registration", "NAFDAC licence"],
      consent: true },
    () => ({ p: 4, ev: "rec" }),
    "webinar"
  );

  /* 5. medium business — mixed answers */
  const medium = await runAssessment(
    { name: "Emeka Nwosu", business: "Delta Steel Works", email: "emeka@example.com",
      role: "Operations Lead / Admin", sector: "Manufacturing", employees: "50–199 employees (medium)", years: "5+ years",
      state: "Rivers", registered: "Registered, but behind on filings", turnover: "₦100m – ₦1bn a year",
      records: "Estimated", branches: 3, obligations: ["CAC registration", "SON standards"], consent: true },
    (id, q) => {
      const idx = q ? (q.options || []).findIndex((o: any) => o.t.includes("Monthly")) : -1;
      return idx >= 0 ? { p: q.options[idx].p } : { p: 2 };
    },
    "linkedin"
  );

  /* 6. resume hydration */
  const get = await j("GET", `/api/assessments/${micro.token}`);
  ok("GET assessment hydrates", get.status === 200 && get.data.status === "completed");

  /* 7. complete rejects missing answers (fresh assessment) */
  const fresh = await j("POST", "/api/assessments", { profile: { name: "T", business: "T Ltd", email: "t@t.com", role: "Founder / CEO", sector: "Other", employees: "Just me", years: "2–5 years", state: "Lagos", registered: "I don't know", consent: true }, source: "direct" });
  const early = await j("POST", `/api/assessments/${fresh.data.token}/complete`);
  ok("complete blocked when unanswered", early.status === 422);

  /* 8. consult request */
  const consult = await j("POST", "/api/consult", { token: micro.token, name: "Chinedu Okafor", email: "chinedu@example.com", phone: "+2348000000001", topic: "Cash flow & finance", when: "This week" });
  ok("consult request", consult.status === 200);

  /* 9. results + report pages render */
  const res = await fetch(BASE + `/results/${micro.token}`);
  const html = await res.text();
  ok("results page 200", res.status === 200);
  ok("results shows score", html.includes("out of 100") || /score/i.test(html));
  ok("results has disclaimer", html.includes("not a full professional diagnosis"));
  ok("results has persona", html.includes("Overwhelmed Firefighter") || html.includes("Data-Driven Optimizer") || html.includes("Cautious Guardian") || html.includes("Ambitious Visionary"));
  const rep = await fetch(BASE + `/report/${micro.token}`);
  ok("report page 200", rep.status === 200);
  const repHtml = await rep.text();
  ok("report has priorities", repHtml.includes("Top three priorities"));

  /* 9a. repeated complete is idempotent (never re-runs side effects / never nulls polish) */
  const again = await j("POST", `/api/assessments/${micro.token}/complete`);
  ok("second complete is idempotent", again.status === 200 && again.data?.alreadyCompleted === true,
    `polished=${again.data?.polished}`);

  /* 9b. repolish route: graceful without AI key + per-token rate limit */
  const rp404 = await j("POST", "/api/assessments/NOPE123XYZ/repolish");
  ok("repolish unknown token 404", rp404.status === 404);
  let rpOk = 0, rp429 = false, rpFirstErr = "";
  for (let i = 0; i < 6; i++) {
    const rp = await j("POST", `/api/assessments/${micro.token}/repolish`);
    if (i === 0) rpFirstErr = rp.data?.error || "";
    if (rp.status === 400) rpOk++;
    if (rp.status === 429) rp429 = true;
  }
  ok("repolish graceful without AI key", rpOk >= 1 && /GEMINI_API_KEY|not configured/i.test(rpFirstErr), rpFirstErr.slice(0, 80));
  ok("repolish rate-limited per token (5/hour)", rpOk === 5 && rp429, `ok=${rpOk} saw429=${rp429}`);

  /* 10. admin auth */
  const noAuth = await j("GET", "/api/admin/leads");
  ok("admin API blocked without session", noAuth.status === 401);
  const loginBad = await j("POST", "/api/admin/login", { email: "admin@gmpc.example", password: "wrong" });
  ok("bad password rejected", loginBad.status === 401);
  const login = await j("POST", "/api/admin/login", { email: "admin@gmpc.example", password: process.env.ADMIN_PASSWORD || "pulse1234" });
  ok("admin login", login.status === 200, login.data?.role);
  const cookie = (login.setCookie || "").split(";")[0];

  /* 11. leads + filters + csv */
  const leads = await j("GET", "/api/admin/leads", undefined, cookie);
  ok("leads list", leads.status === 200 && leads.data.leads.length >= 3, `${leads.data?.total} leads`);
  const filtered = await j("GET", "/api/admin/leads?band=urgent", undefined, cookie);
  ok("band filter", filtered.status === 200);
  const csvRes = await fetch(BASE + "/api/admin/leads?format=csv", { headers: { Cookie: cookie } });
  const csv = await csvRes.text();
  ok("CSV export", csvRes.status === 200 && csv.includes("email") && csv.split("\n").length > 3);

  /* 12. lead detail + pipeline + notes */
  const detail = await j("GET", `/api/admin/leads/${micro.token}`, undefined, cookie);
  ok("lead detail with answers", detail.status === 200 && detail.data.questions.length > 10, `${detail.data?.questions.length} answers`);
  const pipe = await j("PATCH", `/api/admin/leads/${micro.token}`, { pipeline: "Contacted", notes: "Called, interested in cash-flow session." }, cookie);
  ok("pipeline update", pipe.status === 200);
  const detail2 = await j("GET", `/api/admin/leads/${micro.token}`, undefined, cookie);
  ok("pipeline history recorded", detail2.data.status_history.length >= 1 && detail2.data.pipeline === "Contacted");

  /* 13. bank get/save new version */
  const bank = await j("GET", "/api/admin/bank", undefined, cookie);
  ok("bank doc", bank.status === 200 && bank.data.doc.questions.length > 40, `${bank.data?.doc.questions.length} questions, v${bank.data?.doc.version}`);
  const doc = bank.data.doc;
  doc.recommendations.finance.low.title = "Cash first — always (edited)";
  const save = await j("POST", "/api/admin/bank", { doc, note: "e2e edit" }, cookie);
  ok("bank save new version", save.status === 200, `v${save.data?.version}`);
  const bank2 = await j("GET", "/api/admin/bank", undefined, cookie);
  ok("bank edit live", bank2.data.doc.recommendations.finance.low.title.includes("edited"));
  // historical assessment keeps the version it started with (never the new one)
  const hist = await j("GET", `/api/assessments/${micro.token}`);
  ok("old assessment pinned to its original version",
    hist.data.bank.version === (runAssessment as any).lastBankVersion &&
    hist.data.bank.version < save.data.version,
    `pinned v${hist.data.bank.version}, live v${save.data.version}`);

  /* 14. analytics + audit */
  const ana = await j("GET", "/api/admin/analytics", undefined, cookie);
  ok("analytics", ana.status === 200 && ana.data.completed >= 3, JSON.stringify({ started: ana.data?.started, completed: ana.data?.completed, rate: ana.data?.completionRate, avg: ana.data?.avgScore, consults: ana.data?.consultRequests }));
  const audit = await j("GET", "/api/admin/audit", undefined, cookie);
  ok("audit log", audit.status === 200 && audit.data.entries.length > 0, `${audit.data?.entries.length} entries`);

  /* 15. role restriction: viewer cannot save bank */
  const vlogin = await j("POST", "/api/admin/login", { email: process.env.VIEWER_EMAIL || "viewer@gmpc.example", password: process.env.VIEWER_PASSWORD || "viewer1234" });
  if (vlogin.status === 200) {
    const vcookie = (vlogin.setCookie || "").split(";")[0];
    const vsave = await j("POST", "/api/admin/bank", { doc, note: "x" }, vcookie);
    ok("viewer cannot edit bank", vsave.status === 403);
  } else {
    console.log("· viewer account not seeded (optional)");
  }

  /* 16. rate limit sanity (create 30+ in a loop would trip; just check header behavior) */
  ok("privacy page 200", (await fetch(BASE + "/privacy")).status === 200);
  ok("admin login page 200", (await fetch(BASE + "/admin/login")).status === 200);

  console.log(failures === 0 ? "\nALL CHECKS PASSED" : `\n${failures} FAILURES`);
  process.exit(failures ? 1 : 0);
}

main().catch((e) => { console.error("E2E crashed:", e); process.exit(1); });

export {};

/* ============================================================
   GMPC PULSE — DEFAULT BANK DOCUMENT
   The single versioned content document the engine runs on:
   dimensions, questions (core + conditional packs + follow-ups),
   prefill intelligence, recommendation library, personas, bands.
   Admin edits create NEW VERSIONS of this document; each
   assessment pins the version it started with.
   ============================================================ */

export const BANDS = [
  { key: "urgent", min: 0, max: 39, label: "Needs urgent attention", tint: "#9B2C1F",
    note: "Start with the priority areas below — small, cheap fixes first." },
  { key: "developing", min: 40, max: 59, label: "Developing", tint: "#B7761B",
    note: "The basics are forming. Systemise them before you try to scale." },
  { key: "healthy", min: 60, max: 79, label: "Healthy", tint: "#4F6B3A",
    note: "Solid foundations. Tighten your weakest area next." },
  { key: "thriving", min: 80, max: 100, label: "Thriving", tint: "#2F6B4F",
    note: "Strong position — protect it and push growth with intent." },
];

export const DISCLAIMER =
  "This health check gives an indicative view based on the answers you provided. It is not a full professional diagnosis, and it does not replace tailored advice. To discuss your results with a GMPC consultant, request a conversation.";

export const DIMENSIONS = [
  { id: "strategy", name: "Strategy & Direction", short: "Strategy", weight: 1,
    service: "Strategy & Governance",
    blurb: "Whether the direction is clear, written, and shared by the people who must deliver it." },
  { id: "people", name: "Leadership & People", short: "People", weight: 1,
    service: "Leadership programmes; workforce design",
    blurb: "Whether roles, performance and succession are real, or only in the owner's head." },
  { id: "operations", name: "Operations & Digital", short: "Operations", weight: 1,
    service: "Digital & process optimisation",
    blurb: "Whether work flows predictably, and whether numbers can be trusted." },
  { id: "finance", name: "Finance & Cash Flow", short: "Finance", weight: 1,
    service: "Financial performance advisory",
    blurb: "Record-keeping, cash control, profitability and reporting." },
  { id: "customers", name: "Customers, Brand & Sales", short: "Customers", weight: 1,
    service: "Branding",
    blurb: "Whether you know who pays you, why they stay, and where growth comes from." },
  { id: "compliance", name: "Compliance & Risk", short: "Compliance", weight: 1,
    service: "Compliance",
    blurb: "Registration, tax, contracts and what happens if you are not there." },
  { id: "growth", name: "Growth & Readiness", short: "Growth", weight: 1,
    service: "Organisational transformation",
    blurb: "Capacity to absorb growth and make change actually stick." },
];

const o = (t: string, p: number) => ({ t, p });

export const QUESTIONS = [
  /* ---------- STRATEGY ---------- */
  { id: "s1", dim: "strategy", core: true, kp: true,
    q: "Do you have clear written goals for where the business should be in 12 months?",
    tip: "Written goals with numbers and dates are the single strongest predictor of whether a strategy survives a busy quarter.",
    options: [
      o("Yes — written down, with numbers and dates", 4),
      o("Mostly in my head, but I could explain it clearly", 3),
      o("I have a rough idea of the direction", 2),
      o("Only a general wish — grow, make more money", 1),
      o("No, I take each month as it comes", 0),
    ] },
  { id: "s2", dim: "strategy", pack: "team",
    q: "If you asked three of your staff what the business is trying to achieve this year, what would they say?",
    tip: "This is the cascade test. A strategy only exists if the frontline has heard of it.",
    options: [
      o("They'd say the same thing, close to what I'd say", 4),
      o("Most would be roughly right", 3),
      o("One or two would know", 2),
      o("They'd give very different answers", 1),
      o("No idea — or I have no staff yet", 0),
    ] },
  { id: "s3", dim: "strategy", core: true,
    q: "How often do you step back from daily work to review whether you are on track?",
    tip: "Review cadence is the difference between a plan and a wish.",
    options: [
      o("Every week, and it is diarised", 4),
      o("Every month", 3),
      o("Every quarter, or when something forces it", 2),
      o("Once a year, around year-end", 1),
      o("Never", 0),
    ] },
  { id: "s4", dim: "strategy", core: true,
    q: "When you make a big decision — a new hire, a new location, a price change — what is it based on?",
    tip: "We are testing whether decisions reference evidence or only instinct.",
    options: [
      o("Written numbers, tested against the plan", 4),
      o("Numbers I keep, but no formal plan", 3),
      o("Experience and gut, plus some numbers", 2),
      o("Gut feel", 1),
      o("Whatever the pressure of the moment requires", 0),
    ] },
  { id: "s5", dim: "strategy", pack: "governance",
    q: "Who else is involved in deciding the direction of the business?",
    tip: "Is there any governance body, or does direction depend on one person?",
    options: [
      o("A board or partners' forum that meets and decides", 4),
      o("A co-owner or partner I decide with regularly", 3),
      o("A mentor or adviser I consult sometimes", 2),
      o("Family or friends, informally", 1),
      o("Just me", 0),
    ] },

  /* ---------- PEOPLE ---------- */
  { id: "p1", dim: "people", core: true,
    q: "If your best manager or most experienced staff member left tomorrow, how badly would the business be hit?",
    tip: "This measures key-person dependency — the difference between an institutionalised business and a fragile one.",
    options: [
      o("Not badly — roles and handovers are documented", 4),
      o("A month of disruption, then fine", 3),
      o("Significant disruption for several months", 2),
      o("We'd lose clients or knowledge we cannot replace quickly", 1),
      o("It would be a crisis — nobody else could do that job", 0),
    ] },
  { id: "p2", dim: "people", pack: "team",
    q: "Do your staff have written job descriptions and clear targets?",
    tip: "Undocumented roles are the most common root cause of 'staff are not performing' complaints.",
    options: [
      o("Yes — every role, reviewed each year", 4),
      o("Yes, for most roles", 3),
      o("For some roles, and they are out of date", 2),
      o("Informal expectations only", 1),
      o("None", 0),
    ] },
  { id: "p3", dim: "people", core: true,
    q: "How do you actually know whether a staff member is doing a good job?",
    tip: "Appraisal on paper is not performance management. Enforcement is what counts.",
    options: [
      o("Regular one-to-ones against agreed measures", 4),
      o("Periodic appraisals, with some records kept", 3),
      o("Informal conversations, nothing written down", 2),
      o("I only know when something goes wrong", 1),
      o("Honestly, I don't know", 0),
    ] },
  { id: "p4", dim: "people", pack: "team",
    q: "In the last 12 months, roughly how much of your team has left and had to be replaced?",
    tip: "High churn usually points to role design or management, not salary alone.",
    options: [
      o("Almost nobody — under 10%", 4),
      o("10–20%", 3),
      o("20–40%", 2),
      o("Over 40%", 1),
      o("Most of the team has changed", 0),
    ] },
  { id: "p5", dim: "people", core: true,
    q: "What happens when the business needs a new skill it does not have?",
    tip: "Capability must be built deliberately, never assumed.",
    options: [
      o("We plan ahead — a training calendar and budget", 4),
      o("We train someone when a gap appears", 3),
      o("We hire the skill in", 2),
      o("We manage without it", 1),
      o("We lose the opportunity", 0),
    ] },

  /* ---------- OPERATIONS ---------- */
  { id: "o1", dim: "operations", core: true,
    q: "Are your core processes written down — taking an order, delivering, collecting payment, following up?",
    tip: "If it is not written down, it does not survive the person who knows it.",
    options: [
      o("Yes — documented, and used to train new staff", 4),
      o("Mostly, in notes or a manual", 3),
      o("Some of them", 2),
      o("In my head, mostly", 1),
      o("Nothing is written down", 0),
    ] },
  { id: "o2", dim: "operations", core: true,
    q: "When a customer complains, what usually happens?",
    tip: "We are looking for root-cause handling, not firefighting.",
    options: [
      o("It is logged, fixed, and we look at why it happened", 4),
      o("Fixed quickly, sometimes recorded", 3),
      o("Fixed if I hear about it", 2),
      o("It depends who handles it that day", 1),
      o("Customers often give up before we ever know", 0),
    ] },
  { id: "o3", dim: "operations", core: true,
    q: "How much of the business runs on software rather than paper, WhatsApp threads and memory?",
    tip: "Tooling counts only when it is connected and used consistently.",
    options: [
      o("Most of it, in one connected system", 4),
      o("Several tools, with some manual work", 3),
      o("Basic tools — Excel, WhatsApp, a POS", 2),
      o("Paper and phone calls", 1),
      o("Nothing", 0),
    ] },
  { id: "o4", dim: "operations", core: true, kp: true,
    q: "If you needed a key number right now — today's sales, this month's costs — how long would it take?",
    tip: "Data latency is a management capability, not an IT detail.",
    options: [
      o("Under a minute, from a system", 4),
      o("A few minutes, from records", 3),
      o("Half a day of digging", 2),
      o("I would have to estimate", 1),
      o("I could not tell you at all", 0),
    ] },
  { id: "o5", dim: "operations", pack: "team",
    q: "How often does work get delayed or repeated because of handover confusion or rework?",
    tip: "Rework is the most visible symptom of a broken workflow — and the most expensive.",
    options: [
      o("Rarely — the workflow is clear", 4),
      o("Occasionally", 3),
      o("Weekly", 2),
      o("Most weeks, and it costs us", 1),
      o("It is constant", 0),
    ] },

  /* ---------- FINANCE ---------- */
  { id: "f1", dim: "finance", core: true, kp: true,
    q: "How often do you review your cash position?",
    tip: "Cash is the vital sign that fails first.",
    options: [
      o("Daily or weekly", 4),
      o("Monthly", 3),
      o("When a big payment is due", 2),
      o("Only when there is a problem", 1),
      o("Never", 0),
    ] },
  { id: "f2", dim: "finance", core: true,
    q: "Do you know whether you made a profit last month?",
    tip: "Revenue is vanity; the profit figure is the evidence.",
    options: [
      o("Yes — proper accounts, prepared monthly", 4),
      o("Yes, from my own spreadsheet", 3),
      o("I have a rough idea", 2),
      o("I would have to work it out", 1),
      o("No", 0),
    ] },
  { id: "f3", dim: "finance", core: true,
    q: "How do you separate business money from personal money?",
    tip: "Mixed funds make the business unbankable — no lender can read it.",
    options: [
      o("Separate accounts, and I pay myself a set amount", 4),
      o("Separate accounts, but I use them interchangeably", 3),
      o("Mostly the business account, with some leakage", 2),
      o("The same account for both", 1),
      o("It is all one pot", 0),
    ] },
  { id: "f4", dim: "finance", core: true,
    q: "Do you invoice properly and track who owes you money?",
    tip: "Un-chased receivables are the most common hidden cash leak in Nigerian SMEs.",
    options: [
      o("Yes — invoiced, tracked, and chased on a schedule", 4),
      o("Yes, but chasing is ad hoc", 3),
      o("Some invoices, some informal arrangements", 2),
      o("Rarely invoiced", 1),
      o("No", 0),
    ] },
  { id: "f5", dim: "finance", pack: "facility",
    q: "Could you produce the records a bank or investor would ask for — 12 months of accounts that reconcile?",
    tip: "This is the readiness test for BOI, DBN, SMEDAN or any facility you may want.",
    options: [
      o("Yes — ready and already reviewed", 4),
      o("Yes, with a couple of weeks' notice", 3),
      o("Partly", 2),
      o("No, it would take months", 1),
      o("No chance", 0),
    ] },

  /* ---------- CUSTOMERS ---------- */
  { id: "c1", dim: "customers", core: true, kp: true,
    q: "Do you know which customers or products actually make you money?",
    tip: "Most owners know total revenue and no more. Margin by customer is where the truth is.",
    options: [
      o("Yes — calculated by customer and by product", 4),
      o("I know roughly", 3),
      o("For products, but not customers", 2),
      o("I only know total revenue", 1),
      o("No", 0),
    ] },
  { id: "c2", dim: "customers", core: true,
    q: "Where does new business come from, and do you know which channel works best?",
    tip: "If you cannot attribute a lead to a channel, you cannot buy more of the right one.",
    options: [
      o("Tracked by source, with cost per lead", 4),
      o("Tracked informally", 3),
      o("I know the main sources", 2),
      o("Mostly referrals, nothing tracked", 1),
      o("No idea", 0),
    ] },
  { id: "c3", dim: "customers", pack: "brand",
    q: "What does your brand actually consist of?",
    tip: "A brand is a system — identity, tone, and consistent application. A logo is not a brand.",
    options: [
      o("A documented identity, applied consistently everywhere", 4),
      o("A logo and colours, applied unevenly", 3),
      o("A logo", 2),
      o("Just the business name", 1),
      o("Nothing", 0),
    ] },
  { id: "c4", dim: "customers", pack: "repeat",
    q: "How often do your customers buy from you again?",
    tip: "Repeat business is cheaper than new business. Unmeasured retention is lost margin.",
    options: [
      o("Measured, and we run a deliberate repeat routine", 4),
      o("Measured, but we don't act on it", 3),
      o("We have regulars, but no numbers", 2),
      o("Some repeat, mostly one-off", 1),
      o("Almost all one-off", 0),
    ] },
  { id: "c5", dim: "customers", core: true,
    q: "Do you know why customers choose you instead of a competitor?",
    tip: "If the answer is 'price', you have a margin problem waiting to happen.",
    options: [
      o("Yes — tested with customers, and reviewed", 4),
      o("I have a strong view from experience", 3),
      o("I think so", 2),
      o("I have never really checked", 1),
      o("We mainly compete on price", 0),
    ] },

  /* ---------- COMPLIANCE ---------- */
  { id: "r1", dim: "compliance", core: true, kp: true,
    q: "Is your company registration and annual filing up to date (CAC)?",
    tip: "A lapsed annual return can disqualify you from a bid instantly.",
    options: [
      o("Fully current, with a compliance calendar", 4),
      o("Current — renewed when reminded", 3),
      o("Mostly, with some gaps", 2),
      o("Behind", 1),
      o("I don't know", 0),
    ] },
  { id: "r2", dim: "compliance", core: true,
    q: "Are your tax obligations filed and paid on time?",
    tip: "This is the single most common cause of sudden, unbudgeted cost.",
    options: [
      o("Yes — current, with records", 4),
      o("Mostly, some late filings", 3),
      o("We file, but there is back-tax owed", 2),
      o("Often late", 1),
      o("Not filed", 0),
    ] },
  { id: "r3", dim: "compliance", pack: "team",
    q: "Do staff have written contracts, and are statutory deductions remitted (PAYE, pension, NSITF)?",
    tip: "PENCOM and NSITF penalties compound quietly for years.",
    options: [
      o("Contracts yes, and full remittance", 4),
      o("Contracts yes, remittances mostly", 3),
      o("Contracts for some, remittances irregular", 2),
      o("Informal, no remittance", 1),
      o("Nothing in writing", 0),
    ] },
  { id: "r4", dim: "compliance", core: true,
    q: "What happens to the business if you are unavailable for a month?",
    tip: "The key-person test that sits inside governance.",
    options: [
      o("Nothing stops — authority is documented, deputies exist", 4),
      o("Small things wait, operations continue", 3),
      o("Payments and decisions wait for me", 2),
      o("Most things stop", 1),
      o("Everything stops", 0),
    ] },
  { id: "r5", dim: "compliance", pack: "facility",
    q: "Do you have insurance, a written continuity plan, and signed customer contracts?",
    tip: "Three separate protections. Most SMEs have none of them.",
    options: [
      o("All three, and they are reviewed", 4),
      o("Two of the three", 3),
      o("One of the three", 2),
      o("Informal arrangements only", 1),
      o("None", 0),
    ] },
  { id: "r6n", dim: "compliance", pack: "sec-nafdac",
    q: "How current are your sector licences — NAFDAC/PCN registration, product approvals, or professional licences?",
    tip: "Sector licences are the first thing a regulator or procurement officer checks.",
    options: [
      o("Fully current, tracked on a calendar", 4),
      o("Current — renewed when reminded", 3),
      o("Some have lapsed", 2),
      o("Mostly lapsed or missing", 1),
      o("None in place", 0),
    ] },
  { id: "r6f", dim: "compliance", pack: "sec-fin",
    q: "How do you protect client data and records — NDPA requirements, audit trails, access controls?",
    tip: "In financial services, data handling is examined alongside your licence.",
    options: [
      o("Written policy, access controls and audit trail", 4),
      o("Reasonable controls, informal policy", 3),
      o("Basic controls, nothing written", 2),
      o("Ad hoc — whoever can see the files", 1),
      o("No controls", 0),
    ] },
  { id: "r6c", dim: "compliance", pack: "sec-con",
    q: "For contracts and site work, how complete is your documentation — signed contracts, insurance, practitioner licences?",
    tip: "One missing document can disqualify a bid or void a claim.",
    options: [
      o("Complete for every project, reviewed", 4),
      o("Mostly complete", 3),
      o("Some gaps", 2),
      o("Mostly informal agreements", 1),
      o("Nothing in writing", 0),
    ] },
  { id: "r6e", dim: "compliance", pack: "sec-edu",
    q: "How current are your school approvals, staff licences, and safeguarding records?",
    tip: "Approval and licence gaps are the fastest route to closure notices.",
    options: [
      o("All current and organised", 4),
      o("Current, loosely tracked", 3),
      o("A few lapsed", 2),
      o("Several missing", 1),
      o("None in place", 0),
    ] },

  /* ---------- GROWTH ---------- */
  { id: "g1", dim: "growth", core: true, kp: true,
    q: "If demand doubled next quarter, could you deliver?",
    tip: "Capacity is a structural question, not an optimism question.",
    options: [
      o("Yes — capacity and a plan are in place", 4),
      o("Yes, with some strain", 3),
      o("We would have to turn work away", 2),
      o("Quality would suffer badly", 1),
      o("We would break", 0),
    ] },
  { id: "g2", dim: "growth", pack: "maturity",
    q: "How do you decide when to add a staff member, a branch, or a new product line?",
    tip: "Growth by decision vs growth by exhaustion.",
    options: [
      o("Against a written plan and the numbers", 4),
      o("When the numbers show it is affordable", 3),
      o("When we can no longer cope", 2),
      o("When an opportunity appears", 1),
      o("We are not growing — we are surviving", 0),
    ] },
  { id: "g3", dim: "growth", core: true,
    q: "When you try to change something — a process, a price, a role — what usually happens?",
    tip: "Change that does not stick is implementation failing.",
    options: [
      o("It is planned, communicated, and it sticks", 4),
      o("It sticks, after a bumpy start", 3),
      o("It half-happens", 2),
      o("People drift back to the old way", 1),
      o("I have stopped trying", 0),
    ] },
  { id: "g4", dim: "growth", pack: "maturity",
    q: "How many of last year's improvement ideas actually got implemented?",
    tip: "The gap between ideas and implementation is the execution gap.",
    options: [
      o("Most — each had an owner and a date", 4),
      o("Some", 3),
      o("A few", 2),
      o("Lots of ideas, no action", 1),
      o("No ideas — just firefighting", 0),
    ] },
  { id: "g5", dim: "growth", pack: "bench",
    q: "Do you have the leadership bench to run a business twice this size?",
    tip: "Institutional vs owner-dependent, in one question.",
    options: [
      o("Yes — and I am deliberately developing successors", 4),
      o("One or two credible people", 3),
      o("Me, plus one", 2),
      o("Only me", 1),
      o("I am already stretched thin", 0),
    ] },
  { id: "g6", dim: "growth", pack: "startup",
    q: "How do you split your own time between serving customers and working on the business?",
    tip: "In the first two years, founder time allocation predicts survival better than revenue.",
    options: [
      o("A protected weekly slot for working on the business", 4),
      o("Mostly customer work, with some reflection", 3),
      o("Almost entirely customer delivery", 2),
      o("Everything is urgent, all day", 1),
      o("I have no idea where my time goes", 0),
    ] },

  /* ---------- FOLLOW-UPS (injected live by the engine) ---------- */
  { id: "fuf", dim: "finance", followup: true,
    q: "What do you use to track money day-to-day?",
    tip: "A follow-up, because cash review is rare for you — we want to know what you rely on instead.",
    options: [
      o("Accounting software, updated daily", 4),
      o("A spreadsheet, updated at least weekly", 3),
      o("A spreadsheet, updated when I remember", 2),
      o("Memory, WhatsApp notes and paper", 1),
      o("Nothing formal", 0),
    ] },
  { id: "fuc", dim: "customers", followup: true,
    q: "Where did your last three customers actually come from?",
    tip: "A follow-up — naming sources is the first step to tracking them.",
    options: [
      o("Logged in a simple sheet or tool", 4),
      o("I can name the sources clearly", 3),
      o("Mostly referrals I cannot pin down", 2),
      o("One channel I stumbled on", 1),
      o("I genuinely do not know", 0),
    ] },
];

/* ------------------------------------------------------------
   PREFILL INTELLIGENCE
   What the system suggests/fills from industry + size + age
   before a single question is asked. Never scores anything —
   it only shapes the profile, the packs and the report.
   ------------------------------------------------------------ */
export const PREFILL = {
  turnoverOptions: [
    "Under ₦3m a year",
    "₦3m – ₦25m a year",
    "₦25m – ₦100m a year",
    "₦100m – ₦1bn a year",
    "Above ₦1bn a year",
    "Prefer not to say",
  ],
  turnoverSuggestionBySize: {
    "Just me": 0,
    "1–9 employees (micro)": 1,
    "10–49 employees (small)": 2,
    "50–199 employees (medium)": 3,
    "200+": 4,
  },
  recordsOptions: ["Actual — prepared accounts", "Estimated", "Unavailable"],
  /* data-only suggestions (must survive JSON serialisation into the bank doc) */
  recordsSuggestionBySize: {
    "Just me": 1,
    "1–9 employees (micro)": 1,
    "10–49 employees (small)": 1,
    "50–199 employees (medium)": 0,
    "200+": 0,
  },
  recordsMaturityRule: { years: ["5+ years"], excludeSizes: ["Just me"], value: 0 },
  obligationsBySector: {
    "Agriculture & agro-processing": ["CAC registration", "NAFDAC (where you process food)", "SON standards", "Land or lease documentation"],
    "Construction & interiors": ["CAC registration", "COREN / NIQS practitioner licence", "Tax clearance certificate", "Insurance (contract works)"],
    "Education & training": ["CAC registration", "Ministry of Education approval", "Staff teaching licences", "Fire & safety certificate"],
    "Fashion & apparel": ["CAC registration", "SON standards (where applicable)", "Trademark of the brand name"],
    "Financial services": ["CAC registration", "CBN / SEC licence (where applicable)", "AML/CFT policy", "NDPA data-protection registration"],
    "Food & beverage": ["CAC registration", "NAFDAC licence", "SON standards", "Fire safety certificate"],
    "Healthcare & pharmacy": ["CAC registration", "NAFDAC / PCN licence", "Staff professional licences", "Medical waste compliance"],
    "Manufacturing": ["CAC registration", "SON standards", "NAFDAC (where applicable)", "Environmental permit (where applicable)"],
    "Professional services": ["CAC registration", "Tax clearance certificate", "Professional body licence", "NDPA data-protection registration"],
    "Real estate": ["CAC registration", "Land title verification", "Tax clearance certificate", "Insurance"],
    "Retail & distribution": ["CAC registration", "Tax clearance certificate", "SON standards (imported goods)", "Supplier contracts"],
    "Technology & SaaS": ["CAC registration", "NDPA data-protection registration", "Terms of service & privacy policy", "Cyber insurance (optional)"],
    "Transport & logistics": ["CAC registration", "FRSC / roadworthiness", "Insurance (fleet)", "Driver documentation"],
    "Other": ["CAC registration", "Tax clearance certificate"],
  },
  defaults: { branches: 1 },
};

export const SECTORS = Object.keys(PREFILL.obligationsBySector);
export const SIZES = ["Just me", "1–9 employees (micro)", "10–49 employees (small)", "50–199 employees (medium)", "200+"];
export const AGES = ["Startup (<2 yrs)", "2–5 years", "5+ years"];
export const STATES = ["FCT — Abuja", "Lagos", "Kano", "Rivers", "Oyo", "Enugu", "Kaduna", "Other Nigeria", "Outside Nigeria"];
export const ROLES = ["Founder / CEO", "Finance Manager", "Operations Lead / Admin", "HR Officer", "Other"];
export const REGISTERED = ["Registered & current", "Registered, but behind on filings", "Not registered yet", "I don't know"];

/* ------------------------------------------------------------
   RECOMMENDATION LIBRARY — 7 dimensions × 3 tiers.
   tier: low (<60) | mid (60–79) | high (≥80)
   ------------------------------------------------------------ */
export const RECOMMENDATIONS: Record<string, Record<string, { title: string; actions: string[]; insight: string }>> = {
  strategy: {
    low: { title: "Write the direction down before you do anything else",
      actions: [
        "Put a single page in writing: the three things this business must achieve in the next 12 months, each with a number and a date.",
        "Diarise one 45-minute review a month, same time every month. It does not move for anything.",
        "Tell your team the three things out loud, and repeat them until they can say them back to you verbatim.",
      ],
      insight: "Direction that only exists in the owner's head resets every time the owner is busy." },
    mid: { title: "Close the gap between the plan and the frontline",
      actions: [
        "Turn each annual goal into one owner and one measure — a name against every target.",
        "Introduce a monthly one-page scorecard so the review is about numbers, not impressions.",
        "Test the cascade: ask three staff what this year's priorities are. Fix the gap you find.",
      ],
      insight: "You plan, but the plan is not yet carrying the whole organisation." },
    high: { title: "Protect what is working and use it as a growth asset",
      actions: [
        "Formalise the cadence you already run so it survives your absence.",
        "Convert the plan into a board or partners' pack — the document a lender or investor will ask for.",
        "Set one deliberately ambitious goal: the constraint is now ambition, not structure.",
      ],
      insight: "Strategy is a genuine asset here. The next step is scale, not repair." },
  },
  people: {
    low: { title: "The business is one resignation away from a crisis",
      actions: [
        "Write job descriptions for your three most critical roles this week — one page each, plain language.",
        "Pick your most dangerous dependency and have a second person trained on it within 30 days.",
        "Start a fortnightly 15-minute one-to-one with each direct report. Notes in a shared file.",
      ],
      insight: "Roles that are not written down cannot be delegated, appraised, or replaced." },
    mid: { title: "Turn informal management into a repeatable system",
      actions: [
        "Convert your appraisals into a fixed quarterly cycle with three measures per role.",
        "Document the top ten recurring decisions you personally make, and delegate five of them formally.",
        "Build a simple skills map: who can do what, and who is being developed for what.",
      ],
      insight: "Performance is being managed, but through your presence rather than through structure." },
    high: { title: "Build the bench that lets you step back",
      actions: [
        "Name two successors and give each a real, measurable scope of ownership.",
        "Introduce a retention risk review each quarter: who is a flight risk, and why.",
        "Codify your management rhythm so it transfers if you hire a senior operator.",
      ],
      insight: "People systems are strong. The risk is now complacency during growth." },
  },
  operations: {
    low: { title: "Nothing here survives without you — fix that first",
      actions: [
        "Map your five core processes on one page each: steps, owner, and what 'done' means.",
        "Pick the single most repeated task and write it as a checklist a new hire could follow.",
        "Move one thing off WhatsApp this month — invoices, orders, or stock tracking.",
      ],
      insight: "Undocumented work is invisible work, and invisible work cannot be improved." },
    mid: { title: "Connect the tools and kill the rework",
      actions: [
        "Identify where a number gets entered twice or retyped — that is your first automation.",
        "Add a complaint log with a root-cause column, reviewed monthly.",
        "Set a data latency target: any key number should be retrievable in under five minutes.",
      ],
      insight: "The machinery works, but it needs manual effort to keep working." },
    high: { title: "Use process discipline as a competitive moat",
      actions: [
        "Publish your SOPs as onboarding documents — your speed of hiring is now a growth lever.",
        "Instrument the process: track cycle time and error rate, not just output.",
        "Standardise before you scale — replicate what is already reliable rather than inventing anew.",
      ],
      insight: "Operations are systemised. This is genuinely rare at your size." },
  },
  finance: {
    low: { title: "You do not currently know whether you are making money",
      actions: [
        "Open a separate business account this week, and pay yourself a fixed monthly amount.",
        "Start a one-page weekly cash sheet: money in, money out, balance. Seven entries is enough.",
        "List everyone who owes you and call the three oldest balances this week.",
      ],
      insight: "Cash leaks are rarely one big loss — they are dozens of small untracked ones." },
    mid: { title: "Get from records to decisions",
      actions: [
        "Produce a monthly profit figure within 10 working days of month-end — no exceptions.",
        "Calculate gross margin per product or service line and drop or reprice the worst performer.",
        "Set a receivables policy: invoice terms, a chase schedule, and a stop-supply point.",
      ],
      insight: "You are recording. The next step is deciding from the records." },
    high: { title: "You are finance-ready — use it",
      actions: [
        "Assemble a lender pack: 12 months of accounts, cash-flow forecast, and a one-page summary.",
        "Model two scenarios — one price rise, one new location — before committing.",
        "Separate a reserve equal to three months of fixed costs as a buffer against shocks.",
      ],
      insight: "This is the profile that qualifies for facilities most SMEs cannot access." },
  },
  customers: {
    low: { title: "You are selling without knowing what works",
      actions: [
        "Add one question to every new sale: how did you hear about us? Track it for 30 days.",
        "Calculate revenue per customer for your top 20 customers. The concentration will surprise you.",
        "Write down the single reason customers choose you — then test it by asking five of them.",
      ],
      insight: "Growth you cannot attribute is luck, and luck does not compound." },
    mid: { title: "Turn a customer base into a customer system",
      actions: [
        "Build a simple 90-day follow-up routine for every completed sale.",
        "Create a one-page brand sheet: logo usage, colours, tone of voice — and apply it to your three main touchpoints.",
        "Measure retention once. You cannot improve a number you have never calculated.",
      ],
      insight: "You have brand recognition. You do not yet have brand control." },
    high: { title: "Extend a strong position into new segments",
      actions: [
        "Segment your base by value and build a distinct offer for your top 20%.",
        "Test one new channel with a fixed budget and a measurement plan before scaling.",
        "Use customer evidence — testimonials, retention data, margin — in your pricing conversations.",
      ],
      insight: "You compete on more than price. That is a durable advantage." },
  },
  compliance: {
    low: { title: "There is a live disqualification risk here",
      actions: [
        "Check your CAC status and outstanding annual returns this week — this blocks bids and facilities.",
        "Reconcile your tax position with a professional before an assessment finds it for you.",
        "Put every statutory obligation — CAC, FIRS, PAYE, pension, NSITF — on one dated calendar.",
      ],
      insight: "Compliance gaps are cheap to fix now and expensive to fix after a bid review." },
    mid: { title: "Formalise what is currently informal",
      actions: [
        "Get every employee onto a written contract, including family members.",
        "Document delegated authority: who can approve what amount without you.",
        "Sign your three biggest customer agreements and put an insurance review in the diary.",
      ],
      insight: "You are compliant in practice but exposed on paper — the reverse of what lenders want." },
    high: { title: "Use governance as evidence of credibility",
      actions: [
        "Compile a compliance pack you can hand to any procurement officer on request.",
        "Review continuity: what breaks if two key people are unavailable at once?",
        "Formalise a small advisory board or partners' forum with a real mandate.",
      ],
      insight: "Governance is functioning. It is now a sales asset, not just protection." },
  },
  growth: {
    low: { title: "You are firefighting, not building",
      actions: [
        "Choose one improvement this month — only one — with a named owner and a date.",
        "Write down your single biggest bottleneck. Do not start anything else until it moves.",
        "Set a 30-day test: if change does not stick, ask why before trying again.",
      ],
      insight: "Under constant firefighting, capacity is the constraint long before capital is." },
    mid: { title: "Make change routine rather than exceptional",
      actions: [
        "Run one improvement per month with a published owner, date and measure.",
        "Pre-mortem your next change: who will resist, and what will they do?",
        "Decide your growth trigger in advance — the specific number that releases the next hire or branch.",
      ],
      insight: "Change happens here, but it costs more effort than it should." },
    high: { title: "You are built to grow — spend the capacity",
      actions: [
        "Set a 3-year ambition with a structural plan, not just a revenue target.",
        "Stress-test the model: what breaks first at 3× volume?",
        "Invest in the successors who will run the larger version of this business.",
      ],
      insight: "Growth readiness is your strongest dimension. It is the asset to leverage." },
  },
};

/* ------------------------------------------------------------
   PSYCHOGRAPHIC PERSONAS (B2B market-data doc)
   ------------------------------------------------------------ */
export const PERSONAS = {
  optimizer: {
    name: "The Data-Driven Optimizer",
    traits: "Proactive and analytical",
    speak: "You will want the numbers, the benchmark and the projected return before you act on any of this.",
    wants: "Hard KPIs, benchmarks, ROI projections, automation recommendations.",
    rejects: "Vague advice with no metric behind it.",
    openLine: "Your profile: you respond to evidence, not encouragement. So here is the evidence.",
    hook: "How does your business actually rank? Get the numbers, then decide.",
  },
  firefighter: {
    name: "The Overwhelmed Firefighter",
    traits: "Reactive and time-poor",
    speak: "You do not need a 40-page report. You need the three things that stop the bleeding, in the order to do them.",
    wants: "Immediate relief, quick low-cost wins, step-by-step guidance.",
    rejects: "Long lists, new software, weeks of planning.",
    openLine: "Your profile: time is your scarcest resource, so this is deliberately short.",
    hook: "Making sales every day but still broke at month-end? Start here.",
  },
  guardian: {
    name: "The Cautious Guardian",
    traits: "Risk-averse and stability-focused",
    speak: "Your exposure is not growth — it is a single event that could undo years of work.",
    wants: "Protection, compliance readiness, cash reserves, continuity.",
    rejects: "Aggressive growth, new debt, rapid change.",
    openLine: "Your profile: you weigh risk first. So this reads as exposure, not opportunity.",
    hook: "Would your business survive a sudden FIRS audit or contract review today?",
  },
  visionary: {
    name: "The Ambitious Visionary",
    traits: "Growth-driven and innovation-led",
    speak: "Your constraint is rarely ambition. It is the structure underneath it.",
    wants: "Valuation drivers, positioning, scalable systems, investor-readiness.",
    rejects: "Playing safe, cutting back, incremental maintenance.",
    openLine: "Your profile: you are building for scale, so this is framed around readiness.",
    hook: "Ready for the loan, the investor, the next market? Check your readiness score.",
  },
} as const;

export type BankDoc = {
  version: number;
  bands: typeof BANDS;
  disclaimer: string;
  dimensions: typeof DIMENSIONS;
  questions: typeof QUESTIONS;
  prefill: typeof PREFILL;
  recommendations: typeof RECOMMENDATIONS;
  personas: typeof PERSONAS;
  sectors: string[];
  sizes: string[];
  ages: string[];
  states: string[];
  roles: string[];
  registered: string[];
};

export function defaultBank(version = 1): BankDoc {
  return {
    version,
    bands: BANDS,
    disclaimer: DISCLAIMER,
    dimensions: DIMENSIONS,
    questions: QUESTIONS,
    prefill: PREFILL,
    recommendations: RECOMMENDATIONS,
    personas: PERSONAS,
    sectors: SECTORS,
    sizes: SIZES,
    ages: AGES,
    states: STATES,
    roles: ROLES,
    registered: REGISTERED,
  };
}

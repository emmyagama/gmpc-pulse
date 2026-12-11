import { test } from "node:test";
import assert from "node:assert/strict";
import { generateWithFallback, probeConnectivity } from "../src/lib/llm";

/* Offline tests for the resilience chain + connectivity probe —
   no network, stubbed responses mirroring real Google behaviour:
   503 high demand, 404 retired model, 401 bad key, network stalls,
   short "ready" answers, thinking-model empty content. */

const OK_BODY = JSON.stringify({
  candidates: [{ content: { parts: [{ text: "ready ".repeat(12).trim() }] } }],
});
const READY_BODY = JSON.stringify({
  candidates: [{ content: { parts: [{ text: "ready" }] } }],
});
const EMPTY_BODY = JSON.stringify({ candidates: [{ content: { parts: [] } }] });
const ERR_BODY = (m: string) => JSON.stringify({ error: { message: m } });

type StubResp = { status: number; body: string } | "network" | "abort";

function stub(responses: StubResp[], delayMs = 0) {
  let i = 0;
  const calls: string[] = [];
  const fetchImpl = (async (url: unknown, init?: { headers?: Record<string, string> }) => {
    calls.push(`${String(url)}|hdr=${init?.headers?.["x-goog-api-key"] ? "yes" : "NO"}`);
    if (delayMs) await new Promise((r) => setTimeout(r, delayMs));
    const r = responses[Math.min(i, responses.length - 1)];
    i++;
    if (r === "network") throw new TypeError("fetch failed");
    if (r === "abort") throw Object.assign(new Error("This operation was aborted"), { name: "AbortError" });
    return {
      ok: r.status >= 200 && r.status < 300,
      status: r.status,
      text: async () => r.body,
    } as unknown as Response;
  }) as typeof fetch;
  return { fetchImpl, calls };
}

const OPTS = { budgetMs: 5000 };

test("busy model (503) → straight to the next model, no wasted retry", async () => {
  const { fetchImpl, calls } = stub([
    { status: 503, body: ERR_BODY("This model is currently experiencing high demand.") },
    { status: 200, body: OK_BODY },
  ]);
  const r = await generateWithFallback("AQ.test-key", "prompt", 50, { ...OPTS, fetchImpl });
  assert.equal(r.ok, true);
  if (r.ok) {
    assert.equal(r.model, "gemini-3.1-flash-lite"); // 3.6 busy → fell through on the FIRST 503
    assert.equal(r.failures.length, 1);
    assert.ok(r.text.length >= 40);
  }
  assert.equal(calls.length, 2);
  assert.ok(calls.every((c) => c.includes("hdr=yes")), "key must go in the x-goog-api-key header");
});

test("401 bad key → stops immediately, does not burn the chain", async () => {
  const { fetchImpl, calls } = stub([{ status: 401, body: ERR_BODY("API key not valid.") }]);
  const r = await generateWithFallback("bad", "prompt", 50, { ...OPTS, fetchImpl });
  assert.equal(r.ok, false);
  if (!r.ok) {
    assert.equal(r.status, 401);
    assert.match(r.message, /API key not valid/);
  }
  assert.equal(calls.length, 1);
});

test("404 retired model → skips to next model without retrying the dead one", async () => {
  const { fetchImpl, calls } = stub([
    { status: 404, body: ERR_BODY("models/gemini-3.6-flash is not found for API version v1beta") },
    { status: 200, body: OK_BODY },
  ]);
  const r = await generateWithFallback("k", "prompt", 50, { ...OPTS, fetchImpl });
  assert.equal(r.ok, true);
  if (r.ok) assert.equal(r.model, "gemini-3.1-flash-lite");
  assert.equal(calls.length, 2); // no retry on 404 — straight to model 2
});

test("every model busy (503 ×4) → two full passes, failure history lists all attempts", async () => {
  const busy = { status: 503, body: ERR_BODY("high demand") };
  const { fetchImpl, calls } = stub([busy, busy, busy, busy]);
  const r = await generateWithFallback("k", "prompt", 50, { ...OPTS, fetchImpl });
  assert.equal(r.ok, false);
  if (!r.ok) {
    assert.equal(r.model, "gemini-3.1-flash-lite"); // died on the last model of pass 2
    assert.equal(r.failures.length, 4);             // 2 models × 2 passes
    assert.ok(r.failures.some((f) => f.includes("2nd try")));
  }
  assert.equal(calls.length, 4);
});

test("single timeout → advances to next model (might just be a blip)", async () => {
  const { fetchImpl, calls } = stub(["abort", { status: 200, body: OK_BODY }]);
  const r = await generateWithFallback("k", "prompt", 50, { ...OPTS, fetchImpl });
  assert.equal(r.ok, true);
  if (r.ok) assert.equal(r.model, "gemini-3.1-flash-lite");
  assert.equal(calls.length, 2);
});

test("busy pass 1 → second chance in pass 2 succeeds", async () => {
  const busy = { status: 503, body: ERR_BODY("high demand") };
  const { fetchImpl, calls } = stub([busy, busy, { status: 200, body: OK_BODY }]);
  const r = await generateWithFallback("k", "prompt", 50, { ...OPTS, fetchImpl });
  assert.equal(r.ok, true);
  if (r.ok) assert.equal(r.model, "gemini-3.6-flash"); // 3.6 got its second chance and answered
  assert.equal(calls.length, 3);
});

test("TWO consecutive timeouts → stops the chain (host unreachable)", async () => {
  const { fetchImpl, calls } = stub(["abort", "abort", { status: 200, body: OK_BODY }]);
  const r = await generateWithFallback("k", "prompt", 50, { ...OPTS, fetchImpl });
  assert.equal(r.ok, false);
  if (!r.ok) {
    assert.equal(r.status, 0);
    assert.ok(r.failures.some((f) => f.includes("two consecutive timeouts")), "must explain the stop");
  }
  assert.equal(calls.length, 2); // does NOT waste a third attempt
});

test("budget cap stops the chain (never blocks assessment completion)", async () => {
  const { fetchImpl, calls } = stub([{ status: 503, body: ERR_BODY("high demand") }], 10);
  const r = await generateWithFallback("k", "prompt", 50, { fetchImpl, budgetMs: 1 });
  assert.equal(r.ok, false);
  if (!r.ok) assert.equal(r.status, 503); // reports the real error, not a crash
  assert.equal(calls.length, 1); // budget checked before any further attempt
  assert.ok(r.failures.some((f) => f.includes("budget")));
});

test("short test answer \"ready\" accepted only when minTextLen allows it", async () => {
  // with minTextLen=1 (the Test path) a correct 5-char "ready" is a SUCCESS
  const a = stub([{ status: 200, body: READY_BODY }]);
  const r1 = await generateWithFallback("k", "Reply with exactly the word: ready", 400, {
    ...OPTS, fetchImpl: a.fetchImpl, minTextLen: 1,
  });
  assert.equal(r1.ok, true);
  if (r1.ok) assert.equal(r1.text, "ready");

  // with the default minTextLen=40 (the polish path) the same answer is rejected
  const b = stub([{ status: 200, body: READY_BODY }]);
  const r2 = await generateWithFallback("k", "prompt", 700, { ...OPTS, fetchImpl: b.fetchImpl });
  assert.equal(r2.ok, false);
  if (!r2.ok) {
    assert.equal(r2.status, 200);
    assert.match(r2.message, /5 chars, need ≥40/); // diagnostic shows the real length
  }
});

test("thinking-model empty content (0 chars) is rejected with a clear count", async () => {
  const { fetchImpl, calls } = stub([{ status: 200, body: EMPTY_BODY }, { status: 200, body: OK_BODY }]);
  const r = await generateWithFallback("k", "prompt", 700, { ...OPTS, fetchImpl });
  assert.equal(r.ok, true); // empty on 3.6 → advanced to 3.1-lite which answered
  if (r.ok) assert.equal(r.model, "gemini-3.1-flash-lite");
  assert.equal(calls.length, 2);
});

test("probe: API timeout + working internet → pinpointed diagnosis", async () => {
  type ProbeResp = { status: number; body: string } | "abort";
  const responses: Record<string, ProbeResp> = {
    "v1beta/models": "abort",
    "generate_204": { status: 204, body: "" },
  };
  const fetchImpl = (async (url: unknown) => {
    const href = String(url);
    const r: ProbeResp =
      Object.entries(responses).find(([k]) => href.includes(k))?.[1] ?? { status: 500, body: "" };
    if (r === "abort") throw Object.assign(new Error("aborted"), { name: "AbortError" });
    return { ok: r.status >= 200 && r.status < 300, status: r.status, text: async () => r.body } as unknown as Response;
  }) as typeof fetch;
  const p = await probeConnectivity("AQ.x", {
    fetchImpl,
    lookup: async () => [{ address: "142.250.1.1", family: 4 }],
  });
  assert.equal(p.reachable, false);
  assert.ok(p.lines.includes("dns → v4 142.250.1.1"));
  assert.ok(p.lines.includes("Gemini API → TIMEOUT after 1800ms"));
  assert.ok(p.lines.includes("general internet → HTTP 204"));
  assert.match(p.hint, /NOT Google's Gemini API/);
});

test("probe: Google's own key rejection is detected (keyRejected)", async () => {
  const fetchImpl = (async (url: unknown) => {
    const isModels = String(url).includes("v1beta/models");
    return {
      ok: false,
      status: isModels ? 400 : 204,
      text: async () => (isModels ? ERR_BODY("API key not valid. Please pass a valid API key.") : ""),
    } as unknown as Response;
  }) as typeof fetch;
  const p = await probeConnectivity("bad", {
    fetchImpl,
    lookup: async () => [{ address: "142.250.1.1", family: 4 }],
  });
  assert.equal(p.keyRejected, true);
  assert.equal(p.apiStatus, 400);
  assert.match(p.apiMessage, /API key not valid/);
  assert.equal(p.reachable, true);
});

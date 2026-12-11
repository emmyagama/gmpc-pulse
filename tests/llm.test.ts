import { test } from "node:test";
import assert from "node:assert/strict";
import { generateWithFallback } from "../src/lib/llm";

/* Offline tests for the resilience chain — no network, stubbed responses.
   Scenarios mirror real Google behaviours: 503 high demand, 404 retired
   model, 401 bad key, network failure, and the total-time budget. */

const OK_BODY = JSON.stringify({
  candidates: [{ content: { parts: [{ text: "ready ".repeat(12).trim() }] } }],
});
const ERR_BODY = (m: string) => JSON.stringify({ error: { message: m } });

type StubResp = { status: number; body: string } | "network";

function stub(responses: StubResp[], delayMs = 0) {
  let i = 0;
  const calls: string[] = [];
  const fetchImpl = (async (url: unknown, init?: { headers?: Record<string, string> }) => {
    calls.push(`${String(url)}|hdr=${init?.headers?.["x-goog-api-key"] ? "yes" : "NO"}`);
    if (delayMs) await new Promise((r) => setTimeout(r, delayMs));
    const r = responses[Math.min(i, responses.length - 1)];
    i++;
    if (r === "network") throw new TypeError("fetch failed");
    return {
      ok: r.status >= 200 && r.status < 300,
      status: r.status,
      text: async () => r.body,
    } as unknown as Response;
  }) as typeof fetch;
  return { fetchImpl, calls };
}

const OPTS = { backoffMs: 5, budgetMs: 5000 };

test("503 twice on first model → retries, then succeeds on the next model", async () => {
  const { fetchImpl, calls } = stub([
    { status: 503, body: ERR_BODY("This model is currently experiencing high demand.") },
    { status: 503, body: ERR_BODY("This model is currently experiencing high demand.") },
    { status: 200, body: OK_BODY },
  ]);
  const r = await generateWithFallback("AQ.test-key", "prompt", 50, { ...OPTS, fetchImpl });
  assert.equal(r.ok, true);
  if (r.ok) {
    assert.equal(r.model, "gemini-3.6-flash"); // fell through 3.8 → 3.6
    assert.equal(r.failures.length, 2);
    assert.ok(r.text.length >= 40);
  }
  assert.equal(calls.length, 3);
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
    { status: 404, body: ERR_BODY("models/gemini-3.8-flash is not found for API version v1beta") },
    { status: 200, body: OK_BODY },
  ]);
  const r = await generateWithFallback("k", "prompt", 50, { ...OPTS, fetchImpl });
  assert.equal(r.ok, true);
  if (r.ok) assert.equal(r.model, "gemini-3.6-flash");
  assert.equal(calls.length, 2); // no retry on 404 — straight to model 2
});

test("every model busy (503 ×6) → chain exhausts, failure history lists all attempts", async () => {
  const busy = { status: 503, body: ERR_BODY("high demand") };
  const { fetchImpl, calls } = stub([busy, busy, busy, busy, busy, busy]);
  const r = await generateWithFallback("k", "prompt", 50, { ...OPTS, fetchImpl });
  assert.equal(r.ok, false);
  if (!r.ok) {
    assert.equal(r.model, "gemini-3.1-flash-lite"); // died on the last model
    assert.equal(r.failures.length, 6);             // 3 models × 2 attempts each
  }
  assert.equal(calls.length, 6);
});

test("network failure is transient → retried on the same model", async () => {
  const { fetchImpl, calls } = stub(["network", { status: 200, body: OK_BODY }]);
  const r = await generateWithFallback("k", "prompt", 50, { ...OPTS, fetchImpl });
  assert.equal(r.ok, true);
  if (r.ok) assert.equal(r.model, "gemini-3.8-flash"); // recovered in place
  assert.equal(calls.length, 2);
});

test("budget cap stops the chain (never blocks assessment completion)", async () => {
  const { fetchImpl, calls } = stub([{ status: 503, body: ERR_BODY("high demand") }], 10);
  const r = await generateWithFallback("k", "prompt", 50, {
    fetchImpl, backoffMs: 60000, budgetMs: 1, // any backoff/retry would blow the budget
  });
  assert.equal(r.ok, false);
  if (!r.ok) assert.equal(r.status, 503); // reports the real error, not a crash
  assert.equal(calls.length, 1); // budget checked before any further attempt
  assert.ok(r.failures.some((f) => f.includes("budget")));
});

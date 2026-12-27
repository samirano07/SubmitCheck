import test from "node:test";
import assert from "node:assert/strict";
import handler from "./api/check.js";
import { weighted, structure, ground, localGrade } from "./grading.mjs";
import { passages, draft } from "./engine.mjs";
test("preserves a weighted group and handles common formats", () => {
  const rows = structure(
    "Rubric:\n1. Explain it. Give evidence. (30 pts)\n70% - Analyze the result\nTotal 100 points",
  );
  assert.deepEqual(
    rows.map((r) => r.weight),
    [30, 70],
  );
  assert.equal(weighted([{ ...rows[0], status: "Passed" }, rows[1]]).score, 30);
  assert.equal(
    weighted([{ weight: 999, status: "Passed" }, { weight: 1 }]).score,
    99,
  );
});
test("weights cannot override word count rules", () => {
  const result = localGrade(
    draft,
    structure(
      "Write at least 100 words. (10 pts)\nInclude an introduction. (30 pts)",
    ),
    passages(draft.text),
  );
  assert.equal(result.score, 75);
  assert.equal(result.rows[0].measured, true);
});
const parts = [{ t: "Our community garden distributes free produce." }];
const criteria = [
  {
    q: "Describe food access",
    weight: 10,
    source: "Describe food access (10 pts)",
  },
];
const answer = {
  id: 0,
  status: "Passed",
  confidence: "High",
  reason: "Distribution explained",
  evidence: [{ passage: 0, quote: "distributes free produce" }],
};
test("rejects fabricated, incomplete, ambiguous or uncertain support", () => {
  for (const set of [
    [],
    [answer, answer],
    [{ ...answer, confidence: "Low" }],
    [{ ...answer, evidence: [] }],
    [{ ...answer, evidence: [{ passage: 0, quote: "fake quotation" }] }],
    [{ ...answer, evidence: [{ passage: 1, quote: parts[0].t }] }],
  ])
    assert.equal(ground(criteria, parts, set)[0].status, "Review");
  assert.equal(ground(criteria, parts, [answer])[0].status, "Passed");
});
async function invoke(body, token) {
  const res = {
    setHeader() {},
    status(code) {
      this.code = code;
      return this;
    },
    json(payload) {
      this.payload = payload;
    },
  };
  await handler(
    {
      method: body ? "POST" : "GET",
      headers: { authorization: token, "content-type": "application/json" },
      body,
    },
    res,
  );
  return res;
}
test("server does not leak secrets and checks authentication, quota and exact source quotes", async (t) => {
  process.env.SUPABASE_URL = "https://test.supabase.co";
  process.env.SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
  process.env.GEMINI_API_KEY = "private-test-key";
  const post = { rubric: criteria[0].source, parts };
  assert.ok(
    !JSON.stringify((await invoke()).payload).includes("private-test-key"),
  );
  delete process.env.ENABLE_GEMINI;
  assert.equal((await invoke()).payload.gemini, false);
  assert.equal((await invoke(post)).code, 503);
  process.env.ENABLE_GEMINI = "true";
  assert.equal((await invoke(post)).code, 401);
  assert.equal((await invoke({ ...post, parts: [] })).code, 400);
  let allow = false,
    source = criteria[0].source;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    if (url.endsWith("/user"))
      return Response.json({ email_confirmed_at: "today" });
    if (url.endsWith("/submitcheck_claim")) return Response.json(allow);
    assert.equal(options.headers["x-goog-api-key"], "private-test-key");
    const json = JSON.parse(options.body).generationConfig.responseJsonSchema
      .properties.criteria
      ? { criteria: [{ requirement: criteria[0].q, source }] }
      : { answers: [answer] };
    return Response.json({
      candidates: [{ content: { parts: [{ text: JSON.stringify(json) }] } }],
    });
  });
  assert.equal((await invoke(post, "Bearer test")).code, 429);
  allow = true;
  const result = await invoke(post, "Bearer test");
  assert.equal(result.code, 200);
  assert.equal(result.payload.rows[0].weight, 10);
  assert.equal(result.payload.rows[0].status, "Passed");
  source = "invented";
  assert.equal((await invoke(post, "Bearer test")).code, 502);
  delete process.env.GEMINI_API_KEY;
  assert.equal((await invoke(post, "Bearer test")).code, 503);
});

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  sample,
  draft,
  revision,
  evaluate,
  requirements,
  passages,
} from "./engine.mjs";
function run(doc, text = sample.text) {
  return evaluate(doc, requirements(text), passages(doc.text));
}
test("revision recovers count and headings", () => {
  assert.equal(run(draft).score, 17);
  assert.equal(run(revision).score, 67);
});
test("no fabricated passage", () => {
  const row = run(draft).rows[2];
  assert.ok(draft.text.includes(passages(draft.text)[row.index].t));
  assert.equal(row.status, "Review");
});
test("numeric range and cap", () => {
  assert.deepEqual(
    run(
      draft,
      "50–70 words\nNo more than 65 words\nWord count: 65-70",
    ).rows.map((r) => r.status),
    ["Passed", "Missing", "Passed"],
  );
});
test("page counts only on PDF", () => {
  const doc = { name: "a.pdf", text: "a\fb" };
  assert.equal(run(doc, "At least 2 pages").score, 100);
  assert.equal(run(draft, "At least 2 pages").rows[0].status, "Review");
});
test("format and reference quality require human review", () => {
  assert.deepEqual(
    run(revision, "APA style\nAt least 2 scholarly references").rows.map(
      (r) => r.status,
    ),
    ["Review", "Review"],
  );
});
test("semantic ranking can identify a paraphrase without keyword overlap", () => {
  const doc = {
    name: "a.txt",
    text: "Rain today\nAutomobiles reduce travel time",
  };
  assert.equal(
    evaluate(doc, ["Explain how cars save hours"], passages(doc.text), [
      [0, 1],
      [1, 0],
      [0, 1],
    ]).rows[0].index,
    1,
  );
});
test("LaTeX notation does not inflate the English word count", () => {
  const doc = {
    name: "test.txt",
    text: "An equation\n$$x ^ { 2 } + 3 x = 0$$",
  };
  assert.equal(run(doc, "At least 3 words").words, 2);
});

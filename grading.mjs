import { requirements, evaluate, sample } from "./engine.mjs";

export function splitWeight(text) {
  const match =
    text.match(
      /(?:^|\s|[([:–—-])(\d{1,4}(?:\.\d{1,2})?)\s*(?:%|pts?\b|points?\b|marks?\b)[.)\]]*\s*$/i,
    ) ||
    text.match(
      /^\s*[(\[]?(\d{1,4}(?:\.\d{1,2})?)\s*(?:%|pts?\b|points?\b|marks?\b)[.)\]]*\s*[:–—-]?\s+/i,
    );
  if (!match || +match[1] <= 0) return { q: text, weight: 1 };
  const q = text.replace(match[0], "").trim();
  return q ? { q, weight: +match[1] } : { q: text, weight: 1 };
}
export function structure(text) {
  const lines = text
    .split(/[\n\f]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  return lines.flatMap((line) => {
    const clean = line.replace(/^(?:[-*•●]+|\d+[.)])\s*/, "");
    if (
      !clean ||
      /^(?:rubric|criteria|requirements|instructions|assignment instructions):?$/i.test(
        clean,
      ) ||
      /^total\s*:?\s*\d+\s*(?:%|points?|marks?|pts?)$/i.test(clean)
    )
      return [];
    const item = splitWeight(clean);
    return item.q !== clean
      ? [{ ...item, source: clean }]
      : requirements(clean).map((q) => ({ q, weight: 1, source: q }));
  });
}
export function weighted(rows) {
  const total = rows.reduce((s, r) => s + (r.weight ?? 1), 0);
  const earned = rows.reduce(
    (s, r) => s + (r.status === "Passed" ? (r.weight ?? 1) : 0),
    0,
  );
  return {
    earned: +earned.toFixed(2),
    total: +total.toFixed(2),
    score: total
      ? Math.min(earned < total ? 99 : 100, Math.round((100 * earned) / total))
      : 0,
  };
}
export function localGrade(doc, criteria, parts, vec) {
  const { rows, words } = evaluate(
    doc,
    criteria.map((c) => c.q),
    parts,
    vec,
  );
  const checked = rows.map((row, i) => ({
    ...row,
    ...criteria[i],
    confidence: row.measured
      ? "High"
      : row.status === "Passed"
        ? "Medium"
        : row.index >= 0 && vec
          ? "Medium"
          : "Low",
    method: row.measured
      ? "Rule"
      : row.status === "Passed"
        ? "Heading"
        : vec
          ? "Semantic match"
          : "Keywords",
  }));
  return { rows: checked, words, ...weighted(checked) };
}
export function ground(criteria, parts, answers) {
  if (!Array.isArray(answers)) throw Error("Invalid response");
  return criteria.map((c, i) => {
    const matches = answers.filter((a) => a?.id === i);
    const a = matches.length === 1 ? matches[0] : null;
    const uncertain = {
      ...c,
      status: "Review",
      confidence: "Low",
      method: "Gemini",
      index: -1,
      detail:
        "No reliable supporting excerpt. Check this requirement manually.",
    };
    if (
      !a ||
      typeof a.reason !== "string" ||
      !Array.isArray(a.evidence) ||
      !["Passed", "Review", "Missing"].includes(a.status)
    )
      return uncertain;
    const verified = a.evidence
      .slice(0, 6)
      .filter(
        (e) =>
          Number.isInteger(e?.passage) &&
          typeof e.quote === "string" &&
          e.quote.trim().length >= 8 &&
          parts[e.passage]?.t.includes(e.quote),
      );
    if (!verified.length || verified.length !== a.evidence.length)
      return uncertain;
    const confidence = ["High", "Medium", "Low"].includes(a.confidence)
      ? a.confidence
      : "Low";
    return {
      ...uncertain,
      confidence,
      status: confidence === "High" ? a.status : "Review",
      detail: a.reason.slice(0, 500),
      index: verified[0].passage,
      verified,
    };
  });
}

export const demoRubric = {
  ...sample,
  text: sample.text
    .split("\n")
    .map((t, i) => t + " (" + [10, 10, 30, 20, 10, 20][i] + " pts)")
    .join("\n"),
};

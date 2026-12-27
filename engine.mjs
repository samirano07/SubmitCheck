export const sample = {
  name: "Urban gardens · Rubric",
  text: "Write at least 100 words.\nInclude an introduction.\nExplain how urban gardens improve access to fresh food.\nDiscuss a limitation of the project.\nInclude a conclusion.\nList at least 2 references.",
};
export const draft = {
  name: "Urban gardens · First draft",
  text: "Introduction\nUrban gardens can improve access to fresh food by growing vegetables within walking distance of homes. In our neighborhood, families without cars have to take two buses to the supermarket.\n\nFood access\nOur school garden would offer a weekly produce stand. Students could collect tomatoes and beans after class, avoiding the bus trip and bringing free produce home.\n\nReferences\nRivera, J. (2024). Growing food together. Example Press.",
};
export const revision = {
  name: "Urban gardens · Revision",
  text:
    draft.text.replace(
      "References",
      "Limitations\nOne limitation is that the garden needs volunteers over the summer. A weekly rota shared by families could keep the beds watered while school is closed.\n\nConclusion\nA garden cannot replace the supermarket, but it could give families a reliable source of vegetables close to home. The school should pilot one bed this spring.\n\nReferences",
    ) + "\nWong, L. (2025). Community gardens in schools. Example Press.",
};
export function requirements(text) {
  return [
    ...new Set(
      text
        .split(/\n+|(?<=[.!?;])\s+(?=[A-Z])/)
        .map((x) => x.replace(/^\s*(?:[-*•●]+|\d+[.)])\s*/, "").trim())
        .filter(
          (x) =>
            x.length > 1 &&
            !/^(rubric|requirements|assignment instructions|criteria|instructions):?$/i.test(
              x,
            ),
        ),
    ),
  ];
}
export function passages(text) {
  return text
    .split("\f")
    .flatMap((page, i) =>
      page
        .split(/\n+/)
        .flatMap((line) => line.match(/.{1,530}(?:\s|$)|.{530}/g) || [])
        .map((t) => ({ page: i + 1, t: t.trim() })),
    )
    .filter((x) => x.t);
}
const tokens = (s) =>
  s.toLowerCase().match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) || [];
const key = (s) =>
  tokens(s)
    .filter(
      (w) =>
        w.length > 2 &&
        !"the and with from should your explain include discuss describe provide must about how for that use write"
          .split(" ")
          .includes(w),
    )
    .map((w) => w.replace(/s$/, ""));
export function evaluate(doc, reqs, parts, vec) {
  const words = tokens(doc.text.replace(/\$\$[^\n]+?\$\$/g, " ")).length;
  const lines = parts.map((p) => p.t);
  const start = lines.findIndex((t) =>
    /^(references|bibliography|works cited):?$/i.test(t),
  );
  const sources = [
    ...new Set(
      lines
        .slice(start + 1)
        .filter((t) => /https?:\/\/|\b(?:19|20)\d\d\b|doi:|^\[\d+\]/i.test(t)),
    ),
  ];
  const rows = reqs.map((q, i) => {
    const s = q
      .toLowerCase()
      .replace(/(\d),(?=\d{3})/g, "$1")
      .replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten)\b/g, (w) =>
        String(
          "zero one two three four five six seven eight nine ten"
            .split(" ")
            .indexOf(w),
        ),
      );
    const result = (status, detail, index = -1, measured = false) => ({
      q,
      measured,
      status,
      detail,
      index,
    });
    const number = s
      .replace(
        /(words?|pages?)\s*(?:count|limit)?\s*[:=]\s*(\d+(?:\s*[-–]\s*\d+)?)/g,
        "$2 $1",
      )
      .match(
        /(\d+)(?:\s*(?:-|–|to|and)\s*(\d+))?[\s-]*(?:(?:academic|scholarly|credible|distinct|peer-reviewed|different|reliable|external|unique)\s+)*(words?|sources?|references?|pages?|citations?)\b/,
      );
    if (number) {
      let [, a, b, kind] = number;
      if (
        /per (section|paragraph|page)|excluding|exclude|each|abstract of|introduction of/.test(
          s,
        )
      )
        return result(
          "Review",
          "This count applies to part of the document. Check the specified section manually.",
        );
      let ref = /source|reference|citation/.test(kind),
        page = kind.startsWith("page");
      if (page && !doc.name.toLowerCase().endsWith(".pdf"))
        return result("Review", "Page counts require a PDF.");
      if (ref && start < 0)
        return result(
          "Review",
          "No separate reference list detected. Verify sources manually.",
        );
      const n = ref
        ? sources.length
        : page
          ? doc.text.split("\f").length
          : words;
      const max =
        /maximum|max|at most|up to|no more|limit|not exceed|fewer than|less than|under/.test(
          s,
        );
      const exact = /exactly/.test(s),
        strict = /fewer than|less than|under/.test(s);
      const ok = b
        ? n >= +a && n <= +b
        : exact
          ? n === +a
          : max
            ? strict
              ? n < +a
              : n <= +a
            : /more than|over /.test(s)
              ? n > +a
              : n >= +a;
      return result(
        ref ? "Review" : ok ? "Passed" : "Missing",
        ref
          ? n +
              " possible reference lines. Verify distinct sources and quality manually."
          : n +
              " " +
              (page ? "pages" : "words (including headings and references)") +
              ". " +
              (ok
                ? "Meets the count."
                : "Adjust the length to match this requirement."),
        ref ? start : -1,
        !ref,
      );
    }
    if (/\bpdf\b/.test(s) && /file|format|submit|upload/.test(s))
      return result(
        doc.pasted ? "Review" : /\.pdf$/i.test(doc.name) ? "Passed" : "Missing",
        doc.pasted
          ? "Pasted text has no file format."
          : "Provided file: " + doc.name,
        -1,
        !doc.pasted,
      );
    const heading = s.match(
      /\b(introduction|conclusion|abstract|appendix|methodology|limitations?|references|bibliography|counterargument|discussion|results)\b/,
    );
    if (
      heading &&
      !/avoid|do not|must not/.test(s) &&
      key(s).length <= 2 &&
      !/\d|apa|mla/.test(s)
    ) {
      let idx = lines.findIndex(
        (t) =>
          t.length < 85 &&
          t
            .toLowerCase()
            .replace(/^\d+[.)]?\s*/, "")
            .startsWith(heading[1].replace(/s$/, "")),
      );
      if (idx >= 0 && lines[idx + 1]?.length > 24)
        return result(
          "Passed",
          "Section heading and following text found. Check the content yourself.",
          idx,
        );
    }
    const terms = key(s);
    const scores = parts.map(({ t }, j) => {
      const set = new Set(key(t)),
        overlap =
          terms.filter((w) => set.has(w)).length / Math.max(1, terms.length);
      return vec
        ? vec[i].reduce((sum, v, k) => sum + v * vec[j + reqs.length][k], 0) *
            0.8 +
            0.2 * overlap
        : overlap;
    });
    const top = Math.max(...scores),
      idx = scores.indexOf(top);
    if (
      /format|font|spacing|margin|apa|mla|cite|style|plagiarism|originality|avoid|do not|must not/.test(
        s,
      )
    )
      return result(
        "Review",
        "Verify this manually in the original document. Extracted text may omit formatting.",
        top > 0.32 ? idx : -1,
      );
    return top >= (vec ? 0.31 : 0.35)
      ? result(
          "Review",
          "Closest passage found. Check that it addresses every part of the requirement.",
          idx,
        )
      : result(
          "Missing",
          "No clear match found. Add evidence or verify manually.",
        );
  });
  return {
    rows,
    words,
    score: Math.round(
      (rows.filter((r) => r.status === "Passed").length * 100) / rows.length,
    ),
  };
}

import React, { useState, useRef, useEffect } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";
import "./review.css";

export function FormulaText({ text }) {
  return text.split(/(\$\$[^\n]+?\$\$)/g).map((s, i) => {
    if (i % 2 === 0 || s.length > 700) return s;
    try {
      const html = katex.renderToString(s.slice(2, -2), {
        trust: false,
        maxExpand: 150,
        maxSize: 12,
        throwOnError: true,
        displayMode: false,
        strict: "ignore",
      });
      return (
        <span
          key={i}
          className="mathOutput"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      );
    } catch {
      return s;
    }
  });
}
export function Review({ source, value, save, close }) {
  const [page, go] = useState(0),
    [pages, edit] = useState(() => value.text.split("\f"));
  const [area, select] = useState(null),
    [ready, show] = useState(false),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [answer, answerIs] = useState("");
  const image = useRef(),
    start = useRef(),
    controller = useRef(),
    field = useRef();
  const count = pages.length;
  useEffect(() => {
    let active = true;
    show(false);
    select(null);
    answerIs("");
    fail("");
    import("./read.js")
      .then((x) => x.previewPage(source, page))
      .then((canvas) => {
        if (!active) return;
        const c = image.current;
        c.width = canvas.width;
        c.height = canvas.height;
        c.getContext("2d").drawImage(canvas, 0, 0);
        canvas.width = 0;
        show(true);
      })
      .catch(() => {
        if (active) fail("Preview unavailable. You can still edit the text.");
      });
    return () => {
      active = false;
      controller.current?.abort();
    };
  }, [page]);
  const point = (e) => {
    const r = image.current.getBoundingClientRect();
    return [
      Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)),
      Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)),
    ];
  };
  const change = (t) => edit(pages.map((s, i) => (i === page ? t : s)));
  function insert() {
    const el = field.current;
    const { selectionStart: a, selectionEnd: b } = el;
    const pos = a === b && a === 0 ? pages[page].length : a;
    const end = a === b ? pos : b;
    const equation = "$$" + answer.trim() + "$$";
    change(
      pages[page].slice(0, pos) +
        (pos === pages[page].length && pos ? "\n" : "") +
        equation +
        pages[page].slice(end),
    );
    answerIs("");
    select(null);
  }
  async function recognize() {
    wait(true);
    fail("");
    answerIs("");
    const ac = new AbortController();
    controller.current = ac;
    try {
      const { enhance, recognizeMath } = await import("./formula.js");
      const c = document.createElement("canvas"),
        src = image.current;
      c.width = Math.round(src.width * area.w);
      c.height = Math.round(src.height * area.h);
      c.getContext("2d").drawImage(
        src,
        src.width * area.x,
        src.height * area.y,
        c.width,
        c.height,
        0,
        0,
        c.width,
        c.height,
      );
      enhance(c);
      const text = await recognizeMath(
        c,
        { x: 0, y: 0, w: c.width, h: c.height },
        ac.signal,
      );
      if (!text) throw Error();
      answerIs(text);
    } catch {
      fail(
        "Could not read this equation. Try a tighter selection around one formula.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <div className="scanEditor">
      <h2>Review scan</h2>
      <p>
        Drag around one equation on the page. Check the result before inserting
        it.
      </p>
      <div className="scanNav">
        <button disabled={busy || page === 0} onClick={() => go(page - 1)}>
          ‹ Previous
        </button>
        Page {page + 1} of {count}
        <button
          disabled={busy || page === count - 1}
          onClick={() => go(page + 1)}
        >
          Next ›
        </button>
      </div>
      <div className="scanColumns">
        <div className="scanView">
          <div className="sheet">
            <canvas
              ref={image}
              aria-label="Drag to select an equation"
              onPointerDown={(e) => {
                if (!ready || busy) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                start.current = point(e);
                select(null);
                answerIs("");
              }}
              onPointerMove={(e) => {
                if (!start.current) return;
                const [x, y] = point(e),
                  [a, b] = start.current;
                select({
                  x: Math.min(a, x),
                  y: Math.min(b, y),
                  w: Math.abs(a - x),
                  h: Math.abs(b - y),
                });
              }}
              onLostPointerCapture={() => {
                start.current = null;
              }}
            />
            {area && (
              <div
                className="selection"
                style={{
                  left: area.x * 100 + "%",
                  top: area.y * 100 + "%",
                  width: area.w * 100 + "%",
                  height: area.h * 100 + "%",
                }}
              />
            )}
          </div>
        </div>
        <div className="transcript">
          <label>
            Recognized text
            <textarea
              ref={field}
              aria-label="Recognized text"
              value={pages[page]}
              onChange={(e) => change(e.target.value)}
            />
          </label>
          {pages[page]
            .split("\n")
            .filter((t) => t.includes("$$"))
            .map((t, i) => (
              <div className="mathPreview" key={i}>
                <FormulaText text={t} />
              </div>
            ))}
          <button
            className="confirm"
            disabled={
              !ready || busy || !area || area.w < 0.01 || area.h < 0.005
            }
            onClick={recognize}
          >
            {busy ? "Reading formula…" : "Read selected equation"}
          </button>
          {error && <p role="alert">{error}</p>}
          {answer && (
            <>
              <div className="mathPreview">
                <FormulaText text={"$$" + answer + "$$"} />
              </div>
              <p>
                Highlight text above to replace it, or place the cursor to
                insert.
              </p>
              <button className="confirm" onClick={insert}>
                Insert equation
              </button>
            </>
          )}
        </div>
      </div>
      <div className="scanFoot">
        <button onClick={close}>Cancel</button>
        <button
          className="primary"
          disabled={busy || !pages.join("").trim()}
          onClick={() => save(pages.join("\f"))}
        >
          Save text
        </button>
      </div>
    </div>
  );
}

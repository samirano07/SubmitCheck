import { Review, FormulaText } from "./review.jsx";
import React, { useState as state, useRef, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  UserRound,
  Cloud,
  CircleHelp,
  History,
  FilePlus2,
  ShieldCheck,
  ClipboardList,
  FileText,
  ClipboardPaste,
  X,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  FlaskConical,
  Trash2,
  Download,
  RotateCcw,
  Check,
  CircleAlert,
  LoaderCircle,
  Sun,
  Moon,
} from "lucide-react";
import "@fontsource-variable/inter";
import "@fontsource-variable/manrope";
import "./style.css";
import "./sky.css";
import "./cloud.css";
import { Account, useCloud, request } from "./cloud.jsx";
import { demoRubric, localGrade, weighted, structure } from "./grading.mjs";
import { draft, revision, passages } from "./engine.mjs";
import { read, accept } from "./read.js";

function Art({ purple }) {
  const c = purple ? "#8554f8" : "#3478ff",
    id = purple ? "p" : "b";
  return (
    <svg width="106" height="92" viewBox="0 0 106 92" aria-hidden="true">
      <defs>
        <linearGradient id={id} x2=".4" y2="1">
          <stop stopColor="white" />
          <stop offset="1" stopColor={purple ? "#ece6ff" : "#e0ecff"} />
        </linearGradient>
      </defs>
      <ellipse cx="53" cy="82" rx="34" ry="4" fill={c} opacity=".1" />
      <g transform="rotate(-14 50 48)">
        <rect
          x="24"
          y="13"
          width="48"
          height="64"
          rx="7"
          fill={c}
          opacity=".24"
        />
        <rect
          x="24"
          y="13"
          width="48"
          height="64"
          rx="7"
          stroke={c}
          strokeOpacity=".4"
          fill="none"
        />
      </g>
      <g transform="rotate(8 53 48)">
        <path
          d="M35 78q-6 0-6-6V17q0-6 6-6h30l15 15v46q0 6-6 6Z"
          fill={"url(#" + id + ")"}
          stroke={c}
          strokeOpacity=".65"
          strokeWidth="1.5"
        />
        <path d="M65 11v10q0 5 5 5h10" fill={c} opacity=".45" />
        {[34, 47, 60].map((y, i) => (
          <g key={y} stroke={c} strokeLinecap="round" strokeWidth="3.3">
            <path
              d={
                "M" +
                (purple ? 39 : 50) +
                " " +
                y +
                "h" +
                (purple ? (i === 2 ? 19 : 30) : 19)
              }
              opacity=".55"
            />
            {!purple && (
              <path
                d={"M37 " + y + "l2.5 2.5 5-6"}
                strokeWidth="2.2"
                fill="none"
              />
            )}
          </g>
        ))}
      </g>
      <circle cx="78" cy="68" r="14" fill={c} stroke="white" strokeWidth="2" />
      <path
        d="M78 74V62m-5 5 5-5 5 5"
        stroke="white"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <path
        fill={c}
        opacity=".65"
        d="M10 27q1 6 6 7-5 1-6 7-1-6-6-7 5-1 6-7M94 34q1 5 5 6-4 1-5 6-1-5-5-6 4-1 5-6"
      />
      <circle cx="11" cy="58" r="2" fill={c} opacity=".35" />
    </svg>
  );
}
function Upload({ right = false, value, set, error, lock, onReading }) {
  const [paste, P] = state(false),
    [drag, D] = state(false),
    [reading, R] = state("");
  const task = useRef(null),
    source = useRef(null);
  const [review, showReview] = state(false);
  useEffect(() => {
    if (!value || (!value.pasted && !value.edited)) P(false);
  }, [value]);
  const input = useRef(),
    title = right ? "Your assignment" : "Assignment rubric",
    Icon = right ? FileText : ClipboardList;
  function done() {
    task.current = null;
    R("");
    onReading(false);
  }
  function cancel() {
    task.current?.abort();
    done();
  }
  async function load(list) {
    const files = Array.from(list);
    if (!files.length || task.current || lock) return;
    task.current = new AbortController();
    const { signal } = task.current;
    R("Opening file…");
    onReading(true);
    error("");
    try {
      const result = await read(
        files,
        (t) => {
          if (!signal.aborted) R(t);
        },
        signal,
      );
      if (!signal.aborted) {
        source.current = files;
        set(result);
        if (!result.text.trim()) showReview(true);
        P(false);
      }
    } catch (e) {
      if (!signal.aborted) error(e.message || "Could not open file.");
    } finally {
      if (!signal.aborted) done();
    }
  }
  return (
    <section
      onPaste={(e) => {
        if (e.clipboardData.files.length) {
          e.preventDefault();
          load(e.clipboardData.files);
        }
      }}
      className={"card " + (right ? "purple" : "")}
    >
      <div className="row">
        <span className="badge">
          <Icon size={21} />
        </span>
        <h2>{title}</h2>
        <button
          disabled={lock || reading}
          className="sub"
          onClick={() => P(!paste)}
        >
          {paste ? <FilePlus2 /> : <ClipboardPaste />}
          {paste ? "Upload file" : value ? "Edit text" : "Paste text"}
        </button>
      </div>
      <input
        ref={input}
        hidden
        type="file"
        accept={accept}
        multiple
        onChange={(e) => {
          load(e.target.files);
          e.target.value = "";
        }}
      />
      {paste && !reading ? (
        <textarea
          autoFocus
          disabled={lock}
          aria-label={title}
          placeholder={
            "Paste " +
            (right
              ? "your assignment"
              : "the grading criteria or instructions") +
            " here…"
          }
          value={value?.text || ""}
          onChange={(e) =>
            set({
              name:
                value?.name || (right ? "Pasted assignment" : "Pasted rubric"),
              pasted: value?.pasted ?? !value,
              edited: true,
              text: e.target.value,
            })
          }
        />
      ) : (
        <div
          className={"drop " + (drag ? "drag" : "")}
          onDragOver={(e) => {
            e.preventDefault();
            D(true);
          }}
          onDragLeave={() => D(false)}
          onDrop={(e) => {
            e.preventDefault();
            D(false);
            load(e.dataTransfer.files);
          }}
        >
          <button
            disabled={lock || reading}
            onClick={() => input.current.click()}
            aria-label={"Upload " + title}
          >
            {reading ? (
              <LoaderCircle className="spin" />
            ) : value?.scanned || value?.text.trim() ? (
              <span className="done">
                <Check />
              </span>
            ) : (
              <Art purple={right} />
            )}
            <strong role="status">
              {reading ? (
                reading
              ) : value?.scanned || value?.text.trim() ? (
                value.name
              ) : (
                <>
                  Drop {right ? "assignment" : "rubric"} here or <b>browse</b>
                </>
              )}
            </strong>
            <small>
              {reading ? (
                "Processing on this device"
              ) : value?.scanned || value?.text.trim() ? (
                (value.text.replace(/\$\$[^\n]+?\$\$/g, " ").match(/\S+/g)
                  ?.length || 0) + " words · Click to replace"
              ) : (
                <>
                  PDF, DOCX, TXT or photos · Up to 50 MB
                  <br />
                  JPG, PNG, HEIC, WebP &amp; scanned PDFs
                </>
              )}
            </small>
          </button>
          {reading && (
            <button
              className="remove"
              onClick={cancel}
              aria-label="Cancel reading"
            >
              <X />
            </button>
          )}
          {value && !lock && !reading && (
            <button
              className="remove"
              aria-label={"Remove " + title}
              onClick={() => {
                source.current = null;
                set(null);
              }}
            >
              <X />
            </button>
          )}
        </div>
      )}
      {(value?.scanned > 0 ||
        (source.current && /\.pdf$/i.test(value?.name))) &&
        !reading &&
        !paste && (
          <button
            type="button"
            disabled={!!lock}
            className="reviewScan"
            onClick={() => (source.current ? showReview(true) : P(true))}
          >
            {!value.scanned
              ? "PDF"
              : value.uncertain?.length
                ? "Check unclear pages " + value.uncertain.join(", ")
                : "Scanned " +
                  value.scanned +
                  (value.scanned === 1 ? " page" : " pages")}{" "}
            {value.formulas > 0
              ? " · " +
                value.formulas +
                " equation" +
                (value.formulas === 1 ? "" : "s")
              : ""}{" "}
            · Review text & math
          </button>
        )}
      {review && value && source.current && (
        <Modal close={() => showReview(false)}>
          <Review
            source={source.current}
            value={value}
            save={(text) => {
              set({
                ...value,
                text,
                edited: true,
                uncertain: [],
                formulas: (text.match(/\$\$[^\n]+?\$\$/g) || []).length,
              });
              showReview(false);
            }}
            close={() => showReview(false)}
          />
        </Modal>
      )}
    </section>
  );
}
function Modal({ close, children }) {
  const ref = useRef();
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.currentTarget) close();
      }}
    >
      <article>
        <button className="remove" aria-label="Close" onClick={close}>
          <X />
        </button>
        {children}
      </article>
    </dialog>
  );
}
function Star({ happy }) {
  return (
    <svg className="star" viewBox="0 0 152 134" aria-hidden="true">
      <defs>
        <linearGradient id="sun" x2=".3" y2="1">
          <stop stopColor="#fffa9e" />
          <stop offset=".55" stopColor="#ffe050" />
          <stop offset="1" stopColor="#ffb136" />
        </linearGradient>
      </defs>
      <g transform="rotate(-13 74 68)">
        <path
          d="M64 22Q74 3 84 22l12 23 25 4q22 3 6 19l-18 17 4 25q4 20-15 11l-24-12-24 12q-19 9-15-11l4-25-18-17Q5 52 27 49l25-4Z"
          fill="#ffa32e"
          stroke="white"
          strokeWidth="10"
          strokeLinejoin="round"
        />
        <path
          transform="translate(0 -4)"
          d="M64 22Q74 3 84 22l12 23 25 4q22 3 6 19l-18 17 4 25q4 20-15 11l-24-12-24 12q-19 9-15-11l4-25-18-17Q5 52 27 49l25-4Z"
          fill="url(#sun)"
          stroke="#ffb727"
          strokeWidth="2"
        />
        <path
          d="M61 39l8-15M28 53l14-2"
          stroke="#fffbd0"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <g fill="#ff8e74">
          <ellipse cx="49" cy="76" rx="8" ry="5" />
          <ellipse cx="99" cy="76" rx="8" ry="5" />
        </g>
        <g stroke="#292450" strokeWidth="5" strokeLinecap="round" fill="none">
          {happy ? (
            <path d="M52 66q5-11 10 0M86 66q5-11 10 0" />
          ) : (
            <path className="eyes" d="M57 62v6M91 62v6" strokeWidth="7" />
          )}
          <path
            d={happy ? "M65 74q9 18 18 0Z" : "M67 75q7 9 14 0"}
            fill={happy ? "#e75172" : "none"}
            strokeWidth="4"
          />
        </g>
      </g>
    </svg>
  );
}
function Report({ data, revise, back, update, saveCloud }) {
  const { rows, words, score, prev, doc, ai } = data;
  const [filter, F] = state("All"),
    [index, I] = state(0);
  const parts = passages(doc.text),
    row = rows[index],
    mark = useRef();
  useEffect(() => {
    const el = mark.current;
    if (el) el.parentNode.scrollTop = el.offsetTop - 80;
  }, [index]);

  function toggle() {
    const changed = rows.map((r, i) =>
      i !== index
        ? r
        : r.manual
          ? { ...r, status: r.manual, manual: null }
          : { ...r, manual: r.status, status: "Passed" },
    );
    F("All");
    update({
      ...data,
      rows: changed,
      ...weighted(changed),
    });
  }
  return (
    <div className="report">
      <div className="row tools">
        <button onClick={back}>
          <ArrowLeft />
          Back
        </button>
        <button onClick={() => window.print()}>
          <Download />
          Export PDF
        </button>
        <button className="primary" onClick={revise}>
          <RotateCcw />
          Check revision
        </button>
      </div>
      <section className="card row summary">
        <div className="ring" key={score} style={{ "--score": score + "%" }}>
          <b>{score}%</b>
          {score === 100 && <Star happy />}
        </div>
        <div>
          <h2>{doc.name}</h2>
          <p>
            {words} words ·
            {ai
              ? "MiniLM semantic matching"
              : "Keyword fallback · AI unavailable"}
          </p>
          <small>
            {weighted(rows).earned} / {weighted(rows).total} weighted points
            complete · Includes manual confirmations. This is not a grade.
          </small>
          {prev && (
            <p>
              Previous readiness {prev.score}% ·{" "}
              {score - prev.score >= 0 ? "+" : ""}
              {score - prev.score} points
            </p>
          )}
        </div>
      </section>
      {saveCloud && (
        <button className="confirm" onClick={saveCloud}>
          <Cloud />
          Save to account
        </button>
      )}
      <div className="grid">
        <section className="card">
          <div className="filters">
            {["All", "Passed", "Review", "Missing"].map((f) => (
              <button
                key={f}
                className={filter === f ? "active" : ""}
                onClick={() => {
                  F(f);
                  I(
                    Math.max(
                      0,
                      rows.findIndex((r) => f === "All" || r.status === f),
                    ),
                  );
                }}
              >
                {f} {rows.filter((r) => f === "All" || r.status === f).length}
              </button>
            ))}
          </div>
          {rows.map((r, i) => (
            <button
              key={i}
              hidden={filter !== "All" && r.status !== filter}
              className={"criterion " + (index === i ? "chosen" : "")}
              onClick={() => I(i)}
            >
              <small className={r.status}>
                {prev && prev.rows[i]?.status !== r.status
                  ? prev.rows[i].status + " → "
                  : ""}
                {r.status} · {r.weight ?? 1} pt
                {(r.weight ?? 1) !== 1 ? "s" : ""}
                {r.manual ? " · confirmed by you" : ""}
              </small>
              <FormulaText text={r.q} />
              <span className="print">
                {r.detail} {r.index >= 0 && parts[r.index].t}
              </span>
            </button>
          ))}
          {!rows.some((r) => filter === "All" || r.status === filter) && (
            <p>No checks in this category.</p>
          )}
        </section>
        <section className="card evidence">
          <h2>Evidence</h2>
          <h3>
            <FormulaText text={row.q} />
          </h3>

          <div className="meta">
            <b>{row.method || "Local"}</b>
            <b>{row.confidence || "Low"} confidence</b>
          </div>
          <details>
            <summary>Original requirement and confidence</summary>
            <p>{row.source || row.q}</p>
            <p>
              Confidence describes the automated evidence, before any manual
              confirmation. It is a heuristic, not a probability. High means a
              direct count or strong model judgment with exact evidence.
            </p>
          </details>
          <label className="weights">
            Point weight
            <input
              key={index + "-" + row.weight}
              type="number"
              min="0.01"
              step="0.01"
              max="10000"
              defaultValue={row.weight ?? 1}
              disabled={!!prev}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur();
              }}
              onBlur={(e) => {
                const weight = +e.target.value;
                if (!e.target.validity.valid || weight <= 0) {
                  e.target.value = row.weight ?? 1;
                  return;
                }
                if (weight === (row.weight ?? 1)) return;
                const changed = rows.map((r, i) =>
                  i === index ? { ...r, weight } : r,
                );
                update({ ...data, rows: changed, ...weighted(changed) });
              }}
            />
            {prev ? "Locked for comparison" : "Edit and press Enter"}
          </label>
          <p>{row.detail}</p>
          {row.verified?.map(({ quote, passage }, n) => (
            <blockquote key={n}>
              “{quote}” <small>· Passage {passage + 1}</small>
            </blockquote>
          ))}
          {(row.manual || row.status !== "Passed") && (
            <button className="confirm" onClick={toggle}>
              <Check />
              {row.manual ? "Undo confirmation" : "I verified this requirement"}
            </button>
          )}
          <small>
            {row.index >= 0
              ? doc.name.endsWith(".pdf")
                ? "Page " + parts[row.index].page
                : "Passage " + (row.index + 1)
              : "Extracted document"}
          </small>
          <div className="paper" key={index}>
            {parts.map(({ t }, i) => (
              <p key={i}>
                {row.index === i ? (
                  <mark ref={mark}>
                    <FormulaText text={t} />
                  </mark>
                ) : row.verified?.some((x) => x.passage === i) ? (
                  <mark>
                    <FormulaText text={t} />
                  </mark>
                ) : (
                  <FormulaText text={t} />
                )}
              </p>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
function history() {
  try {
    return JSON.parse(localStorage.getItem("checks") || "[]");
  } catch {
    return [];
  }
}
function App() {
  const cloud = useCloud();
  const [offline, offlineStatus] = state("");
  async function enableOffline() {
    offlineStatus("Downloading app and model…");
    try {
      if (!navigator.serviceWorker) throw Error();
      const registration = await navigator.serviceWorker.register("/sw.js");
      const worker = registration.installing;
      if (worker)
        await new Promise((resolve, reject) => {
          worker.addEventListener("statechange", () => {
            if (worker.state === "redundant") reject();
            if (["installed", "activated"].includes(worker.state)) resolve();
          });
        });
      await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller)
        await new Promise((resolve) =>
          navigator.serviceWorker.addEventListener(
            "controllerchange",
            resolve,
            { once: true },
          ),
        );
      offlineStatus("Local checks are ready offline.");
    } catch {
      offlineStatus(
        "Could not cache the app. Check your connection or browser storage.",
      );
    }
  }
  async function example() {
    E("");
    if (prev) {
      B(revision);
      return;
    }
    L("Preparing sample…");
    try {
      const result = await request({ example: true });
      A(result.rubric);
      B(result.doc);
    } catch {
      A(demoRubric);
      B(draft);
    } finally {
      L("");
    }
  }

  const [rubric, A] = state(null),
    [doc, B] = state(null),
    [data, S] = state(null),
    [prev, V] = state(null),
    [pending, setPending] = state(0),
    [processing, L] = state(""),
    busy = processing || pending > 0,
    [err, E] = state(""),
    [modal, M] = state(""),
    [hist, H] = state(history),
    [dark, T] = state(false),
    [save, W] = state(false);
  function onReading(start) {
    setPending((n) => n + (start ? 1 : -1));
  }
  function reset() {
    A(null);
    B(null);
    V(null);
    S(null);
    E("");
    M("");
  }
  function remember(items) {
    try {
      localStorage.setItem("checks", JSON.stringify(items));
      H(items);
    } catch {
      E("Report could not be saved. Clear some history and try again.");
    }
  }
  async function check(a, b) {
    E("");
    if (!a?.text.trim() || !b?.text.trim())
      return E("Add both your rubric and assignment to run a check.");

    const parts = passages(b.text);
    const criteria = prev
      ? prev.rows.map(({ q, source, weight }) => ({
          q,
          source: source || q,
          weight: weight ?? 1,
        }))
      : structure(a.text);

    if (
      !criteria.length ||
      !parts.length ||
      criteria.length > 80 ||
      parts.length > 400 ||
      a.text.length > 16000
    )
      return E(
        "Use 1–80 criteria (up to 16,000 characters) and 1–400 assignment passages. Try pasting a smaller section.",
      );
    L("Loading local AI…");
    try {
      let vec;
      try {
        vec = await (
          await import("./local.js")
        ).embed([...criteria.map((c) => c.q), ...parts.map((x) => x.t)], L);
      } catch (e) {
        console.warn(e);
      }

      const result = localGrade(b, criteria, parts, vec);
      const next = {
        ...result,
        doc: b,
        rubric: a,
        ai: !!vec,
        date: Date.now(),
        prev: prev ? { score: prev.score, rows: prev.rows } : null,
      };
      S(next);
      if (save) remember([next, ...hist].slice(0, 8));
      window.scrollTo(0, 0);
    } catch (e) {
      E(e.message);
    } finally {
      L("");
    }
  }
  return (
    <div className={(dark ? "app dark" : "app") + (data ? "" : " sky")}>
      {!data && (
        <div className="scenery" aria-hidden="true">
          {Array.from({ length: 6 }, (_, i) => (
            <div className="cloud" key={i} />
          ))}
          {Array.from({ length: 8 }, (_, i) => (
            <i key={i} />
          ))}
        </div>
      )}
      <header>
        <nav>
          <button className="brand" disabled={!!busy} onClick={reset}>
            <img src="/logo.svg" />
            SubmitCheck
          </button>
          <div className="navgroup">
            <button
              disabled={!!busy}
              className={modal !== "history" ? "selected" : ""}
              onClick={reset}
            >
              <FilePlus2 />
              New check
            </button>
            <button disabled={!!busy} onClick={() => M("history")}>
              <History />
              History
            </button>
          </div>
          {cloud.client && (
            <button
              className="cloudNav"
              aria-label="My account"
              disabled={!!busy}
              onClick={() => M("account")}
            >
              <UserRound />
              <span>{cloud.session ? "Account" : "Sign in"}</span>
            </button>
          )}
          <button className="help" onClick={() => M("help")}>
            <CircleHelp />
            <span>How it works</span>
          </button>
          <button
            className="theme"
            aria-label="Toggle theme"
            onClick={() => T(!dark)}
          >
            {dark ? <Sun /> : <Moon />}
          </button>
        </nav>
      </header>
      <main>
        {err && (
          <div role="alert">
            <CircleAlert />
            {err}
            <button onClick={() => E("")}>
              <X />
            </button>
          </div>
        )}
        {data ? (
          <Report
            key={data.date}
            saveCloud={cloud.client ? () => M("account") : null}
            data={data}
            update={(item) => {
              S(item);
              if (hist.some((h) => h.date === item.date))
                remember(hist.map((h) => (h.date === item.date ? item : h)));
            }}
            back={() => {
              S(null);
              A(data.rubric);
              B(data.doc);
              V(null);
            }}
            revise={() => {
              A(data.rubric);
              B(null);
              V(data);
              S(null);
              window.scrollTo(0, 0);
            }}
          />
        ) : (
          <>
            <div className="intro">
              <Star happy={!!(rubric?.text.trim() && doc?.text.trim())} />
              <div className="eyebrow">
                <Sparkles />
                AI-powered assignment checker
              </div>
              <h1>
                {prev ? "Check your " : "Check before you "}
                <em>
                  {prev ? "revision." : "submit."}
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 200 20"
                    preserveAspectRatio="none"
                  >
                    <path
                      d="M4 16Q90 -3 195 9Q207 13 190 14Q100 9 5 20Q-4 20 4 16"
                      fill="#ffbf35"
                    />
                  </svg>
                </em>
              </h1>
              <p>
                {prev
                  ? "Use the same rubric to see what changed since your last check."
                  : "Catch missing requirements with an AI check against your rubric."}
              </p>
              <svg
                className="plane"
                aria-hidden="true"
                viewBox="0 0 210 145"
                fill="none"
              >
                <path
                  d="M4 131C105 136 120 54 79 68S88 142 157 52"
                  stroke="#6996ff"
                  strokeDasharray="5 6"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <g className="wings">
                  <path
                    d="M118 32 200 5l-28 74-19-24-13 11 2-22Z"
                    fill="#85beff"
                  />
                  <path d="m142 44 58-39-48 48-12 13Z" fill="#3262ee" />
                  <path d="M151 51 200 5l-28 74Z" fill="#427aff" />
                </g>
              </svg>
            </div>
            <div className="grid">
              {prev ? (
                <section className="card">
                  <h2>Original rubric</h2>
                  <p>{rubric.name}</p>
                  <p>
                    {prev.rows.length} requirements · {prev.score}% passed
                  </p>
                  <button
                    onClick={() => {
                      S(prev);
                      V(null);
                    }}
                    disabled={!!busy}
                  >
                    <ArrowLeft />
                    Return to report
                  </button>
                </section>
              ) : (
                <Upload
                  onReading={onReading}
                  {...{ value: rubric, set: A, error: E, lock: !!processing }}
                />
              )}
              <Upload
                onReading={onReading}
                right
                value={doc}
                set={B}
                error={E}
                lock={!!processing}
              />
            </div>
            <div className="actions">
              <button
                className="primary run"
                aria-busy={!!busy}
                disabled={!!busy}
                onClick={() => check(rubric, doc)}
              >
                {busy ? (
                  <>
                    <LoaderCircle className="spin" />
                    {processing || "Reading files…"}
                  </>
                ) : (
                  <>
                    <Sparkles />
                    {prev ? "Compare revision" : "Check assignment"}
                    <ArrowRight />
                  </>
                )}
              </button>
              {!busy && (!prev || prev.doc.name === draft.name) && (
                <button className="example" onClick={example}>
                  <FlaskConical />
                  {prev ? "Load sample revision" : "Try a sample assignment"}
                </button>
              )}
            </div>
          </>
        )}
        <footer>
          <ShieldCheck />
          Local analysis · On this device
          <button onClick={() => M("privacy")}>
            {save ? "History on" : "Privacy settings"}
          </button>
        </footer>
      </main>
      {modal && (
        <Modal key={modal} close={() => M("")}>
          {modal === "account" ? (
            <Account
              cloud={cloud}
              report={data}
              open={(report) => {
                S(report);
                A(report.rubric);
                B(report.doc);
                M("");
                E("");
                window.scrollTo(0, 0);
              }}
            />
          ) : modal === "help" ? (
            <>
              <h2>How it works</h2>
              <h3>1. Add the rubric</h3>
              <p>
                Use one requirement per line. For PDFs with tables or wrapped
                lines, edit the extracted text first. Add weights like (10 pts)
                or 30% at the end of a line. Unweighted checks start at 1 point.
                Adjust weights in the first report before comparing revisions.
              </p>
              <h3>2. Add your work</h3>
              <p>
                Choose a PDF, DOCX, TXT or photos up to 50 MB each. Select
                multiple photos together in page order. Printed English is
                recognized on your device. Keep pages upright and well lit.
                Standalone equations are detected automatically. Use Review text
                & math to select any missed formula. Review the text before
                checking, especially for handwriting, formulas and tables.
              </p>
              <h3>3. Check the evidence</h3>
              <p>
                MiniLM ranks passages by meaning. Rules check counts and
                headings. Review possible matches manually. A missing match may
                still be present. Check a revision to compare results.
              </p>
            </>
          ) : modal === "privacy" ? (
            <>
              <h2>Privacy settings</h2>
              <p>
                Checks run on this device. Saving to an account sends the full
                report and both texts to Supabase. Local history is off by
                default.
              </p>
              <button
                className="confirm"
                onClick={enableOffline}
                disabled={offline.startsWith("Downloading")}
              >
                Enable offline checks (~100 MB)
              </button>
              <small role="status">{offline}</small>
              <label style={{ display: "block", marginTop: 12 }}>
                <input
                  type="checkbox"
                  checked={save}
                  onChange={(e) => W(e.target.checked)}
                />{" "}
                Save future checks during this session
              </label>
              <p>
                Up to eight reports including document text stay in this browser
                until removed or replaced. Avoid saving on shared devices.
                Turning this off keeps existing reports.
              </p>
            </>
          ) : (
            <>
              <h2>History</h2>
              {cloud.client && (
                <button className="confirm" onClick={() => M("account")}>
                  Cloud reports
                </button>
              )}
              {hist.length === 0 && <p>No saved checks yet.</p>}
              <button className="example" onClick={() => M("privacy")}>
                Privacy settings
              </button>
              {hist.map((h, i) => (
                <div className="row item" key={h.date}>
                  <button
                    onClick={() => {
                      S(h);
                      M("");
                      E("");
                    }}
                  >
                    {h.doc.name} · {h.score}%<br />
                    {new Date(h.date).toLocaleString()}
                  </button>
                  <button
                    aria-label="Delete report"
                    onClick={() => remember(hist.filter((x) => x !== h))}
                  >
                    <Trash2 />
                  </button>
                </div>
              ))}
            </>
          )}
        </Modal>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);

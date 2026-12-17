import { useEffect, useMemo, useState } from "react";
import { EXAMPLES } from "./examples";
import {
  ApiError,
  decide,
  formatProb,
  MODEL,
  parseState,
  type Answer,
  type Question,
  type QuestionType,
  type ScoreQuestion,
  type SystemOneRequest,
  type SystemOneResponse,
} from "./systemone";
import { apply, persist, readPreference, type Preference } from "./theme";
import "./styles.css";

const options = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
] as const satisfies ReadonlyArray<{ value: Preference; label: string }>;

const QUESTION_TYPES: QuestionType[] = ["choice", "noul", "score"];

type Row = { id: string; type: QuestionType; instructions: string; criteria: string };

function newRow(type: QuestionType = "choice"): Row {
  if (type === "choice") {
    return { id: "route", type, instructions: "Which team should handle this message?", criteria: "billing: Invoice or payment issue\nshipping: Delivery issue" };
  }
  if (type === "score") {
    return { id: "urgency", type, instructions: "How urgent is this?", criteria: "Can wait\nThis week\nToday" };
  }
  return { id: "outage", type, instructions: "Is a service down?", criteria: "" };
}

function rowToQuestion(row: Row): { id: string; question: Question; error?: string } {
  const id = row.id.trim();
  if (!id) return { id, question: { type: "choice", criteria: {} }, error: "Question id is required." };
  const instructions = row.instructions.trim() || id;
  if (row.type === "noul") {
    return { id, question: { type: "noul", instructions } };
  }
  if (row.type === "score") {
    const criteria = row.criteria
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    if (criteria.length < 2) {
      return { id, question: { type: "score", criteria }, error: `${id}: a score question needs at least two levels, one per line.` };
    }
    return { id, question: { type: "score", instructions, criteria } };
  }
  const criteria: Record<string, string> = {};
  for (const line of row.criteria.split("\n")) {
    const text = line.trim();
    if (!text) continue;
    const colon = text.indexOf(":");
    const key = (colon === -1 ? text : text.slice(0, colon)).trim();
    const value = colon === -1 ? text : text.slice(colon + 1).trim();
    if (key) criteria[key] = value || key;
  }
  if (Object.keys(criteria).length < 2) {
    return { id, question: { type: "choice", criteria }, error: `${id}: a choice question needs at least two options as key: description lines.` };
  }
  return { id, question: { type: "choice", instructions, criteria } };
}

function buildRequest(stateText: string, rows: Row[]): { request?: SystemOneRequest; error?: string } {
  const questions: Record<string, Question> = {};
  for (const row of rows) {
    const { id, question, error } = rowToQuestion(row);
    if (error) return { error };
    if (questions[id]) return { error: `Duplicate question id: ${id}` };
    questions[id] = question;
  }
  if (!Object.keys(questions).length) return { error: "Add at least one question." };
  return { request: { model: MODEL, state: parseState(stateText), questions } };
}

function rowsFromRequest(request: SystemOneRequest): Row[] {
  return Object.entries(request.questions).map(([id, q]) => ({
    id,
    type: q.type,
    instructions: q.instructions ?? "",
    criteria:
      q.type === "choice"
        ? Object.entries(q.criteria).map(([k, v]) => `${k}: ${v}`).join("\n")
        : q.type === "score"
          ? q.criteria.join("\n")
          : "",
  }));
}

function AnswerView({ id, question, answer }: { id: string; question: Question | undefined; answer: Answer }) {
  if (answer.type === "noul") {
    return (
      <div className="answer">
        <div className="answer__head">
          <span className="answer__id">{id}</span>
          <span className="tag">noul</span>
        </div>
        <div className="answer__big">p(true) = {formatProb(answer.noul)}</div>
        <div className="bar-lines"><span style={{ width: `${answer.noul * 100}%` }} /></div>
      </div>
    );
  }
  if (answer.type === "choice") {
    const entries = Object.entries(answer.probabilities).sort((a, b) => b[1] - a[1]);
    return (
      <div className="answer">
        <div className="answer__head">
          <span className="answer__id">{id}</span>
          <span className="tag">choice</span>
        </div>
        <div className="answer__big">{answer.choice} · {formatProb(answer.confidence)}</div>
        <ul className="probs">
          {entries.map(([key, value]) => (
            <li key={key}>
              <span className="probs__label">{key}</span>
              <span className="bar-lines"><span style={{ width: `${value * 100}%` }} /></span>
              <span className="probs__value">{formatProb(value)}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  }
  const levels = question && question.type === "score" ? question.criteria : ([] as ScoreQuestion["criteria"]);
  const entries = Object.entries(answer.probabilities);
  return (
    <div className="answer">
      <div className="answer__head">
        <span className="answer__id">{id}</span>
        <span className="tag">score</span>
      </div>
      <div className="answer__big">score {answer.score.toFixed(2)} · confidence {formatProb(answer.confidence)}</div>
      <ul className="probs">
        {entries.map(([level, value]) => (
          <li key={level}>
            <span className="probs__label">{levels[Number(level)] ?? answer.legend[level] ?? level}</span>
            <span className="bar-lines"><span style={{ width: `${value * 100}%` }} /></span>
            <span className="probs__value">{formatProb(value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function App() {
  const [preference, setPreference] = useState<Preference>(() => readPreference());
  const [exampleId, setExampleId] = useState<string>(EXAMPLES[0].id);
  const [stateText, setStateText] = useState<string>(() =>
    typeof EXAMPLES[0].request.state === "string" ? EXAMPLES[0].request.state : JSON.stringify(EXAMPLES[0].request.state, null, 2),
  );
  const [rows, setRows] = useState<Row[]>(() => rowsFromRequest(EXAMPLES[0].request));
  const [result, setResult] = useState<SystemOneResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    apply(preference);
    if (preference !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: light)");
    const onChange = () => apply("system");
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [preference]);

  const requestQuestions = useMemo(() => {
    const questions: Record<string, Question> = {};
    for (const row of rows) {
      const { id, question } = rowToQuestion(row);
      if (id) questions[id] = question;
    }
    return questions;
  }, [rows]);

  function loadExample(id: string) {
    const example = EXAMPLES.find((item) => item.id === id);
    if (!example) return;
    setExampleId(id);
    setStateText(typeof example.request.state === "string" ? example.request.state : JSON.stringify(example.request.state, null, 2));
    setRows(rowsFromRequest(example.request));
    setResult(null);
    setError(null);
  }

  function updateRow(index: number, patch: Partial<Row>) {
    setRows((current) => current.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  function changeRowType(index: number, type: QuestionType) {
    setRows((current) =>
      current.map((item, i) => (i === index ? { ...item, type, criteria: item.criteria || newRow(type).criteria } : item)),
    );
  }

  async function run() {
    setError(null);
    setResult(null);
    const built = buildRequest(stateText, rows);
    if (!built.request) {
      setError(built.error ?? "Invalid request.");
      return;
    }
    setBusy(true);
    try {
      setResult(await decide(built.request));
    } catch (err) {
      if (err instanceof ApiError) setError(err.message);
      else setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  function copyRequest() {
    const built = buildRequest(stateText, rows);
    if (!built.request) {
      setError(built.error ?? "Invalid request.");
      return;
    }
    navigator.clipboard?.writeText(JSON.stringify(built.request, null, 2)).catch(() => undefined);
  }

  return (
    <div className="page">
      <header className="bar-lines">
        <div className="brand">
          <a className="word" href="https://filenkov.store">filenkov</a>
          <span className="service">Clef-2</span>
        </div>
        <div className="theme" role="radiogroup" aria-label="Theme">
          {options.map((option) => (
            <label key={option.value} className={preference === option.value ? "segment on" : "segment"}>
              <input
                type="radio"
                name="theme"
                value={option.value}
                checked={preference === option.value}
                onChange={() => {
                  setPreference(option.value);
                  persist(option.value);
                }}
              />
              {option.label}
            </label>
          ))}
        </div>
      </header>

      <main className="stage">
        <section className="intro">
          <h1>Clef-2 decision model</h1>
          <p>
            <code>{MODEL}</code> reads a state (text or JSON) and a schema of typed questions and returns
            probabilities for every allowed option in one pass. No text is generated. The model runs on{" "}
            <code>clef2:8092</code> in <code>models_network</code>; this page posts to <code>/api/systemone</code>.
          </p>
        </section>

        <section className="panel">
          <div className="panel__head">
            <h2>Example</h2>
            <div className="chips">
              {EXAMPLES.map((example) => (
                <button
                  key={example.id}
                  type="button"
                  className={example.id === exampleId ? "chip on" : "chip"}
                  onClick={() => loadExample(example.id)}
                >
                  {example.title}
                </button>
              ))}
            </div>
          </div>

          <label className="field">
            <span className="field__label">State (JSON or text)</span>
            <textarea
              className="input mono"
              rows={8}
              spellCheck={false}
              value={stateText}
              onChange={(event) => setStateText(event.target.value)}
            />
          </label>
        </section>

        <section className="panel">
          <div className="panel__head">
            <h2>Questions</h2>
            <button type="button" className="chip" onClick={() => setRows((current) => [...current, newRow()])}>
              + question
            </button>
          </div>
          {rows.map((row, index) => (
            <div className="row" key={index}>
              <div className="row__top">
                <input
                  className="input"
                  aria-label="Question id"
                  value={row.id}
                  onChange={(event) => updateRow(index, { id: event.target.value })}
                  placeholder="question id"
                />
                <select
                  className="input"
                  aria-label="Question type"
                  value={row.type}
                  onChange={(event) => changeRowType(index, event.target.value as QuestionType)}
                >
                  {QUESTION_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
                <button type="button" className="chip chip--danger" onClick={() => setRows((current) => current.filter((_, i) => i !== index))}>
                  remove
                </button>
              </div>
              <label className="field">
                <span className="field__label">Instructions</span>
                <input
                  className="input"
                  value={row.instructions}
                  onChange={(event) => updateRow(index, { instructions: event.target.value })}
                  placeholder={row.id || "instruction"}
                />
              </label>
              {row.type !== "noul" && (
                <label className="field">
                  <span className="field__label">
                    {row.type === "choice" ? "Options (key: description, one per line)" : "Levels (one per line, low to high)"}
                  </span>
                  <textarea
                    className="input mono"
                    rows={row.type === "choice" ? 4 : 3}
                    spellCheck={false}
                    value={row.criteria}
                    onChange={(event) => updateRow(index, { criteria: event.target.value })}
                  />
                </label>
              )}
            </div>
          ))}
        </section>

        <section className="actions">
          <button type="button" className="primary" onClick={run} disabled={busy}>
            {busy ? "Running…" : "Decide"}
          </button>
          <button type="button" className="chip" onClick={copyRequest}>copy request JSON</button>
          <span className="hint">One forward pass over {Object.keys(requestQuestions).length} question(s).</span>
        </section>

        {error && (
          <section className="error" role="alert">
            <strong>Request failed:</strong> {error}
          </section>
        )}

        {result && (
          <section className="panel">
            <div className="panel__head">
              <h2>Answers</h2>
              <span className="hint">
                {result.usage?.input_tokens != null ? `${result.usage.input_tokens} input tokens` : ""}
                {result.timing_ms != null ? ` · ${result.timing_ms} ms` : ""}
              </span>
            </div>
            {Object.entries(result.answers).map(([id, answer]) => (
              <AnswerView key={id} id={id} question={requestQuestions[id]} answer={answer} />
            ))}
          </section>
        )}

        <details className="panel raw">
          <summary>Request preview</summary>
          <pre className="mono">
            {JSON.stringify({ model: MODEL, state: parseState(stateText), questions: requestQuestions }, null, 2)}
          </pre>
        </details>
      </main>
    </div>
  );
}

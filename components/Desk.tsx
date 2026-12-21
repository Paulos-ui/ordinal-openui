"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Renderer, type OpenUIError } from "@openuidev/react-lang";
import { DeskContext, library } from "@/lib/screens";
import type { Evidence } from "@/lib/evidence";
import { repairEdition } from "@/lib/repair";

type Stage = "idle" | "graph" | "setting" | "done" | "error";
type Example = { question: string; type: string };
type Done = { screenMs: number; tokensIn: number; tokensOut: number };

const TYPE_LABEL: Record<string, string> = {
  temporal_query: "Before or after",
  comparison_query: "Two outlets",
  inference_query: "Who or which",
  null_query: "A trap: no answer",
};
const fmtDay = (iso: string) => new Date(iso + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

export default function Desk() {
  const [question, setQuestion] = useState("");
  const [asked, setAsked] = useState("");
  const [stage, setStage] = useState<Stage>("idle");
  const [evidence, setEvidence] = useState<Evidence | null>(null);
  const [lang, setLang] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState<Done | null>(null);
  const [parseErrors, setParseErrors] = useState<OpenUIError[]>([]);
  const [examples, setExamples] = useState<Example[]>([]);
  const [showSource, setShowSource] = useState(false);
  const [burning, setBurning] = useState("");
  const abort = useRef<AbortController | null>(null);
  const page = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    fetch("/api/examples").then((r) => (r.ok ? r.json() : [])).then((xs: Example[]) => {
      const order = Object.keys(TYPE_LABEL);
      setExamples([...xs].sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type)).slice(0, 8));
    }).catch(() => setExamples([]));
  }, []);

  const ask = useCallback(async (raw: string) => {
    const q = raw.trim();
    if (q.length < 8) { setError("Type a full question first."); setStage("error"); return; }
    abort.current?.abort();
    const ctl = new AbortController();
    abort.current = ctl;
    setBurning(q);
    setQuestion("");
    setAsked(q);
    setEvidence(null);
    setLang("");
    setDone(null);
    setError("");
    setParseErrors([]);
    setStage("graph");
    requestAnimationFrame(() => page.current?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }));
    try {
      const r = await fetch("/api/answer", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ question: q }), signal: ctl.signal });
      if (!r.ok || !r.body) {
        const detail = ((await r.json().catch(() => ({}))) as { error?: string }).error;
        throw new Error(detail ?? `The server answered ${r.status}.`);
      }
      const reader = r.body.getReader(), dec = new TextDecoder();
      let buf = "";
      for (;;) {
        const { value, done: end } = await reader.read();
        if (end) break;
        buf += dec.decode(value, { stream: true });
        let nl;
        while ((nl = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, nl).trim();
          buf = buf.slice(nl + 1);
          if (!line) continue;
          const m = JSON.parse(line);
          if (m.type === "evidence") { setEvidence(m.evidence); setStage("setting"); }
          else if (m.type === "delta") setLang((s) => s + m.text);
          else if (m.type === "done") { setDone(m); setStage("done"); }
          else if (m.type === "error") throw new Error(m.message);
        }
      }
      setStage((s) => (s === "setting" ? "done" : s));
    } catch (e) {
      if (ctl.signal.aborted) return;
      setError(e instanceof TypeError ? "Can't reach the server. Check your connection and try again." : (e as Error).message);
      setStage("error");
    } finally {
      setTimeout(() => setBurning(""), 900);
    }
  }, []);

  const submit = (e?: React.FormEvent) => { e?.preventDefault(); if (stage !== "graph" && stage !== "setting") void ask(question); };
  const busy = stage === "graph" || stage === "setting";

  return (
    <DeskContext.Provider value={{ evidence, ask: (q) => void ask(q) }}>
      <div className="desk" ref={page}>
        {stage === "idle" ? (
          <FrontPage examples={examples} onPick={(q) => void ask(q)} />
        ) : (
          <div className="sheet">
            <div className="sheet-main">
              <p className="slug">
                <span>Asked</span> {asked}
              </p>
              <Progress stage={stage} evidence={evidence} />
              {error && <p className="err" role="alert">{error}</p>}
              <div className={`screen ${stage === "setting" ? "is-setting" : ""}`} aria-busy={busy} aria-live="polite">
                {lang && (
                  <Renderer response={repairEdition(lang)} library={library} isStreaming={stage === "setting"} onError={setParseErrors} />
                )}
                {stage === "graph" && <GraphWalk />}
              </div>
            </div>
            <aside className="proof" aria-label="Evidence and how this screen was made">
              <ProofSheet evidence={evidence} done={done} lang={lang} errors={parseErrors} show={showSource} onToggle={() => setShowSource((v) => !v)} streaming={stage === "setting"} />
            </aside>
          </div>
        )}
      </div>

      <form className={`wire ${busy ? "busy" : ""}`} onSubmit={submit} autoComplete="off">
        {burning && <div className="ember" aria-hidden="true">{burning}</div>}
        <label htmlFor="q" className="sr-only">Ask across 303 news articles</label>
        <textarea
          id="q"
          ref={input}
          rows={1}
          maxLength={600}
          value={question}
          placeholder="Ask across 303 news articles: who reported it, and in what order?"
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); } }}
        />
        <button type="submit" disabled={busy || question.trim().length < 8}>{busy ? "Setting…" : "Set the page"}</button>
      </form>
    </DeskContext.Provider>
  );
}

function FrontPage({ examples, onPick }: { examples: Example[]; onPick: (q: string) => void }) {
  return (
    <section className="front">
      <div className="front-lede">
        <p className="kicker">Not a chat. A page.</p>
        <h1>Ask the news a question. Get back the page that answers it.</h1>
        <p className="standfirst">
          Ordinal walks a graph of 303 articles by outlet, date and name, then sets its answer as a screen made for that
          question: a dated rail when order matters, a side-by-side when two outlets disagree, a gap report when the
          question names something that was never published.
        </p>
      </div>
      <div className="index">
        <p className="block-title">Today&apos;s questions</p>
        {examples.length === 0 && <p className="muted">Loading questions from the engine…</p>}
        <ol>
          {examples.map((x, i) => (
            <li key={i}>
              <button type="button" onClick={() => onPick(x.question)}>
                <span className="index-type">{TYPE_LABEL[x.type] ?? "Question"}</span>
                <span className="index-q">{x.question}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Progress({ stage, evidence }: { stage: Stage; evidence: Evidence | null }) {
  const steps: [Stage[], string][] = [
    [["graph"], "Walking the graph"],
    [["setting"], "Setting the page"],
    [["done"], "Printed"],
  ];
  const at = stage === "graph" ? 0 : stage === "setting" ? 1 : stage === "done" ? 2 : -1;
  const found = evidence ? [...evidence.anchors.outlets, ...evidence.anchors.dates, ...evidence.anchors.names.slice(0, 3)] : [];
  return (
    <div className="progress">
      <ol>
        {steps.map(([, label], i) => (
          <li key={label} className={i < at ? "past" : i === at ? "now" : ""}>{label}</li>
        ))}
      </ol>
      {evidence && (
        <p className="anchors">
          {found.length ? <>Followed from your question: {found.map((f) => <mark key={f}>{f}</mark>)}</> : "Your question names no outlet, date or name in the graph, so the engine fell back to text search."}
        </p>
      )}
    </div>
  );
}

function GraphWalk() {
  return (
    <div className="walk" aria-label="Finding articles">
      {Array.from({ length: 5 }, (_, i) => <span key={i} style={{ ["--i" as string]: i }} />)}
    </div>
  );
}

function ProofSheet({ evidence, done, lang, errors, show, onToggle, streaming }: {
  evidence: Evidence | null; done: Done | null; lang: string; errors: OpenUIError[]; show: boolean; onToggle: () => void; streaming: boolean;
}) {
  return (
    <div className="proofsheet">
      <p className="block-title">Proof sheet</p>
      {!evidence ? <p className="muted">The articles the graph finds will be listed here.</p> : (
        <>
          <ol className="refs">
            {evidence.sources.map((s) => (
              <li key={s.ref}>
                <span className="ref">{s.ref}</span>
                <a href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a>
                <small>{s.outlet} · {fmtDay(s.date)}{evidence.rivalRefs.includes(s.ref) ? " · also read by vector RAG" : ""}</small>
              </li>
            ))}
          </ol>
          <dl className="second">
            <div><dt>Graph engine&apos;s short answer</dt><dd>{evidence.engineAnswer || "None"}</dd></div>
            <div><dt>Vector RAG, same model, no graph</dt><dd>{evidence.rivalAnswer ?? "Not run"}</dd></div>
          </dl>
          <p className="muted small">
            Graph walk and short answer {(evidence.engineMs / 1000).toFixed(1)} s
            {done ? <>, page set in {(done.screenMs / 1000).toFixed(1)} s ({done.tokensOut} tokens of OpenUI Lang)</> : streaming ? ", page setting now" : ""}.
          </p>
        </>
      )}
      {lang && (
        <div className="lang">
          <button type="button" onClick={onToggle} aria-expanded={show}>{show ? "Hide" : "Show"} the OpenUI Lang the model wrote</button>
          {show && <pre>{lang}</pre>}
          {!streaming && errors.length > 0 && (
            <p className="muted small">{errors.length} part{errors.length > 1 ? "s" : ""} of the program could not be drawn and were skipped.</p>
          )}
        </div>
      )}
    </div>
  );
}

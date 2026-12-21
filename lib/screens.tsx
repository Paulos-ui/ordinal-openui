"use client";

// The screens Ordinal can answer with. The model picks and arranges them in OpenUI Lang;
// every article it cites is a ref (A1, A2, …) resolved here from the engine's evidence,
// so titles, outlets, dates and links on screen always come from the graph, never from the model.

import { createContext, useContext, type ReactNode } from "react";
import { createLibrary, defineComponent, useIsStreaming } from "@openuidev/react-lang";
import { editionSpec, spec } from "./schema";
import type { Evidence, Source } from "./evidence";

type Desk = { evidence: Evidence | null; ask: (q: string) => void };
export const DeskContext = createContext<Desk>({ evidence: null, ask: () => {} });

const useSource = (ref?: string): Source | undefined => {
  const { evidence } = useContext(DeskContext);
  return ref ? evidence?.sources.find((s) => s.ref === ref.trim().toUpperCase()) : undefined;
};

const fmtDay = (iso: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) =>
  new Date(iso + "T00:00:00Z").toLocaleDateString("en-GB", { ...opts, timeZone: "UTC" });

const norm = (s: string) => s.toLowerCase().replace(/[“”"’‘']/g, "").replace(/\s+/g, " ").trim();

function Byline({ s }: { s: Source }) {
  return (
    <span className="byline">
      <b>{s.outlet}</b>
      <time dateTime={s.date}>{fmtDay(s.date)}</time>
    </span>
  );
}

function Missing({ refName }: { refName?: string }) {
  const streaming = useIsStreaming();
  return <span className="missing">{streaming ? "Setting…" : `No article ${refName ?? ""} in the evidence`}</span>;
}

function Cite({ refName }: { refName: string }) {
  const s = useSource(refName);
  if (!s) return null;
  return (
    <a className="cite" href={s.url} target="_blank" rel="noopener noreferrer" title={`${s.title}, ${s.outlet}, ${fmtDay(s.date)}`}>
      {s.ref}
    </a>
  );
}

// ---------- Verdict ----------
const Verdict = defineComponent({
  ...spec.Verdict,
  component: ({ props }) => (
    <section className={`verdict k-${props.kind}`}>
      <p className="verdict-label">{props.kind === "unknown" ? "Not established" : "The answer"}</p>
      <h2 className="verdict-answer">{props.answer}</h2>
      {props.reading && <p className="verdict-reading">{props.reading}</p>}
      {!!props.refs?.length && (
        <p className="verdict-refs">Carried by {props.refs.map((r) => <Cite key={r} refName={r} />)}</p>
      )}
    </section>
  ),
});

// ---------- PressRun: the articles in publication order ----------
const PressRun = defineComponent({
  ...spec.PressRun,
  component: ({ props }) => <PressRunView title={props.title} entries={props.entries ?? []} />,
});

function PressRunView({ title, entries }: { title: string; entries: { ref: string; note: string }[] }) {
  const { evidence } = useContext(DeskContext);
  const rows = entries.map((e) => ({ e, s: evidence?.sources.find((x) => x.ref === e.ref?.trim().toUpperCase()) }));
  const days = [...new Set(rows.flatMap((r) => (r.s ? [r.s.date] : [])))].sort();
  return (
    <section className="pressrun">
      <h3 className="block-title">{title}</h3>
      <ol>
        {rows.map(({ e, s }, i) => {
          const place = s ? days.indexOf(s.date) + 1 : null;
          return (
            <li key={`${e.ref}-${i}`} style={{ ["--i" as string]: i }}>
              <div className="rail-place" aria-label={place ? `Published ${ordinal(place)}` : undefined}>
                {place ? <>{place}<sup>{suffix(place)}</sup></> : "·"}
              </div>
              <div className="rail-body">
                {s ? (
                  <>
                    <Byline s={s} />
                    <a className="rail-title" href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a>
                    {e.note && <p className="rail-note">{e.note}</p>}
                    <p className="rail-via">{viaText(s)}</p>
                  </>
                ) : (
                  <Missing refName={e.ref} />
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

const suffix = (n: number) => (n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th");
const ordinal = (n: number) => `${n}${suffix(n)}`;
const viaText = (s: Source) =>
  s.via === "outlet" ? "Reached through its outlet in the graph"
    : s.via === "names" ? `Reached through ${s.entities.slice(0, 3).join(", ")}`
      : "Found by text search";

// ---------- Duel: two outlets, side by side ----------
const Duel = defineComponent({
  ...spec.Duel,
  component: ({ props }) => (
    <section className={`duel r-${props.relation}`}>
      <DuelSide side={props.left} />
      <div className="duel-mid" aria-label={`They ${props.relation}`}>
        <span>{{ agree: "Agree", differ: "Differ", partly: "Partly agree", unrelated: "Different stories" }[props.relation] ?? "…"}</span>
      </div>
      <DuelSide side={props.right} />
      {props.summary && <p className="duel-summary">{props.summary}</p>}
    </section>
  ),
});

function DuelSide({ side }: { side?: { ref: string; claim: string } }) {
  const s = useSource(side?.ref);
  return (
    <div className="duel-side">
      {s ? <Byline s={s} /> : <Missing refName={side?.ref} />}
      {s && <a className="duel-title" href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a>}
      {side?.claim && <p className="duel-claim">{side.claim}</p>}
    </div>
  );
}

// ---------- Shift: did the reporting change over time ----------
const Shift = defineComponent({
  ...spec.Shift,
  component: ({ props }) => <ShiftView {...props} />,
});

function ShiftView({ earlier, later, changed, summary }: { earlier?: { ref: string; claim: string }; later?: { ref: string; claim: string }; changed?: boolean; summary?: string }) {
  const a = useSource(earlier?.ref), b = useSource(later?.ref);
  const gap = a && b ? Math.round((Date.parse(b.date) - Date.parse(a.date)) / 864e5) : null;
  return (
    <section className={`shift ${changed ? "changed" : "held"}`}>
      <div className="shift-end">
        {a ? <Byline s={a} /> : <Missing refName={earlier?.ref} />}
        <p>{earlier?.claim}</p>
      </div>
      <div className="shift-span">
        <span className="shift-days">{gap != null ? `${gap} days later` : ""}</span>
        <span className="shift-verdict">{changed == null ? "" : changed ? "The story changed" : "The story held"}</span>
      </div>
      <div className="shift-end">
        {b ? <Byline s={b} /> : <Missing refName={later?.ref} />}
        <p>{later?.claim}</p>
      </div>
      {summary && <p className="shift-summary">{summary}</p>}
    </section>
  );
}

// ---------- Gap: the question names something the articles don't hold ----------
const Gap = defineComponent({
  ...spec.Gap,
  component: ({ props }) => (
    <section className="gap">
      <div><p className="gap-label">The question assumes</p><p>{props.asked}</p></div>
      <div><p className="gap-label">The articles hold</p><p>{props.found}</p></div>
      {!!props.missing?.length && (
        <div className="gap-missing"><p className="gap-label">Not found by the graph</p>
          <ul>{props.missing.map((m, i) => <li key={i}>{m}</li>)}</ul></div>
      )}
    </section>
  ),
});

// ---------- Clipping: a quote, checked against its article ----------
const Clipping = defineComponent({
  ...spec.Clipping,
  component: ({ props }) => <ClippingView refName={props.ref} quote={props.quote} />,
});

function ClippingView({ refName, quote }: { refName?: string; quote?: string }) {
  const s = useSource(refName);
  const streaming = useIsStreaming();
  const q = (quote ?? "").replace(/^[“"]|[”"]$/g, "").replace(/…$/, "");
  const verified = !!s && q.length > 8 && norm(s.excerpt).includes(norm(q));
  return (
    <figure className={`clipping ${verified ? "ok" : streaming ? "" : "bad"}`}>
      <blockquote>{q}</blockquote>
      <figcaption>
        {s ? <Byline s={s} /> : <Missing refName={refName} />}
        {!streaming && (
          <span className="check">{verified ? "Matches the article word for word" : "Could not be matched to the article: treat as paraphrase"}</span>
        )}
      </figcaption>
    </figure>
  );
}

// ---------- Ledger: who or what, and which outlets said so ----------
const Ledger = defineComponent({
  ...spec.Ledger,
  component: ({ props }) => <LedgerView title={props.title} rows={props.rows ?? []} />,
});

function LedgerView({ title, rows }: { title: string; rows: { name: string; detail: string; refs: string[] }[] }) {
  const { evidence } = useContext(DeskContext);
  return (
    <section className="ledger">
      <h3 className="block-title">{title}</h3>
      <table>
        <thead><tr><th scope="col">Name</th><th scope="col">What the articles say</th><th scope="col">Outlets</th></tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              <th scope="row">{r.name}</th>
              <td>{r.detail}</td>
              <td className="ledger-outlets">
                {(r.refs ?? []).map((ref) => {
                  const s = evidence?.sources.find((x) => x.ref === ref.trim().toUpperCase());
                  return s ? <a key={ref} href={s.url} target="_blank" rel="noopener noreferrer">{s.outlet} <small>{fmtDay(s.date, { day: "numeric", month: "short" })}</small></a> : null;
                })}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

// ---------- Leads: follow-up questions ----------
const Leads = defineComponent({
  ...spec.Leads,
  component: ({ props }) => <LeadsView questions={props.questions ?? []} />,
});

function LeadsView({ questions }: { questions: string[] }) {
  const { ask } = useContext(DeskContext);
  const streaming = useIsStreaming();
  return (
    <nav className="leads" aria-label="Follow-up questions">
      <p className="block-title">Follow the story</p>
      {questions.map((q, i) => (
        <button key={i} type="button" disabled={streaming} onClick={() => ask(q)}>{q}<span aria-hidden="true">→</span></button>
      ))}
    </nav>
  );
}

// ---------- Edition: the root ----------
const Edition = defineComponent({
  ...editionSpec,
  component: ({ props, renderNode }) => (
    <article className="edition">
      <header className="edition-head">
        <h1>{props.headline}</h1>
        {props.standfirst && <p className="standfirst">{props.standfirst}</p>}
      </header>
      <div className="edition-body">{(props.blocks ?? []).map((b, i) => <div className="slot" key={i}>{renderNode(b) as ReactNode}</div>)}</div>
    </article>
  ),
});

export const library = createLibrary({
  components: [Edition, Verdict, PressRun, Duel, Shift, Gap, Clipping, Ledger, Leads],
  root: "Edition",
});


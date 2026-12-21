// Types for what the Ordinal engine returns, and the compact form the model and the screen share.

export type Passage = {
  article_id: string;
  title: string;
  source: string;
  date: string;
  url: string;
  text: string;
};

export type EngineResult = {
  answer: string;
  passages: Passage[];
  paths: Record<string, string[]>;
  anchors: { publishers?: string[]; dates?: string[]; entities?: string[] };
  notes: string[];
  cost_usd: number;
  total_ms: number;
  retrieval_ms: number;
};

export type EngineResponse = {
  question: string;
  ordinal: EngineResult;
  vector_rag: EngineResult | null;
  cached: boolean;
};

/** One article the screen may cite, by its reference: A1, A2, … in publication order. */
export type Source = {
  ref: string;
  id: string;
  outlet: string;
  date: string;
  title: string;
  url: string;
  excerpt: string;
  /** How the graph reached it: "outlet", "names", or "text" (text search only). */
  via: "outlet" | "names" | "text";
  entities: string[];
};

export type Evidence = {
  question: string;
  engineAnswer: string;
  rivalAnswer: string | null;
  rivalRefs: string[];
  notes: string[];
  anchors: { outlets: string[]; dates: string[]; names: string[] };
  sources: Source[];
  engineMs: number;
  engineCost: number;
};

const entityName = (e: string) => e.split(":").pop()!.replace(/-/g, " ");

/** Merge passages per article, order articles by publication date and give each a short ref. */
export function toEvidence(res: EngineResponse): Evidence {
  const o = res.ordinal;
  const byArticle = new Map<string, Passage[]>();
  for (const p of o.passages) byArticle.set(p.article_id, [...(byArticle.get(p.article_id) ?? []), p]);
  const articles = [...byArticle.values()].sort((a, b) => a[0].date.localeCompare(b[0].date) || a[0].source.localeCompare(b[0].source));
  const sources: Source[] = articles.map((ps, i) => {
    const p = ps[0];
    const steps = o.paths[p.article_id] ?? [];
    const names = [...new Set(steps.filter((s) => s.includes("MENTIONS")).map((s) => entityName(s.split(" <-")[0])))];
    return {
      ref: `A${i + 1}`,
      id: p.article_id,
      outlet: p.source,
      date: p.date,
      title: p.title,
      url: p.url,
      excerpt: ps.map((x) => x.text).join(" … "),
      via: steps.some((s) => s.includes("PUBLISHED_BY")) ? "outlet" : names.length ? "names" : "text",
      entities: names,
    };
  });
  const refOf = new Map(sources.map((s) => [s.id, s.ref]));
  const outlets = o.anchors.publishers ?? [];
  return {
    question: res.question,
    engineAnswer: o.answer,
    rivalAnswer: res.vector_rag?.answer ?? null,
    rivalRefs: [...new Set((res.vector_rag?.passages ?? []).map((p) => refOf.get(p.article_id) ?? "other"))],
    notes: o.notes,
    anchors: {
      outlets,
      dates: o.anchors.dates ?? [],
      names: [...new Set((o.anchors.entities ?? []).filter(Boolean).map(entityName))]
        .filter((n) => !outlets.some((p) => p.toLowerCase().includes(n))),
    },
    sources,
    engineMs: o.total_ms,
    engineCost: o.cost_usd,
  };
}

/** The evidence as the model reads it: refs, outlets, dates and trimmed text, nothing it could misquote silently. */
export function evidenceForModel(ev: Evidence): string {
  const lines = [
    `QUESTION: ${ev.question}`,
    `GRAPH ENGINE ANSWER (short): ${ev.engineAnswer || "none"}`,
    `VECTOR RAG ANSWER (short, same model, no graph): ${ev.rivalAnswer ?? "not run"}`,
    `NAMED IN THE QUESTION AND FOUND IN THE GRAPH: outlets=${ev.anchors.outlets.join(", ") || "none"}; dates=${ev.anchors.dates.join(", ") || "none"}; names=${ev.anchors.names.join(", ") || "none"}`,
    ev.notes.length ? `ENGINE NOTES: ${ev.notes.join(" ")}` : "",
    `ARTICLES, IN PUBLICATION ORDER:`,
    ...ev.sources.map((s) => `[${s.ref}] ${s.outlet}, ${s.date}, "${s.title}"\n${s.excerpt.slice(0, 1400)}`),
  ];
  return lines.filter(Boolean).join("\n\n");
}

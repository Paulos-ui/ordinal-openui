import type { Metadata } from "next";

export const metadata: Metadata = { title: "How Ordinal works" };

export default function About() {
  return (
    <article className="about">
      <p className="kicker">How it works</p>
      <h1>A chat would give you a paragraph. A researcher needs the page.</h1>
      <p className="standfirst">
        Questions about the news are about order and agreement: who reported it first, whether two outlets said the same
        thing, whether the story changed between October and November. A paragraph hides all of that. Ordinal answers
        each question with the screen that question needs.
      </p>

      <h2>From question to page</h2>
      <ol>
        <li><strong>Walk the graph.</strong> The Ordinal engine matches the outlets, dates, people and companies in your question against a temporal knowledge graph of 303 news articles in HydraDB, and returns the passages it reached, with the route it took to each one.</li>
        <li><strong>Number the evidence.</strong> The articles are put in publication order and given refs: A1, A2, and so on. The model reads refs, outlets, dates and text. It is never given the links.</li>
        <li><strong>Set the page.</strong> The model answers in OpenUI Lang, choosing from nine components made for news research. The renderer draws it as it streams.</li>
        <li><strong>Check the page.</strong> Every title, outlet, date and link on screen is looked up from the ref, not taken from the model. Every quote is checked word for word against its article and marked if it does not match.</li>
      </ol>

      <h2>The screens</h2>
      <table>
        <thead><tr><th>Component</th><th>Used for</th></tr></thead>
        <tbody>
          <tr><td>Verdict</td><td>The answer as a headline, with the articles that carry it</td></tr>
          <tr><td>PressRun</td><td>Articles on a dated rail, numbered by the day they were published</td></tr>
          <tr><td>Duel</td><td>Two outlets side by side, marked as agreeing, differing or partly agreeing</td></tr>
          <tr><td>Shift</td><td>An earlier and a later report, with the days between them and whether the story changed</td></tr>
          <tr><td>Gap</td><td>What the question assumes against what the articles hold, for questions with no answer</td></tr>
          <tr><td>Clipping</td><td>A quote, checked against its article</td></tr>
          <tr><td>Ledger</td><td>Names, what the articles say about them, and which outlets said it</td></tr>
          <tr><td>Leads</td><td>Follow-up questions that set a new page when clicked</td></tr>
          <tr><td>Edition</td><td>The page itself: a headline, a standfirst and the blocks above</td></tr>
        </tbody>
      </table>

      <h2>Why the graph matters</h2>
      <p>
        On 1,650 held-out MultiHop-RAG questions over the same 303 articles, with the same model and passage budget,
        Ordinal&apos;s short answers were exactly right 78.7% of the time, against 69.6% for strong hybrid vector RAG. The
        gap is largest where a page helps most: +15.9 points on before/after questions and +15.0 on comparisons. The full
        method and per-question results are in the <code>engine/</code> folder of the repository.
      </p>

      <h2>Architecture</h2>
      <pre>{`browser ── POST /api/answer ──▶ Next.js route (Node)
                                  │ 1. POST /api/ask ──▶ Ordinal engine (FastAPI, HydraDB graph, Railway)
                                  │ 2. refs + evidence ──▶ Claude Haiku, system prompt from library.prompt()
   ◀── NDJSON: evidence, then OpenUI Lang deltas ──┘
browser: <Renderer library={library}> draws Edition, Verdict, PressRun … as the text streams`}</pre>

      <h2>Limits</h2>
      <ul>
        <li>It covers 303 news articles from September to December 2023. You can&apos;t add your own yet.</li>
        <li>If graph extraction missed a name, Ordinal can&apos;t follow it, and falls back to text search. The page says so.</li>
        <li>The page writer can still misread an article. Quotes are checked automatically; summaries are not, so the sources are always one click away.</li>
        <li>The engine runs on one small server. Questions are rate-limited.</li>
      </ul>

      <h2>Sources and credits</h2>
      <p>
        Articles and questions come from <a href="https://arxiv.org/abs/2401.15391">MultiHop-RAG</a> (Tang and Yang, 2024,
        ODC-BY). Graph built with <a href="https://github.com/hydra-db/selfgraph">SelfGraph</a> on{" "}
        <a href="https://github.com/hydra-db/hydradb">HydraDB</a>. Interface rendered with{" "}
        <a href="https://www.openui.com">OpenUI</a>. Built by <a href="https://github.com/Paulos-ui">Paulos-ui</a>{" "}
        (<a href="https://x.com/__official__1">@__official__1</a>) for the OpenUI Burn the Chat buildathon.
      </p>
    </article>
  );
}

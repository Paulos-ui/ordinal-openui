# Ordinal: ask the news, get the page

**Live:** [ordinal-openui.vercel.app](https://ordinal-openui.vercel.app)

Ask a question across 303 news articles. Ordinal walks a temporal knowledge graph to find the articles, then answers with a screen made for that question, written by the model in [OpenUI](https://www.openui.com) Lang and drawn as it streams.

- **"Who reported it first?"** gets a dated rail of articles, numbered by the day they were published.
- **"Did The Verge and TechCrunch say the same thing?"** gets the two articles side by side, marked agree or differ.
- **"Did the coverage change between September and December?"** gets an earlier and a later report with the days between them.
- **A question about an article that was never published** gets a gap report: what the question assumes, what the articles actually hold.

Built for the OpenUI *Burn the Chat* buildathon (Application track), on top of [Ordinal](https://github.com/Paulos-ui/ordinal), my graph-RAG engine from the HydraDB hackathon.

## Why it is more than a chat with components

The model never writes a link, a title or a date onto the page. The engine's articles are numbered A1, A2, … in publication order. The model cites refs, and the components look up the real outlet, date, title and link from the evidence. Quotes in a `Clipping` are checked word for word against the article text, and the page marks any that don't match.

| Component | Draws |
|---|---|
| `Edition` | The page: headline, standfirst, blocks (root) |
| `Verdict` | The answer as a headline and the articles that carry it |
| `PressRun` | Articles on a publication rail, ranked by day |
| `Duel` | Two outlets side by side, with how they relate |
| `Shift` | An earlier and a later report, and whether the story changed |
| `Gap` | What the question assumes against what the articles hold |
| `Clipping` | A quote, verified against its article |
| `Ledger` | Names, what the articles say about them, and which outlets said so |
| `Leads` | Follow-up questions that set a new page when clicked |

The component library is in [`lib/screens.tsx`](lib/screens.tsx). The system prompt is generated from it with `library.prompt()`.

## How it works

```
browser ── POST /api/answer ──▶ Next.js route
                                  1. POST /api/ask ──▶ Ordinal engine (FastAPI + HydraDB graph)
                                  2. evidence as refs ──▶ Claude Haiku 5.5, prompt from library.prompt()
   ◀── NDJSON stream: evidence, then OpenUI Lang deltas
browser: <Renderer library={library} isStreaming> draws the page while it streams
```

The right-hand **proof sheet** lists every article the graph reached, the engine's short answer next to what vector RAG answered with the same model, timings, and the raw OpenUI Lang the model wrote.

On 1,650 held-out MultiHop-RAG questions, the engine's short answers are exactly right 78.7% of the time, against 69.6% for strong hybrid vector RAG (same articles, model and passage budget). The method, scripts and per-question results are in [`engine/`](engine/README.md).

## Run it

Requirements: Node 20.9+ (tested on Node 26), an Anthropic API key.

```bash
npm install
cp .env.example .env.local   # add ANTHROPIC_API_KEY
npm run dev                  # http://localhost:3000
```

By default the app uses the public Ordinal engine. To run the engine yourself, see [`engine/README.md`](engine/README.md) and set `ORDINAL_ENGINE_URL`.

| Variable | Purpose |
|---|---|
| `ANTHROPIC_API_KEY` | Model that writes the page |
| `SCREEN_MODEL` | Defaults to `claude-haiku-5-5` |
| `ORDINAL_ENGINE_URL` | Ordinal engine base URL |
| `RATE_LIMIT` | Questions per address per 10 minutes (default 20) |

## Checks

```bash
npm test          # evidence shaping: refs, order, no links sent to the model
npm run typecheck
npm run lint
npm run build
```

## Deploy

Vercel: import the repo, set `ANTHROPIC_API_KEY` (and optionally the other variables), deploy. The engine is deployed separately (Railway config in `engine/`).

## Limits

- 303 articles from September to December 2023. You can't add your own yet.
- If graph extraction missed a name, the engine falls back to text search, and the page says so.
- Quotes are verified automatically. Summaries written by the model are not, so every source is one click away.
- The in-memory rate limit is per server instance.

## Credits

Articles and questions: [MultiHop-RAG](https://arxiv.org/abs/2401.15391), Tang and Yang 2024, ODC-BY. Graph: [SelfGraph](https://github.com/hydra-db/selfgraph) on [HydraDB](https://github.com/hydra-db/hydradb). Generative UI: [OpenUI](https://github.com/thesysdev/openui). MIT licence (see `engine/LICENSE`).

# Decisions

- **Reuse the Ordinal engine as a service.** The graph, retrieval and benchmark already work and are deployed. The new app calls its `/api/ask` and adds the OpenUI layer. The engine source is copied into `engine/` so the repo shows the whole system.
- **Refs, not facts, from the model.** Articles are numbered A1… in publication order. Components resolve outlet, date, title and link from the ref, so the page can't show an invented source. The model is never given links.
- **Quotes are verified.** `Clipping` checks the quote against the article text after normalising quotes and spaces, and marks a mismatch instead of hiding it.
- **Custom library, no prebuilt chat UI.** The nine components are built for news research (publication rail, outlet duel, story shift, gap report). The prompt comes from `library.prompt()` with rules for which screen fits which question type.
- **NDJSON stream.** One request returns the evidence first (so the proof sheet fills while the page is being set), then OpenUI Lang deltas, then usage.
- **Look:** newsprint, ink and one ember red. The question in the input bar burns away when sent, and the answer is set as a newspaper page. Motion respects reduced-motion.
- **Model:** Claude Haiku 5.5 for the page, the same model the engine was benchmarked with. It's fast enough to stream a page in a few seconds.

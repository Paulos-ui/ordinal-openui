// Run: npm test  (Node 23+ strips the TypeScript types on import)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { evidenceForModel, toEvidence } from "../lib/evidence.ts";

const fixture = JSON.parse(readFileSync(new URL("./fixtures/ftx-trial.json", import.meta.url), "utf8"));

test("articles get refs A1.. in publication order", () => {
  const ev = toEvidence(fixture);
  assert.ok(ev.sources.length > 1);
  ev.sources.forEach((s, i) => assert.equal(s.ref, `A${i + 1}`));
  for (let i = 1; i < ev.sources.length; i++) assert.ok(ev.sources[i - 1].date <= ev.sources[i].date);
});

test("one source per article, with passages merged", () => {
  const ev = toEvidence(fixture);
  const ids = ev.sources.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length);
  const articleIds = new Set(fixture.ordinal.passages.map((p) => p.article_id));
  assert.equal(ids.length, articleIds.size);
});

test("graph route and outlets come from the engine", () => {
  const ev = toEvidence(fixture);
  assert.deepEqual(ev.anchors.outlets.sort(), ["TechCrunch", "The Verge"]);
  assert.ok(ev.sources.every((s) => s.via === "outlet"));
  assert.equal(ev.engineAnswer, "Sam Bankman-Fried");
  assert.equal(ev.rivalAnswer, "Sam Bankman-Fried");
});

test("vector RAG's articles map onto the same refs", () => {
  const ev = toEvidence(fixture);
  const refs = new Set(ev.sources.map((s) => s.ref));
  assert.ok(ev.rivalRefs.every((r) => refs.has(r) || r === "other"));
});

test("the model sees refs, outlets and dates, never the article links", () => {
  const ev = toEvidence(fixture);
  const text = evidenceForModel(ev);
  assert.match(text, /\[A1\] The Verge, 2023-09-28/);
  for (const s of ev.sources) assert.ok(!text.includes(s.url), `link of ${s.ref} leaked`);
});

test("an empty engine result still yields valid evidence", () => {
  const ev = toEvidence({ question: "q", ordinal: { ...fixture.ordinal, passages: [], paths: {}, anchors: {}, notes: [] }, vector_rag: null, cached: false });
  assert.equal(ev.sources.length, 0);
  assert.equal(ev.rivalAnswer, null);
  assert.deepEqual(ev.anchors, { outlets: [], dates: [], names: [] });
});

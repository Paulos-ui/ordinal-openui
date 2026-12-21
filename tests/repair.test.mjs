import { test } from "node:test";
import assert from "node:assert/strict";
import { repairEdition } from "../lib/repair.ts";

test("loose blocks are wrapped into one list", () => {
  const p = 'root = Edition("A, b", "S (c)", v, gap, run)\nv = Verdict("x")';
  assert.equal(repairEdition(p), 'root = Edition("A, b", "S (c)", [v, gap, run])\nv = Verdict("x")');
});

test("a correct program is left alone", () => {
  const p = 'root = Edition("A", "S", [v, run])\nv = Verdict("x")';
  assert.equal(repairEdition(p), p);
});

test("a single block is left alone", () => {
  const p = 'root = Edition("A", "S", v)';
  assert.equal(repairEdition(p), p);
});

test("works while the root line is still streaming", () => {
  assert.equal(repairEdition('root = Edition("A", "S", v, gap'), 'root = Edition("A", "S", [v, gap');
});

test("programs without an Edition root are untouched", () => {
  const p = 'x = Verdict("a", "b")';
  assert.equal(repairEdition(p), p);
});

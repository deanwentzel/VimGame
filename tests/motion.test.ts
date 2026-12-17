import { test } from "node:test";
import assert from "node:assert/strict";
import { bestRoute } from "../src/games/motion";
import { pickTarget, snippetText } from "../src/games/jumphunt";
import { createState, feedKeys } from "../src/vim/engine";
import { defaultOptions } from "../src/vim/profile";
import { mulberry32 } from "../src/rng";

const state = (text: string, cur: [number, number] = [0, 0]) => createState(text, { ...defaultOptions("lazyvim"), profile: "lazyvim" }, cur);

test("motion routes: finds the cheapest route and it really lands there", () => {
  const text = "const total = items.reduce((a, b) => a + b, 0);\nreturn total;\n\nfunction other() {}";
  const cases: [number, number][] = [[0, 6], [0, 46], [1, 7], [3, 0], [0, 20], [3, 9]];
  for (const target of cases) {
    const st = state(text);
    const route = bestRoute(st, target)!;
    assert.ok(route !== null, `route to ${target}`);
    feedKeys(st, route);
    assert.deepEqual([st.cursor.line, st.cursor.col], target, `route "${route}" lands on ${target}`);
  }
  assert.equal(bestRoute(state(text), [0, 6]), "w", "one word ahead is w");
  assert.equal(bestRoute(state(text), [0, 46]), "$");
  assert.equal(bestRoute(state(text), [0, 0]), "", "already there");
});

test("jump hunt: targets are reachable at their par from real snippets", () => {
  const rng = mulberry32(7);
  for (let i = 0; i < 8; i++) {
    const st = state(snippetText(rng));
    const t = pickTarget(st, rng, 2, 6)!;
    assert.ok(t, "a target");
    assert.ok(t.par >= 1 && t.par <= 6);
    feedKeys(st, t.route);
    assert.deepEqual([st.cursor.line, st.cursor.col], t.cell, `route ${t.route}`);
  }
});

test("search & rescue: far targets get a search route that really lands there", async () => {
  const { pickSearchTarget, longText } = await import("../src/games/jumphunt");
  const rng = mulberry32(21);
  let searched = 0;
  for (let i = 0; i < 10; i++) {
    const st = state(longText(rng));
    assert.ok(st.lines.length >= 30);
    const t = pickSearchTarget(st, rng)!;
    assert.ok(t, "a target");
    assert.ok(Math.abs(t.cell[0] - st.cursor.line) >= 6, "far away");
    if (/^[/?]/.test(t.route)) searched++;
    feedKeys(st, t.route);
    assert.deepEqual([st.cursor.line, st.cursor.col], t.cell, `route ${t.route}`);
  }
  assert.ok(searched >= 9, `far targets are picked where search is the best route (${searched}/10)`);
});

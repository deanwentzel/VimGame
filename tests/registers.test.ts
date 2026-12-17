import { test } from "node:test";
import assert from "node:assert/strict";
import { makeRound } from "../src/games/registers";
import { runSolution } from "../src/tasks/runner";
import { mulberry32 } from "../src/rng";

test("register juggler: every round's par route solves it, and parts repeat", () => {
  const rng = mulberry32(3);
  for (const [parts, len] of [[2, 4], [3, 5], [4, 7]] as const) for (let i = 0; i < 6; i++) {
    const t = makeRound(rng, parts, len, i);
    const r = runSolution(t, t.solutions[0]!, { autopairs: true });
    assert.ok(r.done, `par route solves: ${t.solutions[0]}\n${t.start.text}\n→\n${t.goal.text}`);
    assert.equal(t.par, r.keystrokes);
    const lines = t.goal.text.split("\n").slice(1);
    assert.equal(lines.length, len);
    assert.equal(new Set(lines).size, parts, "every part is used");
  }
});

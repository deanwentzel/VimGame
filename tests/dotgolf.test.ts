import { test } from "node:test";
import assert from "node:assert/strict";
import { PUZZLES, makeDotRound } from "../src/games/dotgolf";
import { runSolution } from "../src/tasks/runner";
import { mulberry32 } from "../src/rng";

test("dot golf: every puzzle's dot-repeat par route solves it", () => {
  const rng = mulberry32(9);
  for (const kind of Object.keys(PUZZLES)) for (const k of [3, 4, 6]) for (let i = 0; i < 3; i++) {
    const t = makeDotRound(rng, kind, k, i);
    const r = runSolution(t, t.solutions[0]!, { autopairs: true });
    assert.ok(r.done, `${kind} k=${k}: ${t.solutions[0]}\n${t.start.text}\n→ got\n${r.state.lines.join("\n")}\n→ want\n${t.goal.text}`);
    assert.ok(t.par > 0 && t.solutions[0]!.includes("."), `${kind} uses dot`);
  }
});

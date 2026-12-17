import { test } from "node:test";
import assert from "node:assert/strict";
import { TASKS } from "../src/data/tasks/index";
import { makeQuiz, makeQuestion, mutations, quizzable } from "../src/quiz";
import { runSolution } from "../src/tasks/runner";
import { mulberry32 } from "../src/rng";

test("quiz: mutations swap Normal-mode keys but not typed text", () => {
  const m = mutations("dwiwow<Esc>");
  assert.ok(m.includes("deiwow<Esc>"), m.join(" | "));
  assert.ok(m.includes("yaw".slice(0, 0) + "dwawow<Esc>"), m.join(" | "));
  assert.ok(!m.some((k) => k.includes("iwoe") || k.includes("iwew")), m.join(" | "));
});

test("quiz: every option is distinct and only the answer reaches the goal", () => {
  const qs = makeQuiz(TASKS, 60, mulberry32(7));
  assert.ok(qs.length >= 50, String(qs.length));
  for (const q of qs) {
    assert.equal(q.options.length, 4);
    assert.equal(new Set(q.options).size, 4);
    const texts = q.options.map((o) => runSolution(q.task, o, { autopairs: false }).state.lines.join("\n"));
    assert.equal(texts[q.answer], q.task.goal.text, q.task.id);
    texts.forEach((t, i) => { if (i !== q.answer) assert.notEqual(t, q.task.goal.text, `${q.task.id}: ${q.options[i]}`); });
    assert.equal(new Set(texts).size, 4, q.task.id);
  }
});

test("quiz: most tasks can be asked", () => {
  const ok = TASKS.filter(quizzable);
  const made = ok.filter((t) => makeQuestion(t, TASKS, mulberry32(1)));
  assert.ok(made.length / ok.length > 0.8, `${made.length}/${ok.length}`);
});

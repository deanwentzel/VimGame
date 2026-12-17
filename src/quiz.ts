// "Which command?" quiz: a task's before and after, four key sequences, pick the one that does it.
// Wrong answers come from small mutations of the right one (w↔e, i↔a, j↔k, …) and from other
// tasks' solutions, and each is run in the engine to make sure it really gives a different result.

import type { Task } from "./types";
import { runSolution } from "./tasks/runner";
import { tokenize, untokenize } from "./vim/keys";
import { shuffle } from "./rng";

export interface Question { task: Task; options: string[]; answer: number }

const SWAP: Record<string, string[]> = {
  w: ["e", "b", "W"], e: ["w", "b"], b: ["w", "e"], W: ["w", "B"], B: ["b", "W"],
  i: ["a"], a: ["i"], j: ["k"], k: ["j"], h: ["l"], l: ["h"],
  f: ["t", "F"], t: ["f", "T"], F: ["T", "f"], T: ["F", "t"], "0": ["$", "^"], $: ["0", "^"], "^": ["$", "0"],
  x: ["X"], X: ["x"], p: ["P"], P: ["p"], o: ["O"], O: ["o"], I: ["A"], A: ["I"],
  ">": ["<"], "<": [">"], d: ["y", "c"], u: ["U"], U: ["u"], n: ["N"], N: ["n"], "*": ["#"], "#": ["*"],
  "2": ["3"], "3": ["2", "4"], "4": ["3", "5"], "5": ["4"],
};

/** Single-token mutations of a key string, in Normal-mode positions only (not inside typed text). */
export function mutations(keys: string): string[] {
  const toks = tokenize(keys);
  const out: string[] = [];
  let insert = false;
  toks.forEach((t, i) => {
    if (insert) { if (t === "<Esc>") insert = false; return; }
    for (const s of SWAP[t] ?? []) out.push(untokenize([...toks.slice(0, i), s, ...toks.slice(i + 1)]));
    if ("iaIAoOsSC".includes(t) && toks[i - 1] !== "d" && toks[i - 1] !== "c" && toks[i - 1] !== "y" && !(toks[i - 1] ?? "").match(/^[ftFTr]$/)) insert = true;
    if (t === "c" && toks[i + 1] !== undefined) insert = true;
  });
  return out;
}

/** Tasks a quiz can ask: the text changes and the goal is only about the text. */
export function quizzable(t: Task): boolean {
  return !t.goalEvents && !t.goalCursor && !t.goalRegisters && t.goalModified === undefined && !t.startModified
    && t.start.mode !== "insert" && t.goal.text !== t.start.text && tokenize(t.solutions[0] ?? "").length <= 24;
}

export function makeQuestion(task: Task, pool: Task[], rng: () => number): Question | null {
  const right = task.solutions[0]!;
  const opts = { autopairs: false };
  const results = new Set([task.goal.text, task.start.text]);
  const picked: string[] = [];
  const others = shuffle(rng, pool.filter((t) => t !== task).map((t) => t.solutions[0]!))
    .filter((k) => tokenize(k).length <= tokenize(right).length * 2 + 2).slice(0, 30);
  for (const cand of [...shuffle(rng, mutations(right)), ...others]) {
    if (picked.length === 3) break;
    if (task.solutions.includes(cand) || picked.includes(cand)) continue;
    const r = runSolution(task, cand, opts);
    const text = r.state.lines.join("\n");
    if (r.state.mode !== "normal" || r.state.commandType || r.state.message.startsWith("Internal error")) continue;
    if (results.has(text)) continue; // same as the goal, a no-op, or the same as another option
    results.add(text);
    picked.push(cand);
  }
  if (picked.length < 3) return null;
  const options = shuffle(rng, [right, ...picked]);
  return { task, options, answer: options.indexOf(right) };
}

export function makeQuiz(pool: Task[], n: number, rng: () => number): Question[] {
  const out: Question[] = [];
  for (const t of shuffle(rng, pool.filter(quizzable))) {
    if (out.length >= n) break;
    const q = makeQuestion(t, pool, rng);
    if (q) out.push(q);
  }
  return out;
}

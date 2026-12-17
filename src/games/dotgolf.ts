// Dot Golf: the same change is needed in several places. Make it once, then repeat it with "."
// (plus j, +, n and * to get to the next spot). Scored by keys against a dot-repeat par.

import { h, keycaps } from "../ui/dom";
import type { GameCtx } from "./common";
import { mulberry32, pick, shuffle, type Rng } from "../rng";
import { runRounds } from "./rounds";
import { runSolution } from "../tasks/runner";
import type { Task } from "../types";

interface Puzzle { prompt: string; start: string[]; goal: string[]; ref: string; cursor?: [number, number] }

const NAMES = ["count", "total", "index", "items", "price", "width", "score", "limit", "delay", "label"];
const NEW_NAMES = ["sum", "size", "value", "amount", "result", "level"];
const STMTS = ["x = 1", "y = x + 2", "z = y * 3", "name = \"ok\"", "ready = true", "max = 10", "step = 4", "done = false"];
const ITEMS = ["milk", "eggs", "bread", "apples", "coffee", "rice", "butter", "tea"];
const WORDS = ["loading", "please wait", "almost there", "working on it", "retrying", "one moment"];

const rep = (n: number, s: string) => s.repeat(Math.max(0, n));

export const PUZZLES: Record<string, (rng: Rng, k: number) => Puzzle> = {
  rename: (rng, k) => {
    const name = pick(rng, NAMES), neu = pick(rng, NEW_NAMES);
    const uses = [`let ${name} = 0;`, `${name} += step;`, `print(${name});`, `if (${name} > max) return;`, `log("x", ${name});`, `save(${name}, true);`];
    const lines = shuffle(rng, [...uses]).slice(0, k);
    lines.splice(1 + Math.floor(rng() * (k - 1)), 0, `let ${name}s = [];`); // a near miss that must stay
    const col = lines[0]!.indexOf(name);
    return { prompt: `Rename the variable ${name} to ${neu} everywhere (leave ${name}s alone).`, start: lines, goal: lines.map((l) => l.replace(new RegExp(`\\b${name}\\b`, "g"), neu)),
      cursor: [0, col], ref: `*Nciw${neu}<Esc>${rep(k - 1, "n.")}` };
  },
  semicolons: (rng, k) => {
    const lines = shuffle(rng, [...STMTS]).slice(0, k);
    return { prompt: "Add a semicolon to the end of every line.", start: lines, goal: lines.map((l) => l + ";"), ref: `A;<Esc>${rep(k - 1, "j.")}` };
  },
  indent: (rng, k) => {
    const body = shuffle(rng, [...STMTS]).slice(0, k).map((l) => l + ";");
    return { prompt: "Indent the lines inside the function by one level.", start: ["function run() {", ...body, "}"], goal: ["function run() {", ...body.map((l) => "  " + l), "}"],
      ref: `j>>${rep(k - 1, "j.")}` };
  },
  unbullet: (rng, k) => {
    const items = shuffle(rng, [...ITEMS]).slice(0, k);
    return { prompt: "Remove the \"- \" bullet from every line.", start: items.map((i) => "- " + i), goal: items, ref: `dw${rep(k - 1, "j.")}` };
  },
  strings: (rng, k) => {
    const msgs = shuffle(rng, [...WORDS]).slice(0, k);
    const fns = ["log", "show", "print", "notify", "status", "alert"];
    const start = msgs.map((m, i) => `${fns[i % fns.length]}("${m}");`);
    return { prompt: "Change every message to \"done\".", start, goal: start.map((l) => l.replace(/".*"/, "\"done\"")), ref: `ci"done<Esc>${rep(k - 1, "+.")}` };
  },
  comment: (rng, k) => {
    const lines = shuffle(rng, [...STMTS]).slice(0, k);
    return { prompt: "Comment out every line with \"// \".", start: lines, goal: lines.map((l) => "// " + l), ref: `I// <Esc>${rep(k - 1, "j.")}` };
  },
};

export function makeDotRound(rng: Rng, kind: string, k: number, n: number): Task {
  const p = PUZZLES[kind]!(rng, k);
  const task: Task = {
    id: `dot-${n}`, lessonId: "game-dotgolf", prompt: p.prompt, start: { text: p.start.join("\n"), cursor: p.cursor ?? [0, 0] }, goal: { text: p.goal.join("\n") },
    par: 0, solutions: [p.ref], hints: ["Make the change once, then move and press ."],
  };
  task.par = runSolution(task, p.ref, { autopairs: true }).keystrokes;
  return task;
}

export function dotGolf(ctx: GameCtx): () => void {
  const rng = mulberry32(Date.now() % 1e9);
  const k = ctx.difficulty === "easy" ? 3 : ctx.difficulty === "hard" ? 6 : 4;
  const kinds = shuffle(rng, Object.keys(PUZZLES));
  return runRounds(ctx, {
    rounds: 6,
    make: (n) => makeDotRound(rng, kinds[n % kinds.length]!, k, n),
    help: h("p", { class: "dim", style: "margin:0" }, keycaps("."), " repeats your last change. Make the edit once, then move to the next spot (",
      keycaps("j"), " ", keycaps("+"), " ", keycaps("n"), " after ", keycaps("*"), ") and press ", keycaps("."), ". Any route counts; par uses dot-repeat."),
  });
}

// Register Juggler: a few parts sit at the top of the file. Build the requested list below
// "// build" (parts repeat, so yanking each into its own register, "ayy "byy, pays off), then
// delete the parts section. Scored by keys against par; a live panel shows your registers.

import { h, keycaps } from "../ui/dom";
import { type GameCtx } from "./common";
import { mulberry32, shuffle, type Rng } from "../rng";
import { runRounds } from "./rounds";
import { runSolution } from "../tasks/runner";
import type { Task, VimState } from "../types";

const PARTS = ["import os", "log(\"start\")", "retry(3)", "x += 1", "await save()", "count++", "flush()", "return ok", "close(fd)", "print(total)", "sleep(1)", "check()"];
const REGS = ["a", "b", "c", "d"];

/** One puzzle: `parts` distinct lines, a build order of `len` lines in which parts repeat. */
export function makeRound(rng: Rng, nParts: number, len: number, n: number): Task {
  const parts = shuffle(rng, [...PARTS]).slice(0, nParts);
  const order: number[] = [...parts.keys()];
  while (order.length < len) order.push(Math.floor(rng() * nParts));
  shuffle(rng, order);
  const start = ["// parts", ...parts, "// build"].join("\n");
  const goal = ["// build", ...order.map((i) => parts[i]!)].join("\n");
  // Reference route: yank each part into a named register, paste in order, delete the parts.
  const yank = parts.map((_, i) => `j"${REGS[i]}yy`).join("");
  const paste = order.map((i) => `"${REGS[i]}p`).join("");
  const ref = `${yank}G${paste}gg${nParts + 1}dd`;
  const task: Task = {
    id: `regs-${n}`, lessonId: "game-registers", prompt: "Build the list under // build (in this order), then delete the // parts section.",
    start: { text: start, cursor: [0, 0] }, goal: { text: goal }, par: 0, solutions: [ref],
    hints: ["Yank each part into its own register: \"ayy, \"byy …", "Paste from a register with \"ap", "Delete the top section with a count: 4dd"],
  };
  task.par = runSolution(task, ref, { autopairs: true }).keystrokes;
  return task;
}

function registerPanel(st: VimState): HTMLElement {
  const show = ["\"", ...REGS, "0"];
  return h("div", { class: "reg-panel", "aria-label": "Registers" }, h("div", { class: "dim" }, ":registers"),
    ...show.map((r) => {
      const v = st.registers[r];
      return h("div", { class: `reg-row${v ? "" : " empty"}` }, h("span", { class: "reg-name" }, `"${r}`), h("span", { class: "reg-val" }, v ? v.text.join("⏎") : "·"));
    }));
}

export function registerJuggler(ctx: GameCtx): () => void {
  const rng = mulberry32(Date.now() % 1e9);
  const [nParts, len] = ctx.difficulty === "easy" ? [2, 4] : ctx.difficulty === "hard" ? [4, 7] : [3, 5];
  return runRounds(ctx, {
    rounds: 5,
    make: (n) => makeRound(rng, nParts, len, n),
    side: registerPanel,
    help: h("p", { class: "dim", style: "margin:0" }, "Yank into a named register with ", keycaps("\"ayy"), ", paste it with ", keycaps("\"ap"),
      ". Uppercase appends: ", keycaps("\"Ayy"), ". Par yanks every part once and pastes from registers."),
  });
}

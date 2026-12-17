// Pure task runner: builds the engine state for a task and checks the goal (spec §7.4).

import type { Task, VimEvent, VimOptions, VimState } from "../types";
import { createState, handleKey, bufferText } from "../vim/engine";
import { defaultOptions } from "../vim/profile";
import { tokenize } from "../vim/keys";
import { countKeystrokes } from "../vim/keycount";
import { linesEqual } from "../vim/undo";

export interface RunOpts {
  autopairs: boolean;          // global setting, used when the task doesn't declare one
  overrides?: Partial<VimOptions>;
}

export function taskState(task: Task, o: RunOpts): VimState {
  const profile = task.profile ?? "lazyvim";
  const opts: Partial<VimOptions> = { ...defaultOptions(profile), ...o.overrides, profile, autopairs: task.autopairs ?? o.autopairs };
  const st = createState(task.start.text, opts, task.start.cursor, task.filename);
  if (task.startModified) {
    st.savedLines = (task.savedText ?? "").split("\n");
    st.modified = !linesEqual(st.lines, st.savedLines);
  }
  if (task.start.mode === "insert") {
    st.mode = "insert";
    st.insert = null;
  }
  return st;
}

export interface GoalCheck { done: boolean; textOk: boolean }

export function checkGoal(task: Task, st: VimState, events: readonly VimEvent[]): GoalCheck {
  const textOk = bufferText(st) === task.goal.text;
  let done = textOk && st.mode === "normal" && !st.commandType && st.keybuf.length === 0;
  if (done && task.goalCursor) done = st.cursor.line === task.goalCursor[0] && st.cursor.col === task.goalCursor[1];
  if (done && task.goalRegisters) {
    for (const [r, v] of Object.entries(task.goalRegisters)) {
      if ((st.registers[r]?.text.join("\n") ?? "") !== v) { done = false; break; }
    }
  }
  if (done && task.goalEvents) {
    for (const g of task.goalEvents) if (!events.some((e) => e.type === g)) { done = false; break; }
  }
  if (done && task.goalModified !== undefined) done = st.modified === task.goalModified;
  return { done, textOk };
}

/** Run a key string from the task start. Stops at the first moment the goal is met. */
export function runSolution(task: Task, keys: string, o: RunOpts): { state: VimState; events: VimEvent[]; done: boolean; keystrokes: number; doneAt: number } {
  const st = taskState(task, o);
  const events: VimEvent[] = [];
  const toks = tokenize(keys);
  let doneAt = -1;
  for (let i = 0; i < toks.length; i++) {
    events.push(...handleKey(st, toks[i]!));
    if (doneAt < 0 && checkGoal(task, st, events).done) doneAt = i + 1;
  }
  return { state: st, events, done: doneAt === toks.length, keystrokes: countKeystrokes(toks), doneAt };
}

/** Validate one task (spec §19): solutions[0] reaches the goal in exactly par keystrokes; others reach it. */
export function validateTask(task: Task): string[] {
  const errs: string[] = [];
  const o: RunOpts = { autopairs: true };
  if (!task.solutions.length) return [`${task.id}: no solutions`];
  task.solutions.forEach((sol, i) => {
    const r = runSolution(task, sol, o);
    if (!r.done) {
      const got = bufferText(r.state);
      errs.push(r.doneAt > 0
        ? `${task.id}: solution ${i} reaches the goal early at key ${r.doneAt}`
        : `${task.id}: solution ${i} ${JSON.stringify(sol)} gives ${JSON.stringify(got)} (mode ${r.state.mode}${r.state.message ? `, msg "${r.state.message}"` : ""}), want ${JSON.stringify(task.goal.text)}`);
    }
    if (i === 0 && r.keystrokes !== task.par) errs.push(`${task.id}: par ${task.par} but solutions[0] has ${r.keystrokes} keystrokes`);
  });
  if (task.autopairs === undefined) {
    const a = runSolution(task, task.solutions[0]!, { autopairs: true });
    const b = runSolution(task, task.solutions[0]!, { autopairs: false });
    if (bufferText(a.state) !== bufferText(b.state)) errs.push(`${task.id}: solution depends on auto-pairs; declare autopairs`);
  }
  const startCheck = checkGoal(task, taskState(task, o), []);
  if (startCheck.done) errs.push(`${task.id}: goal already met at start`);
  if (task.hints.length === 0) errs.push(`${task.id}: no hints`);
  return errs;
}

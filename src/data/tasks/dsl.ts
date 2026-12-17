// Compact task authoring. "¤" marks the cursor in a start text, and the required cursor in a goal
// text (movement tasks). Par defaults to the keystroke count of solutions[0]; the validator still
// runs every solution through the engine and compares the result with the authored goal.

import type { Task } from "../../types";
import { tokenize } from "../../vim/keys";
import { countKeystrokes } from "../../vim/keycount";

export const CUR = "¤";

export function parseMarked(s: string): { text: string; cursor: [number, number] | null } {
  const i = s.indexOf(CUR);
  if (i < 0) return { text: s, cursor: null };
  const before = s.slice(0, i);
  const line = before.split("\n").length - 1;
  const col = i - (before.lastIndexOf("\n") + 1);
  return { text: before + s.slice(i + 1), cursor: [line, col] };
}

export type Extra = Partial<Omit<Task, "id" | "lessonId" | "prompt" | "start" | "goal" | "solutions" | "hints">> & { insert?: boolean };

/** Returns an adder for one lesson; ids are numbered t3-l2-01, t3-l2-02, ... */
export function lesson(out: Task[], lessonId: string) {
  let n = 0;
  return (prompt: string, start: string, goal: string, solutions: string | string[], hints: string[], extra: Extra = {}): void => {
    n++;
    const s = parseMarked(start);
    const g = parseMarked(goal);
    const sols = Array.isArray(solutions) ? solutions : [solutions];
    const { insert, ...rest } = extra;
    const t: Task = {
      id: `${lessonId}-${String(n).padStart(2, "0")}`,
      lessonId, prompt,
      start: { text: s.text, cursor: s.cursor ?? [0, 0], mode: insert ? "insert" : "normal" },
      goal: { text: g.text },
      goalCursor: g.cursor,
      par: countKeystrokes(tokenize(sols[0]!)),
      solutions: sols, hints, checkMode: "flexible",
      ...rest,
    };
    out.push(t);
  };
}

/** Movement task helper: goal text equals start text; only the cursor matters. */
export function moveGoal(start: string, target: string): string {
  return target.replace(CUR, "") === start.replace(CUR, "") ? target : (() => { throw new Error(`moveGoal text mismatch: ${start}`); })();
}

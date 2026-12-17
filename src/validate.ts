// Content validator (spec §19): checks the command registry, lessons and every task.
// Used by `npm run validate`, the test suite and the dev-only #/validate page.

import { validateCommands, commandById } from "./data/commands";
import { ALL_LESSONS, LESSON_IDS } from "./data/lessons";
import { TASKS, WS_TASKS } from "./data/tasks/index";
import { validateTask } from "./tasks/runner";
import { validateWsTask } from "./tasks/wsrunner";

export function validateAll(): string[] {
  const errors: string[] = [...validateCommands(LESSON_IDS)];
  for (const l of ALL_LESSONS) for (const id of l.commandIds) if (!commandById(id)) errors.push(`${l.id}: unknown command ${id}`);
  const ids = new Set<string>();
  for (const t of TASKS) {
    if (ids.has(t.id)) errors.push(`duplicate task id ${t.id}`);
    ids.add(t.id);
    if (!LESSON_IDS.has(t.lessonId)) errors.push(`${t.id}: unknown lesson ${t.lessonId}`);
    errors.push(...validateTask(t));
  }
  for (const t of WS_TASKS) {
    if (ids.has(t.id)) errors.push(`duplicate task id ${t.id}`);
    ids.add(t.id);
    if (!LESSON_IDS.has(t.lessonId)) errors.push(`${t.id}: unknown lesson ${t.lessonId}`);
    errors.push(...validateWsTask(t));
  }
  return errors;
}

export function contentCounts() {
  const perLesson = new Map<string, number>();
  for (const t of [...TASKS, ...WS_TASKS]) perLesson.set(t.lessonId, (perLesson.get(t.lessonId) ?? 0) + 1);
  return { tasks: TASKS.length + WS_TASKS.length, perLesson };
}

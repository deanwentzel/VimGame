// Runner and validator for LazyVim workspace tasks (spec §9.5).

import type { WsTask } from "../types";
import { workspaceById } from "../data/workspaces";
import { createWorkspace, wsKey, checkWsGoal, currentBuffer, type Workspace } from "../lazyvim/workspace";
import type { WsMapping } from "../lazyvim/keymap";
import { tokenize } from "../vim/keys";
import { countKeystrokes } from "../vim/keycount";

export function wsTaskState(task: WsTask, mappings?: WsMapping[]): Workspace {
  const def = workspaceById(task.workspace);
  if (!def) throw new Error(`unknown workspace ${task.workspace}`);
  return createWorkspace(def.name, def.root, task.setup ?? {}, {}, mappings);
}

export function validateWsTask(task: WsTask): string[] {
  const errs: string[] = [];
  if (!workspaceById(task.workspace)) return [`${task.id}: unknown workspace ${task.workspace}`];
  if (checkWsGoal(wsTaskState(task), task.goal)) errs.push(`${task.id}: goal already met at start`);
  task.solutions.forEach((sol, i) => {
    const ws = wsTaskState(task);
    const toks = tokenize(sol);
    let early = -1;
    toks.forEach((k, j) => { wsKey(ws, k); if (early < 0 && j < toks.length - 1 && checkWsGoal(ws, task.goal)) early = j + 1; });
    if (!checkWsGoal(ws, task.goal)) {
      const b = currentBuffer(ws);
      errs.push(`${task.id}: solution ${i} ${JSON.stringify(sol)} fails (current=${b.path}, focus=${ws.focus}, explorer=${ws.explorer.open}/${ws.explorer.cursor}, msg="${ws.message}")`);
    } else if (early > 0) errs.push(`${task.id}: solution ${i} reaches the goal early at key ${early}`);
    if (i === 0 && countKeystrokes(toks) !== task.par) errs.push(`${task.id}: par mismatch`);
  });
  if (!task.hints.length) errs.push(`${task.id}: no hints`);
  return errs;
}

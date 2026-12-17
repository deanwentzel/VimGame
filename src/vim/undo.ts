// Linear undo/redo with Vim's grouping and cursor placement.

import type { Pos, VimState } from "../types";
import { firstNonBlank } from "./buffer";

export function snapshot(state: VimState): void {
  state.undoStack.push({ lines: [...state.lines], cursor: { ...state.cursor }, modified: state.modified });
  if (state.undoStack.length > 1000) state.undoStack.shift();
  state.redoStack = [];
}

/** Drop the last snapshot if nothing changed since it was taken. */
export function dropIfUnchanged(state: VimState): void {
  const top = state.undoStack[state.undoStack.length - 1];
  if (top && linesEqual(top.lines, state.lines)) state.undoStack.pop();
}

export function linesEqual(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/** First line that differs between two buffers. */
function firstChangedLine(a: string[], b: string[]): number {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) if (a[i] !== b[i]) return i;
  return n;
}

function firstChangedCol(a: string, b: string): number {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) if (a[i] !== b[i]) return i;
  return n;
}

function clampNormal(lines: string[], p: Pos): Pos {
  const line = Math.max(0, Math.min(p.line, lines.length - 1));
  const len = (lines[line] ?? "").length;
  return { line, col: Math.max(0, Math.min(p.col, len - 1)) };
}

function changeMessage(before: string[], after: string[], what: string, seqDesc: string): string {
  const diff = after.length - before.length;
  if (diff > 0) return `${diff} more line${diff === 1 ? "" : "s"}; ${seqDesc}`;
  if (diff < 0) return `${-diff} fewer line${diff === -1 ? "" : "s"}; ${seqDesc}`;
  return `1 ${what}; ${seqDesc}`;
}

export function undo(state: VimState, count: number): void {
  let did = 0;
  for (let i = 0; i < count; i++) {
    const entry = state.undoStack.pop();
    if (!entry) break;
    const before = state.lines;
    state.redoStack.push({ lines: [...state.lines], cursor: { ...state.cursor }, modified: state.modified });
    state.lines = [...entry.lines];
    // Vim: cursor goes to the first changed line; if that is the line the cursor was on before
    // the change, restore the exact cursor position, otherwise go to the first non-blank.
    const top = firstChangedLine(before, state.lines);
    const line = Math.min(top, state.lines.length - 1);
    if (entry.cursor.line === line) state.cursor = clampNormal(state.lines, entry.cursor);
    else state.cursor = { line, col: firstNonBlank(state.lines[line] ?? "") };
    state.message = changeMessage(before, state.lines, "change", "before #" + (state.undoStack.length + 1));
    did++;
  }
  if (!did) state.message = "Already at oldest change";
  state.desiredCol = state.cursor.col;
}

export function redo(state: VimState, count: number): void {
  let did = 0;
  for (let i = 0; i < count; i++) {
    const entry = state.redoStack.pop();
    if (!entry) break;
    const before = state.lines;
    state.undoStack.push({ lines: [...state.lines], cursor: { ...state.cursor }, modified: state.modified });
    state.lines = [...entry.lines];
    const top = firstChangedLine(before, state.lines);
    const line = Math.min(top, state.lines.length - 1);
    const col = firstChangedCol(before[line] ?? "", state.lines[line] ?? "");
    state.cursor = clampNormal(state.lines, { line, col });
    state.message = changeMessage(before, state.lines, "change", "after #" + state.undoStack.length);
    did++;
  }
  if (!did) state.message = "Already at newest change";
  state.desiredCol = state.cursor.col;
}

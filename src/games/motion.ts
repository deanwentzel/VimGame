// Shortest motion routes for the motion games (Jump Hunt, Search & Rescue). Pure: runs the real
// engine on a scratch state, so the routes match what the player's keys do.

import type { VimState } from "../types";
import { cloneState, handleKey } from "../vim/engine";
import { tokenize } from "../vim/keys";
import { countKeystrokes } from "../vim/keycount";

export type Cell = [number, number]; // [line, col]

const BASIC = ["h", "j", "k", "l", "w", "b", "e", "W", "B", "E", "ge", "0", "^", "$", "gg", "G", "{", "}", "%"];
const COUNTED = ["h", "j", "k", "l", "w", "b", "e", "W", "B", "E"];

/** The motions tried from a position: basics, counts 2-9, and f/F/t/T to each character on the line. */
export function candidateMotions(line: string, withSearch = false): string[] {
  const out = [...BASIC];
  for (let n = 2; n <= 9; n++) for (const m of COUNTED) out.push(`${n}${m}`);
  const chars = new Set([...line].filter((c) => c !== " " && c !== "\t"));
  for (const c of chars) {
    const k = c === "<" ? "<lt>" : c;
    out.push(`f${k}`, `F${k}`, `t${k}`, `T${k}`);
  }
  if (withSearch) out.push("n", "N");
  return out;
}

const cost = (keys: string) => countKeystrokes(tokenize(keys));

/** Move a scratch state from a position with the given keys; returns the new cursor or null. */
function tryMotion(scratch: VimState, from: { line: number; col: number; want: number }, keys: string): { line: number; col: number; want: number } | null {
  scratch.cursor = { line: from.line, col: from.col };
  scratch.desiredCol = from.want;
  scratch.mode = "normal"; scratch.keybuf = []; scratch.pending = ""; scratch.commandType = null; scratch.commandLine = "";
  scratch.visualStart = null;
  try { for (const t of tokenize(keys)) handleKey(scratch, t); } catch { return null; }
  if (scratch.mode !== "normal" || scratch.keybuf.length) return null;
  return { line: scratch.cursor.line, col: scratch.cursor.col, want: scratch.desiredCol };
}

/**
 * Cheapest key route from the state's cursor to `target` using motions only (Dijkstra over
 * cursor positions). Returns the keys, or null if the target can't be reached within `maxCost`.
 */
export function bestRoute(state: VimState, target: Cell, maxCost = 12): string | null {
  const scratch = cloneState(state);
  scratch.undoStack = []; scratch.redoStack = [];
  const key = (p: { line: number; col: number }) => p.line * 10000 + p.col;
  const start = { line: state.cursor.line, col: state.cursor.col, want: state.desiredCol };
  if (start.line === target[0] && start.col === target[1]) return "";
  const best = new Map<number, number>([[key(start), 0]]);
  const buckets: { p: typeof start; route: string }[][] = [[{ p: start, route: "" }]];
  const motionCache = new Map<number, string[]>();
  for (let c = 0; c <= maxCost; c++) {
    const bucket = buckets[c];
    if (!bucket) continue;
    for (const { p, route } of bucket) {
      if (best.get(key(p))! < c) continue;
      if (p.line === target[0] && p.col === target[1]) return route;
      let motions = motionCache.get(p.line);
      if (!motions) { motions = candidateMotions(state.lines[p.line] ?? ""); motionCache.set(p.line, motions); }
      for (const m of motions) {
        const nc = c + cost(m);
        if (nc > maxCost) continue;
        const q = tryMotion(scratch, p, m);
        if (!q) continue;
        const k = key(q);
        if ((best.get(k) ?? Infinity) <= nc) continue;
        best.set(k, nc);
        (buckets[nc] ??= []).push({ p: q, route: route + m });
      }
    }
  }
  return null;
}

/**
 * Cheapest route that uses search: "/" or "?" plus a piece of the text starting at the target,
 * <CR>, then a few "n" if the pattern hits something else first. Plain motions are used instead
 * when they're cheaper.
 */
export function searchRoute(state: VimState, target: Cell, maxLen = 10): string | null {
  const scratch = cloneState(state);
  scratch.undoStack = []; scratch.redoStack = [];
  const from = { line: state.cursor.line, col: state.cursor.col, want: state.desiredCol };
  const text = state.lines[target[0]] ?? "";
  let best: string | null = null, bestCost = Infinity;
  for (const dir of ["/", "?"]) {
    for (let len = 1; len <= maxLen && target[1] + len <= text.length; len++) {
      const pat = text.slice(target[1], target[1] + len);
      if (/[\\/?.*$^~[\]<]/.test(pat)) break;
      if (/\s$/.test(pat)) continue;
      for (let n = 0; n <= 3; n++) {
        const route = `${dir}${pat}<CR>${"n".repeat(n)}`;
        const c = cost(route);
        if (c >= bestCost) break;
        const q = tryMotion(scratch, from, route);
        if (q && q.line === target[0] && q.col === target[1]) { best = route; bestCost = c; break; }
      }
    }
  }
  const plain = bestRoute(state, target, Math.min(12, bestCost - 1));
  return plain !== null ? plain : best;
}

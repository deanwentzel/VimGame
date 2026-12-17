// mini.surround (LazyVim): gsa{motion}{char} adds, gsd{char} deletes, gsr{old}{new} replaces.
// Opening brackets ( [ { < add and remove inner spaces; closing ones ) ] } > don't. b means ( ),
// B { }, q any quote. Any other character surrounds with itself (gsaiw* gives *word*).

import type { Pos, VimState } from "../types";

const PAIRS: Record<string, [string, string]> = {
  "(": ["( ", " )"], ")": ["(", ")"], b: ["(", ")"],
  "[": ["[ ", " ]"], "]": ["[", "]"],
  "{": ["{ ", " }"], "}": ["{", "}"], B: ["{", "}"],
  "<": ["< ", " >"], ">": ["<", ">"],
};

/** What gsa / gsr insert for a character, or null for keys that can't surround. */
export function surroundPair(ch: string): [string, string] | null {
  if (PAIRS[ch]) return PAIRS[ch]!;
  if (ch.length === 1 && ch >= " " && !/[a-zA-Z0-9]/.test(ch)) return [ch, ch];
  return null;
}

const offsetOf = (lines: string[], p: Pos) => { let o = 0; for (let l = 0; l < p.line; l++) o += lines[l]!.length + 1; return o + p.col; };
const posOf = (lines: string[], o: number): Pos => { let l = 0; while (l < lines.length - 1 && o > lines[l]!.length) { o -= lines[l]!.length + 1; l++; } return { line: l, col: o }; };

interface Found { open: [number, number]; close: [number, number] } // [start, end) offsets of each side

/** The surrounding of kind `ch` around the cursor (innermost), else the next one on the line. */
export function findSurround(lines: string[], cursor: Pos, ch: string): Found | null {
  const text = lines.join("\n");
  const at = offsetOf(lines, cursor);
  const lineStart = offsetOf(lines, { line: cursor.line, col: 0 });
  const lineEnd = lineStart + lines[cursor.line]!.length;
  const kinds = ch === "q" ? ['"', "'", "`"] : [ch];
  const found: [number, number][] = [];
  for (const k of kinds) {
    const pair = PAIRS[k] ?? (surroundPair(k) as [string, string] | null);
    if (!pair) continue;
    const o = pair[0].trim(), c = pair[1].trim();
    if (o === c) {
      // quotes and symmetric characters: pair them up along the line
      const idx: number[] = [];
      for (let i = lineStart; i < lineEnd; i++) if (text[i] === o && text[i - 1] !== "\\") idx.push(i);
      for (let i = 0; i + 1 < idx.length; i += 2) found.push([idx[i]!, idx[i + 1]!]);
    } else {
      const stack: number[] = [];
      for (let i = 0; i < text.length; i++) {
        if (text[i] === o) stack.push(i);
        else if (text[i] === c && stack.length) found.push([stack.pop()!, i]);
      }
    }
  }
  const around = found.filter(([s, e]) => s <= at && at <= e).sort((a, b) => b[0] - a[0]);
  const next = found.filter(([s]) => s > at && s < lineEnd).sort((a, b) => a[0] - b[0]);
  const hit = around[0] ?? next[0];
  if (!hit) return null;
  const [os, ce0] = hit;
  const ce = ce0 + 1;
  let oe = os + 1, cs = ce0;
  if (PAIRS[ch] && PAIRS[ch]![0].length > 1) { // "(" also takes the inner spaces
    while (oe < cs && text[oe] === " ") oe++;
    while (cs > oe && text[cs - 1] === " ") cs--;
  }
  return { open: [os, oe], close: [cs, ce] };
}

function rewrite(state: VimState, f: Found, open: string, close: string): void {
  const text = state.lines.join("\n");
  const out = text.slice(0, f.open[0]) + open + text.slice(f.open[1], f.close[0]) + close + text.slice(f.close[1]);
  state.lines.splice(0, state.lines.length, ...out.split("\n"));
  state.cursor = posOf(state.lines, f.open[0]);
}

export function deleteSurround(state: VimState, ch: string): boolean {
  const f = findSurround(state.lines, state.cursor, ch);
  if (!f) return false;
  rewrite(state, f, "", "");
  return true;
}

export function replaceSurround(state: VimState, from: string, to: string): boolean {
  const pair = surroundPair(to);
  const f = pair && findSurround(state.lines, state.cursor, from);
  if (!pair || !f) return false;
  rewrite(state, f, pair[0], pair[1]);
  return true;
}

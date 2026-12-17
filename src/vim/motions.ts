// Motions. Word motions are direct ports of Vim's fwd_word/bck_word/end_word/bckend_word.

import type { Pos, VimState } from "../types";
import { Walker, firstNonBlank, lastNonBlank, isWordChar, charClass } from "./buffer";
import { searchPattern } from "./search";

export interface MotionResult {
  pos: Pos;
  linewise: boolean;
  inclusive: boolean;
  /** Set desiredCol to this (Infinity for "$"); undefined = use the new column. */
  desiredCol?: number;
  /** Vertical motion: keep the current desiredCol. */
  keepDesired?: boolean;
  /** Deletes with this motion always go to register 1 (Vim: %, (, ), `, /, ?, n, N, {, }). */
  bigDelete?: boolean;
  /** Vim's CA_NO_ADJ_OP_END: don't apply the exclusive->inclusive end adjustment. */
  noAdjust?: boolean;
  message?: string;
}

export type ParseLen = number | "incomplete" | "invalid";

const SIMPLE = new Set([
  "h", "j", "k", "l", "w", "W", "b", "B", "e", "E", "0", "^", "$", "G", ";", ",", "%",
  "{", "}", "M", "n", "N", "*", "#", "+", "-", "_", "|", " ", "<BS>", "<CR>",
  "<C-d>", "<C-u>", "<C-f>", "<C-b>", "<Left>", "<Right>", "<Up>", "<Down>", "<Home>", "<End>",
  "<C-h>", "<C-j>", "<C-n>", "<C-p>", "<C-m>",
]);

/** How many tokens starting at keys[i] form a motion. H and L are handled by the caller (profile). */
export function motionLen(keys: string[], i: number, allowHL: boolean): ParseLen {
  const k = keys[i];
  if (k === undefined) return "incomplete";
  if (SIMPLE.has(k)) return 1;
  if ((k === "H" || k === "L") && allowHL) return 1;
  if (k === "f" || k === "F" || k === "t" || k === "T") {
    const c = keys[i + 1];
    if (c === undefined) return "incomplete";
    if (c === "<Esc>") return "invalid";
    return c.length === 1 || c === "<CR>" || c === "<Tab>" ? 2 : "invalid";
  }
  if (k === "g") {
    const n = keys[i + 1];
    if (n === undefined) return "incomplete";
    if (n === "g" || n === "e" || n === "E" || n === "_" || n === "0" || n === "^" || n === "$" || n === "j" || n === "k" || n === "m" || n === "M") return 2;
    return "invalid";
  }
  return "invalid";
}

// ───────────── word motions (ports) ─────────────

/** Vim fwd_word. Returns false on FAIL. */
export function fwdWord(w: Walker, count: number, eol: boolean): boolean {
  while (--count >= 0) {
    const sclass = w.cls();
    const lastLine = w.line === w.lines.length - 1;
    let i = w.inc();
    if (i === -1 || (i >= 1 && lastLine)) return false;
    if (i >= 1 && eol && count === 0) return true;
    if (sclass !== 0) {
      while (w.cls() === sclass) {
        i = w.inc();
        if (i === -1 || (i >= 1 && eol && count === 0)) return true;
      }
    }
    while (w.cls() === 0) {
      if (w.col === 0 && w.lineEmpty()) break;
      i = w.inc();
      if (i === -1 || (i >= 1 && eol && count === 0)) return true;
    }
  }
  return true;
}

/** Vim bck_word. */
export function bckWord(w: Walker, count: number, stop: boolean): boolean {
  while (--count >= 0) {
    let finished = false;
    const sclass = w.cls();
    if (w.dec() === -1) return false;
    if (!stop || sclass === w.cls() || sclass === 0) {
      let hitEmpty = false;
      while (w.cls() === 0) {
        if (w.col === 0 && w.lineEmpty()) { hitEmpty = true; break; }
        if (w.dec() === -1) return true;
      }
      if (hitEmpty) finished = true;
      else if (w.skipChars(w.cls(), false)) return true;
    }
    if (!finished) w.inc();
    stop = false;
  }
  return true;
}

/** Vim end_word. */
export function endWord(w: Walker, count: number, stop: boolean, empty: boolean): boolean {
  while (--count >= 0) {
    let finished = false;
    const sclass = w.cls();
    if (w.inc() === -1) return false;
    if (w.cls() === sclass && sclass !== 0) {
      if (w.skipChars(sclass, true)) return false;
    } else if (!stop || sclass === 0) {
      while (w.cls() === 0) {
        if (w.col === 0 && w.lineEmpty() && empty) { finished = true; break; }
        if (w.inc() === -1) return false;
      }
      if (!finished && w.skipChars(w.cls(), true)) return false;
    }
    if (!finished) w.dec();
    stop = false;
  }
  return true;
}

/** Vim bckend_word (ge). */
export function bckendWord(w: Walker, count: number, eol: boolean): boolean {
  while (--count >= 0) {
    const sclass = w.cls();
    let i = w.dec();
    if (i === -1) return false;
    if (eol && i === 1) return true;
    if (sclass !== 0) {
      while (w.cls() === sclass) {
        i = w.dec();
        if (i === -1 || (eol && i === 1)) return true;
      }
    }
    while (w.cls() === 0) {
      if (w.col === 0 && w.lineEmpty()) break;
      i = w.dec();
      if (i === -1 || (eol && i === 1)) return true;
    }
  }
  return true;
}

// ───────────── find char ─────────────

export function findChar(line: string, col: number, ch: string, forward: boolean, till: boolean, count: number, isRepeat: boolean): number | null {
  let c = col;
  for (let n = 0; n < count; n++) {
    let start = c;
    // ";" after "t" must not get stuck on the adjacent char (cpo without ';')
    if (till && isRepeat && n === 0) start = forward ? c + 1 : c - 1;
    let found = -1;
    if (forward) {
      for (let i = start + 1; i < line.length; i++) if (line[i] === ch) { found = i; break; }
    } else {
      for (let i = start - 1; i >= 0; i--) if (line[i] === ch) { found = i; break; }
    }
    if (found < 0) return null;
    c = found;
  }
  if (till) c = forward ? c - 1 : c + 1;
  return c;
}

// ───────────── matching bracket ─────────────

const PAIRS: Record<string, [string, string, boolean]> = {
  "(": ["(", ")", true], ")": ["(", ")", false],
  "[": ["[", "]", true], "]": ["[", "]", false],
  "{": ["{", "}", true], "}": ["{", "}", false],
};

/** Find the bracket that matches the one at p (plain counting, crosses lines). */
export function matchBracketAt(lines: string[], p: Pos): Pos | null {
  const ch = (lines[p.line] ?? "")[p.col];
  if (ch === undefined) return null;
  const info = PAIRS[ch];
  if (!info) return null;
  const [open, close, forward] = info;
  let depth = 0;
  let l = p.line;
  let c = p.col;
  for (;;) {
    const t = lines[l] ?? "";
    const x = t[c];
    if (x === open) depth += forward ? 1 : -1;
    else if (x === close) depth += forward ? -1 : 1;
    if (depth === 0) return { line: l, col: c };
    if (forward) {
      c++;
      while (c >= (lines[l] ?? "").length) {
        l++; c = 0;
        if (l >= lines.length) return null;
        if ((lines[l] ?? "").length > 0) break;
      }
    } else {
      c--;
      while (c < 0) {
        l--;
        if (l < 0) return null;
        c = (lines[l] ?? "").length - 1;
      }
    }
  }
}

/** Search backward (open) or forward (close) for an unmatched bracket, not counting the char at p. Vim findmatch(NULL, c). */
export function findUnmatched(lines: string[], p: Pos, open: string, close: string, backward: boolean): Pos | null {
  let depth = 0;
  let l = p.line;
  let c = p.col;
  for (;;) {
    if (backward) {
      c--;
      while (c < 0) { l--; if (l < 0) return null; c = (lines[l] ?? "").length - 1; }
    } else {
      c++;
      while (c >= (lines[l] ?? "").length) { l++; c = 0; if (l >= lines.length) return null; if ((lines[l] ?? "").length > 0) break; }
    }
    const x = (lines[l] ?? "")[c];
    if (backward) {
      if (x === close) depth++;
      else if (x === open) { if (depth === 0) return { line: l, col: c }; depth--; }
    } else {
      if (x === open) depth++;
      else if (x === close) { if (depth === 0) return { line: l, col: c }; depth--; }
    }
  }
}

// ───────────── the motion dispatcher ─────────────

export interface MotionCtx {
  state: VimState;
  count: number;       // 0 = none
  op: string | null;
  visual: boolean;
}

export function doMotion(ctx: MotionCtx, keys: string[]): MotionResult | null {
  const { state } = ctx;
  const lines = state.lines;
  const cur = state.cursor;
  const count1 = Math.max(1, ctx.count);
  const text = lines[cur.line] ?? "";
  const k = keys[0]!;
  const lastLine = lines.length - 1;
  const opPending = ctx.op !== null;

  const vertical = (target: number): MotionResult | null => {
    const t = Math.max(0, Math.min(lastLine, target));
    if (t === cur.line && target !== cur.line) return null;
    return { pos: { line: t, col: colFor(lines[t] ?? "", state.desiredCol, ctx.visual) }, linewise: true, inclusive: false, keepDesired: true };
  };

  switch (k) {
    case "h": case "<Left>": case "<BS>": case "<C-h>": {
      if (cur.col === 0) return null;
      return { pos: { line: cur.line, col: Math.max(0, cur.col - count1) }, linewise: false, inclusive: false };
    }
    case "l": case "<Right>": case " ": {
      const maxCol = opPending || ctx.visual ? text.length : Math.max(0, text.length - 1);
      if (cur.col >= maxCol) {
        if (opPending && text.length > 0 && cur.col < text.length) return { pos: { line: cur.line, col: text.length }, linewise: false, inclusive: false };
        return null;
      }
      return { pos: { line: cur.line, col: Math.min(maxCol, cur.col + count1) }, linewise: false, inclusive: false };
    }
    case "j": case "<Down>": case "<C-j>": case "<C-n>":
      return vertical(cur.line + count1);
    case "k": case "<Up>": case "<C-p>":
      return vertical(cur.line - count1);
    case "+": case "<CR>": case "<C-m>": {
      const t = cur.line + count1;
      if (t > lastLine) return null;
      return { pos: { line: t, col: firstNonBlank(lines[t] ?? "") }, linewise: true, inclusive: false };
    }
    case "-": {
      const t = cur.line - count1;
      if (t < 0) return null;
      return { pos: { line: t, col: firstNonBlank(lines[t] ?? "") }, linewise: true, inclusive: false };
    }
    case "_": {
      const t = Math.min(lastLine, cur.line + count1 - 1);
      return { pos: { line: t, col: firstNonBlank(lines[t] ?? "") }, linewise: true, inclusive: false };
    }
    case "0": case "<Home>":
      return { pos: { line: cur.line, col: 0 }, linewise: false, inclusive: false };
    case "^":
      return { pos: { line: cur.line, col: firstNonBlankOr0(text) }, linewise: false, inclusive: false };
    case "$": case "<End>": {
      const t = cur.line + count1 - 1;
      if (t > lastLine) return null;
      const len = (lines[t] ?? "").length;
      return { pos: { line: t, col: Math.max(0, len - 1) }, linewise: false, inclusive: true, desiredCol: Infinity };
    }
    case "|": {
      const col = Math.min(Math.max(0, text.length - 1), count1 - 1);
      return { pos: { line: cur.line, col }, linewise: false, inclusive: false, desiredCol: count1 - 1 };
    }
    case "w": case "W": case "e": case "E": {
      const bigword = k === "W" || k === "E";
      const w = new Walker(lines, cur.line, cur.col, bigword);
      let wordEnd = k === "e" || k === "E";
      let inclusive = wordEnd;
      let flag = false;
      if (!wordEnd && ctx.op === "c") {
        const n = w.char();
        if (n !== "") {
          if (n !== " " && n !== "\t") { inclusive = true; wordEnd = true; }
          flag = true;
        }
      }
      const startPos = w.pos;
      let ok: boolean;
      if (wordEnd) ok = endWord(w, count1, flag, false);
      else ok = fwdWord(w, count1, opPending);
      // adjust_cursor: don't leave the cursor on the NUL
      if (w.line > startPos.line || (w.line === startPos.line && w.col > startPos.col)) {
        if (w.col > 0 && w.char() === "" && !ctx.visual) { w.col -= 1; inclusive = true; }
      }
      if (!ok && !opPending) {
        if (w.line === startPos.line && w.col === startPos.col) return null;
      }
      return { pos: w.pos, linewise: false, inclusive };
    }
    case "b": case "B": {
      const w = new Walker(lines, cur.line, cur.col, k === "B");
      if (!bckWord(w, count1, false)) return null;
      return { pos: w.pos, linewise: false, inclusive: false };
    }
    case "g": {
      const k2 = keys[1]!;
      if (k2 === "g") {
        const t = ctx.count ? Math.min(lastLine, ctx.count - 1) : 0;
        return { pos: { line: t, col: colFor(lines[t] ?? "", state.desiredCol, ctx.visual) }, linewise: true, inclusive: false, keepDesired: true };
      }
      if (k2 === "e" || k2 === "E") {
        const w = new Walker(lines, cur.line, cur.col, k2 === "E");
        if (!bckendWord(w, count1, false)) return null;
        return { pos: clampCol(lines, w.pos), linewise: false, inclusive: true };
      }
      if (k2 === "_") {
        const t = cur.line + count1 - 1;
        if (t > lastLine) return null;
        return { pos: { line: t, col: lastNonBlank(lines[t] ?? "") }, linewise: false, inclusive: true };
      }
      if (k2 === "0") return { pos: { line: cur.line, col: 0 }, linewise: false, inclusive: false };
      if (k2 === "^") return { pos: { line: cur.line, col: firstNonBlankOr0(text) }, linewise: false, inclusive: false };
      if (k2 === "$") return { pos: { line: cur.line, col: Math.max(0, text.length - 1) }, linewise: false, inclusive: true };
      if (k2 === "j") return vertical(cur.line + count1);
      if (k2 === "k") return vertical(cur.line - count1);
      if (k2 === "m" || k2 === "M") return { pos: { line: cur.line, col: Math.floor(text.length / 2) }, linewise: false, inclusive: false };
      return null;
    }
    case "G": {
      const t = ctx.count ? Math.min(lastLine, ctx.count - 1) : lastLine;
      return { pos: { line: t, col: colFor(lines[t] ?? "", state.desiredCol, ctx.visual) }, linewise: true, inclusive: false, keepDesired: true };
    }
    case "f": case "F": case "t": case "T": {
      const ch = keyChar(keys[1]!);
      const forward = k === "f" || k === "t";
      const till = k === "t" || k === "T";
      state.lastFind = { char: ch, forward, till };
      const c = findChar(text, cur.col, ch, forward, till, count1, false);
      if (c === null) return null;
      return { pos: { line: cur.line, col: c }, linewise: false, inclusive: forward };
    }
    case ";": case ",": {
      const lf = state.lastFind;
      if (!lf) return null;
      const forward = k === ";" ? lf.forward : !lf.forward;
      const c = findChar(text, cur.col, lf.char, forward, lf.till, count1, true);
      if (c === null) return null;
      return { pos: { line: cur.line, col: c }, linewise: false, inclusive: forward };
    }
    case "%": {
      if (ctx.count) {
        if (ctx.count > 100) return null;
        const t = Math.floor((ctx.count * lines.length + 99) / 100) - 1;
        return { pos: { line: t, col: firstNonBlankOr0(lines[t] ?? "") }, linewise: true, inclusive: false };
      }
      // find the first bracket at or after the cursor on this line
      let c = cur.col;
      while (c < text.length && !PAIRS[text[c]!]) c++;
      if (c >= text.length) return null;
      const m = matchBracketAt(lines, { line: cur.line, col: c });
      if (!m) return null;
      return { pos: m, linewise: false, inclusive: true, bigDelete: true };
    }
    case "}": {
      let l = cur.line;
      for (let n = 0; n < count1; n++) {
        if (l >= lastLine) { if (n === 0 && cur.line === lastLine && cur.col >= Math.max(0, text.length - 1)) return null; break; }
        // skip empty lines, then find next empty line
        while (l < lastLine && (lines[l] ?? "") === "") l++;
        while (l < lastLine && (lines[l] ?? "") !== "") l++;
      }
      if ((lines[l] ?? "") !== "" && l === lastLine) {
        const len = (lines[l] ?? "").length;
        return { pos: { line: l, col: Math.max(0, len - 1) }, linewise: false, inclusive: len > 0, bigDelete: true };
      }
      return { pos: { line: l, col: 0 }, linewise: false, inclusive: false, bigDelete: true };
    }
    case "{": {
      let l = cur.line;
      for (let n = 0; n < count1; n++) {
        if (l <= 0) { if (n === 0 && cur.line === 0 && cur.col === 0) return null; break; }
        while (l > 0 && (lines[l] ?? "") === "") l--;
        while (l > 0 && (lines[l] ?? "") !== "") l--;
      }
      return { pos: { line: l, col: 0 }, linewise: false, inclusive: false, bigDelete: true };
    }
    case "H": case "L": case "M": {
      const top = state.topLine;
      const bottom = Math.min(lastLine, top + state.viewHeight - 1);
      let t: number;
      if (k === "H") t = Math.min(bottom, top + count1 - 1);
      else if (k === "L") t = Math.max(top, bottom - count1 + 1);
      else t = top + Math.floor((bottom - top) / 2);
      return { pos: { line: t, col: colFor(lines[t] ?? "", state.desiredCol, ctx.visual) }, linewise: true, inclusive: false, keepDesired: true };
    }
    case "<C-d>": case "<C-u>": {
      const half = Math.max(1, Math.floor(state.viewHeight / 2));
      const amount = ctx.count || half;
      const down = k === "<C-d>";
      if ((down && cur.line === lastLine) || (!down && cur.line === 0)) return null;
      const t = Math.max(0, Math.min(lastLine, cur.line + (down ? amount : -amount)));
      state.topLine = Math.max(0, Math.min(Math.max(0, lastLine - state.viewHeight + 1), state.topLine + (down ? amount : -amount)));
      return { pos: { line: t, col: colFor(lines[t] ?? "", state.desiredCol, ctx.visual) }, linewise: true, inclusive: false, keepDesired: true };
    }
    case "<C-f>": case "<C-b>": {
      const page = Math.max(1, state.viewHeight - 2) * count1;
      const down = k === "<C-f>";
      if ((down && cur.line === lastLine) || (!down && cur.line === 0)) return null;
      const t = Math.max(0, Math.min(lastLine, cur.line + (down ? page : -page)));
      state.topLine = Math.max(0, Math.min(Math.max(0, lastLine - state.viewHeight + 1), t));
      return { pos: { line: t, col: colFor(lines[t] ?? "", state.desiredCol, ctx.visual) }, linewise: true, inclusive: false, keepDesired: true };
    }
    case "n": case "N": {
      const ls = state.lastSearch;
      if (!ls) return { pos: cur, linewise: false, inclusive: false, message: "E35: No previous regular expression" };
      let forward = ls.forward;
      if (state.options.profile === "lazyvim") forward = k === "n";
      else if (k === "N") forward = !forward;
      state.searchHighlight = state.options.hlsearch;
      const r = searchPattern(state, ls.pattern, forward, count1, cur);
      if (!r.pos) return { pos: cur, linewise: false, inclusive: false, message: r.message };
      return { pos: r.pos, linewise: false, inclusive: false, bigDelete: true, message: r.message };
    }
    case "*": case "#": {
      // word under or after the cursor
      let c = cur.col;
      while (c < text.length && !isWordChar(text[c])) c++;
      if (c >= text.length) return { pos: cur, linewise: false, inclusive: false, message: "E348: No string under cursor" };
      let s = c;
      while (s > 0 && isWordChar(text[s - 1])) s--;
      let e = c;
      while (e < text.length && isWordChar(text[e])) e++;
      const word = text.slice(s, e);
      const pattern = `\\<${word}\\>`;
      const forward = k === "*";
      state.lastSearch = { pattern, forward };
      state.registers["/"] = { text: [pattern], type: "char" };
      state.searchHighlight = state.options.hlsearch;
      // start from the beginning of the word so "#" skips the current word
      const r = searchPattern(state, pattern, forward, count1, { line: cur.line, col: s }, true);
      if (!r.pos) return { pos: cur, linewise: false, inclusive: false, message: r.message };
      return { pos: r.pos, linewise: false, inclusive: false, bigDelete: true, message: r.message };
    }
  }
  return null;
}

function keyChar(k: string): string {
  if (k === "<CR>") return "\r";
  if (k === "<Tab>") return "\t";
  return k;
}

function firstNonBlankOr0(text: string): number {
  return firstNonBlank(text);
}

/** Column for a vertical motion given the desired column. */
export function colFor(text: string, desired: number, _visual: boolean): number {
  const max = Math.max(0, text.length - 1);
  if (desired === Infinity) return max;
  return Math.max(0, Math.min(max, desired));
}

function clampCol(lines: string[], p: Pos): Pos {
  const len = (lines[p.line] ?? "").length;
  return { line: p.line, col: Math.max(0, Math.min(p.col, Math.max(0, len - 1))) };
}

export { charClass };

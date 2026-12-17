// Text objects. iw/aw, ip/ap, i(/a( and friends, i"/a" are ports of Vim's current_word,
// current_par, current_block and current_quote (non-visual paths). it/at is a simplified version.
// LazyVim profile: mini.ai behaviour on top. Brackets and quotes also find the next pair on the
// line when the cursor isn't inside one, and extra objects exist: a (argument), q (any quote),
// b (any bracket), u/U (function call), g (whole buffer), d (digits), e (camelCase/snake_case part).

import type { Pos } from "../types";
import { Walker, isBlank, isLineWhite, inIndent } from "./buffer";
import { fwdWord, endWord, findUnmatched } from "./motions";

export interface ObjRange {
  start: Pos;
  end: Pos;            // the cursor position Vim leaves (end of the object)
  linewise: boolean;
  inclusive: boolean;
}

export type ObjLen = number | "incomplete" | "invalid";

const OBJ_CHARS = new Set(["w", "W", "s", "p", '"', "'", "`", "(", ")", "b", "{", "}", "B", "[", "]", "<", ">", "t",
  "a", "q", "u", "U", "g", "d", "e"]); // the second row exists only in the LazyVim profile (mini.ai)

export function objectLen(keys: string[], i: number): ObjLen {
  const k = keys[i];
  if (k === undefined) return "incomplete";
  if (k !== "i" && k !== "a") return "invalid";
  const c = keys[i + 1];
  if (c === undefined) return "incomplete";
  return OBJ_CHARS.has(c) ? 2 : "invalid";
}

export function textObject(lines: string[], cursor: Pos, keys: string[], count: number, profile: string = "neovim"): ObjRange | null {
  const include = keys[0] === "a";
  const c = keys[1]!;
  const count1 = Math.max(1, count);
  if (profile === "lazyvim") {
    switch (c) {
      case "a": return currentArgument(lines, cursor, include);
      case "q": return anyOf(lines, cursor, ['"', "'", "`"].map((q) => (p: Pos) => currentQuote(lines, p, 1, include, q)), '"\'`');
      case "b": return anyOf(lines, cursor, ([["(", ")"], ["[", "]"], ["{", "}"]] as const).map(([o, cl]) => (p: Pos) => currentBlock(lines, p, count1, include, o, cl)), "([{");
      case "(": case ")": return orNext(lines, cursor, (p) => currentBlock(lines, p, count1, include, "(", ")"), "(");
      case "[": case "]": return orNext(lines, cursor, (p) => currentBlock(lines, p, count1, include, "[", "]"), "[");
      case "{": case "}": case "B": return orNext(lines, cursor, (p) => currentBlock(lines, p, count1, include, "{", "}"), "{");
      case "<": case ">": return orNext(lines, cursor, (p) => currentBlock(lines, p, count1, include, "<", ">"), "<");
      case "u": case "U": return functionCall(lines, cursor, include, c === "u");
      case "g": return wholeBuffer(lines, include);
      case "d": return linePattern(lines, cursor, /\d+/g);
      case "e": return linePattern(lines, cursor, /[A-Z]{2,}(?![a-z])|[A-Z][a-z0-9]*|[a-z0-9]+/g);
    }
  } else if ("aquUgde".includes(c)) return null;
  switch (c) {
    case "w": case "W": return currentWord(lines, cursor, count1, include, c === "W");
    case "p": return currentPar(lines, cursor, count1, include);
    case '"': case "'": case "`": return currentQuote(lines, cursor, count1, include, c);
    case "(": case ")": case "b": return currentBlock(lines, cursor, count1, include, "(", ")");
    case "{": case "}": case "B": return currentBlock(lines, cursor, count1, include, "{", "}");
    case "[": case "]": return currentBlock(lines, cursor, count1, include, "[", "]");
    case "<": case ">": return currentBlock(lines, cursor, count1, include, "<", ">");
    case "t": return currentTag(lines, cursor, count1, include);
    case "s": return currentSentence(lines, cursor, include);
  }
  return null;
}

/** Vim back_in_line. */
function backInLine(w: Walker): void {
  const sclass = w.cls();
  for (;;) {
    if (w.col === 0) break;
    w.dec();
    if (w.cls() !== sclass) { w.inc(); break; }
  }
}

function currentWord(lines: string[], cursor: Pos, count: number, include: boolean, bigword: boolean): ObjRange | null {
  const w = new Walker(lines, cursor.line, cursor.col, bigword);
  let inclusive = true;
  let includeWhite = false;
  // cursor may be on the NUL of an empty line
  backInLine(w);
  const startPos = w.pos;
  if ((w.cls() === 0) === include) {
    if (!endWord(w, 1, true, true)) return null;
  } else {
    fwdWord(w, 1, true);
    if (w.col === 0) w.decl();
    else w.oneleft();
    if (include) includeWhite = true;
  }
  count--;
  while (count > 0) {
    inclusive = true;
    if (w.incl() === -1) return null;
    if (include !== (w.cls() === 0)) {
      if (!fwdWord(w, 1, true) && count > 1) return null;
      if (!w.oneleft()) inclusive = false;
    } else {
      if (!endWord(w, 1, true, true)) return null;
    }
    count--;
  }
  let start = startPos;
  if (includeWhite && (w.cls() !== 0 || (w.col === 0 && !inclusive))) {
    const save = w.pos;
    w.pos = startPos;
    if (w.oneleft()) {
      backInLine(w);
      if (w.cls() === 0 && w.col > 0) start = w.pos;
    }
    w.pos = save;
  }
  return { start, end: w.pos, linewise: false, inclusive };
}

function currentPar(lines: string[], cursor: Pos, count: number, include: boolean): ObjRange | null {
  const last = lines.length - 1;
  const white = (l: number) => isLineWhite(lines[l]);
  let startL = cursor.line;
  const whiteInFront = white(startL);
  while (startL > 0) {
    if (whiteInFront) { if (!white(startL - 1)) break; }
    else if (white(startL - 1)) break;
    startL--;
  }
  let endL = startL;
  while (endL <= last && white(endL)) endL++;
  endL--;
  let i = count;
  if (!include && whiteInFront) i--;
  let doWhite = false;
  while (i-- > 0) {
    if (endL === last) return null;
    if (!include) doWhite = white(endL + 1);
    if (include || !doWhite) {
      endL++;
      while (endL < last && !white(endL + 1)) endL++;
    }
    if (i === 0 && whiteInFront && include) break;
    if (include || doWhite) while (endL < last && white(endL + 1)) endL++;
  }
  if (!whiteInFront && !white(endL) && include) while (startL > 0 && white(startL - 1)) startL--;
  return { start: { line: startL, col: 0 }, end: { line: endL, col: 0 }, linewise: true, inclusive: false };
}

function findNextQuote(line: string, col: number, q: string, escape: boolean): number {
  for (;;) {
    const c = line[col];
    if (c === undefined) return -1;
    if (escape && c === "\\") { col++; if (line[col] === undefined) return -1; }
    else if (c === q) break;
    col++;
  }
  return col;
}

function findPrevQuote(line: string, colStart: number, q: string, escape: boolean): number {
  while (colStart > 0) {
    colStart--;
    let n = 0;
    if (escape) while (colStart - n > 0 && line[colStart - n - 1] === "\\") n++;
    if (n & 1) colStart -= n;
    else if (line[colStart] === q) break;
  }
  return colStart;
}

function currentQuote(lines: string[], cursor: Pos, count: number, include: boolean, q: string): ObjRange | null {
  const line = lines[cursor.line] ?? "";
  let colStart = cursor.col;
  let colEnd: number;
  if (line[colStart] === q) {
    const firstCol = colStart;
    colStart = 0;
    for (;;) {
      colStart = findNextQuote(line, colStart, q, false);
      if (colStart < 0 || colStart > firstCol) return null;
      colEnd = findNextQuote(line, colStart + 1, q, true);
      if (colEnd < 0) return null;
      if (colStart <= firstCol && firstCol <= colEnd) break;
      colStart = colEnd + 1;
    }
  } else {
    colStart = findPrevQuote(line, colStart, q, true);
    if (line[colStart] !== q) {
      colStart = findNextQuote(line, colStart, q, false);
      if (colStart < 0) return null;
    }
    colEnd = findNextQuote(line, colStart + 1, q, true);
    if (colEnd < 0) return null;
  }
  if (include) {
    if (isBlank(line[colEnd + 1])) { while (isBlank(line[colEnd + 1])) colEnd++; }
    else while (colStart > 0 && isBlank(line[colStart - 1])) colStart--;
  }
  if (!include && count < 2) colStart++;
  const start = { line: cursor.line, col: colStart };
  if (include || count > 1) {
    return { start, end: { line: cursor.line, col: colEnd }, linewise: false, inclusive: true };
  }
  // inner: exclusive end at the closing quote
  return { start, end: { line: cursor.line, col: colEnd }, linewise: false, inclusive: false };
}

function currentBlock(lines: string[], cursor: Pos, count: number, include: boolean, open: string, close: string): ObjRange | null {
  const w = new Walker(lines, cursor.line, cursor.col);
  if (open === "{") {
    while (inIndent(w.text, w.col + 1) && w.col < w.text.length && isBlank(w.char())) {
      if (w.inc() !== 0) break;
    }
  }
  if (w.char() === open) w.col++;
  else if (w.char() === close) { /* searching back from here finds the match */ }
  let startPos: Pos | null = null;
  let p: Pos = w.pos;
  for (let n = 0; n < count; n++) {
    const found = findUnmatched(lines, p, open, close, true);
    if (!found) { if (n === 0) return null; break; }
    startPos = found;
    p = found;
  }
  if (!startPos) return null;
  const endPos = findUnmatched(lines, startPos, open, close, false);
  if (!endPos) return null;
  if (include) return { start: startPos, end: endPos, linewise: false, inclusive: true };
  const s = new Walker(lines, startPos.line, startPos.col);
  s.incl();
  const e = new Walker(lines, endPos.line, endPos.col);
  let sol = e.col === 0;
  e.decl();
  while (inIndent(e.text, e.col + 1) && isBlank(e.char())) {
    sol = true;
    if (e.decl() !== 0) break;
  }
  const start = s.pos;
  if (sol) {
    e.incl();
    return { start, end: e.pos, linewise: false, inclusive: false };
  }
  if (start.line < e.line || (start.line === e.line && start.col <= e.col)) {
    return { start, end: e.pos, linewise: false, inclusive: true };
  }
  // empty block: operate on nothing
  return { start, end: start, linewise: false, inclusive: false };
}

/** Simplified it/at: finds the count-th enclosing <tag>...</tag> pair around the cursor. */
function currentTag(lines: string[], cursor: Pos, count: number, include: boolean): ObjRange | null {
  const text = lines.join("\n");
  const offsetOf = (p: Pos) => { let o = 0; for (let l = 0; l < p.line; l++) o += (lines[l] ?? "").length + 1; return o + p.col; };
  const posOf = (o: number): Pos => { let l = 0; while (l < lines.length - 1 && o > (lines[l] ?? "").length) { o -= (lines[l] ?? "").length + 1; l++; } return { line: l, col: o }; };
  const cur = offsetOf(cursor);
  const re = /<(\/?)([A-Za-z][\w:-]*)[^>]*?(\/?)>/g;
  const tags: { open: boolean; name: string; s: number; e: number }[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m[3] === "/") continue; // self-closing
    tags.push({ open: m[1] !== "/", name: m[2]!.toLowerCase(), s: m.index, e: m.index + m[0].length });
  }
  // pair tags with a stack
  const pairs: { os: number; oe: number; cs: number; ce: number }[] = [];
  const stack: typeof tags = [];
  for (const t of tags) {
    if (t.open) stack.push(t);
    else {
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i]!.name === t.name) {
          const o = stack[i]!;
          stack.length = i;
          pairs.push({ os: o.s, oe: o.e, cs: t.s, ce: t.e });
          break;
        }
      }
    }
  }
  const enclosing = pairs.filter((p) => p.os <= cur && cur < p.ce).sort((a, b) => (b.os - a.os));
  let pair = enclosing[count - 1];
  if (!pair) {
    // Vim also finds a tag block after the cursor on the same line
    const lineEnd = offsetOf({ line: cursor.line, col: (lines[cursor.line] ?? "").length });
    pair = pairs.filter((p) => p.os > cur && p.os <= lineEnd).sort((a, b) => a.os - b.os)[0];
    if (!pair) return null;
  }
  if (include) return { start: posOf(pair.os), end: posOf(pair.ce - 1), linewise: false, inclusive: true };
  if (pair.oe === pair.cs) return { start: posOf(pair.oe), end: posOf(pair.oe), linewise: false, inclusive: false };
  return { start: posOf(pair.oe), end: posOf(pair.cs - 1), linewise: false, inclusive: true };
}

/** Very small sentence object (single line): optional per spec. */
function currentSentence(lines: string[], cursor: Pos, include: boolean): ObjRange | null {
  const line = lines[cursor.line] ?? "";
  if (!line) return null;
  let s = cursor.col;
  while (s > 0 && !/[.!?]\s/.test(line.slice(s - 2, s))) s--;
  while (isBlank(line[s])) s++;
  let e = cursor.col;
  while (e < line.length - 1 && !/[.!?]/.test(line[e]!)) e++;
  if (include) while (isBlank(line[e + 1])) e++;
  return { start: { line: cursor.line, col: s }, end: { line: cursor.line, col: e }, linewise: false, inclusive: true };
}

// ───────────── mini.ai (LazyVim profile) ─────────────

const before = (a: Pos, b: Pos) => a.line < b.line || (a.line === b.line && a.col <= b.col);
const covers = (r: ObjRange, p: Pos) => before(r.start, p) && before(p, r.end);

/** mini.ai "cover_or_next": the object around the cursor, else the next one starting on this line. */
function orNext(lines: string[], cursor: Pos, find: (p: Pos) => ObjRange | null, openers: string): ObjRange | null {
  const here = find(cursor);
  if (here) return here;
  const line = lines[cursor.line] ?? "";
  for (let c = cursor.col + 1; c < line.length; c++) {
    if (openers.includes(line[c]!)) { const r = find({ line: cursor.line, col: c }); if (r) return r; }
  }
  return null;
}

/** Any of several kinds (q = any quote, b = any bracket): the innermost one around the cursor, else the next. */
function anyOf(lines: string[], cursor: Pos, finders: ((p: Pos) => ObjRange | null)[], openers: string): ObjRange | null {
  const around = finders.map((f) => f(cursor)).filter((r): r is ObjRange => !!r && (covers(r, cursor) || (r.start.line === cursor.line && Math.abs(r.start.col - cursor.col) <= 1)));
  if (around.length) return around.sort((a, b) => (before(a.start, b.start) ? 1 : -1))[0]!;
  const line = lines[cursor.line] ?? "";
  for (let c = cursor.col + 1; c < line.length; c++) {
    if (!openers.includes(line[c]!)) continue;
    for (const f of finders) { const r = f({ line: cursor.line, col: c }); if (r && r.start.line === cursor.line && r.start.col >= c && r.start.col <= c + 1) return r; }
  }
  return null;
}

const offsetOf = (lines: string[], p: Pos) => { let o = 0; for (let l = 0; l < p.line; l++) o += (lines[l] ?? "").length + 1; return o + p.col; };
const posOf = (lines: string[], o: number): Pos => { let l = 0; while (l < lines.length - 1 && o > (lines[l] ?? "").length) { o -= (lines[l] ?? "").length + 1; l++; } return { line: l, col: o }; };
const range = (lines: string[], s: number, e: number): ObjRange => (e < s
  ? { start: posOf(lines, s), end: posOf(lines, s), linewise: false, inclusive: false }
  : { start: posOf(lines, s), end: posOf(lines, e), linewise: false, inclusive: true });

/** Enclosing bracket pair (any of ( [ {) around a flat offset, innermost first. Quotes are skipped. */
function enclosingPairs(text: string, at: number): [number, number][] {
  const stack: number[] = [];
  const pairs: [number, number][] = [];
  const match: Record<string, string> = { ")": "(", "]": "[", "}": "{" };
  let quote = "";
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (quote) { if (ch === "\\") i++; else if (ch === quote) quote = ""; continue; }
    if (ch === '"' || ch === "'" || ch === "`") { quote = ch; continue; }
    if ("([{".includes(ch)) stack.push(i);
    else if (match[ch]) {
      for (let k = stack.length - 1; k >= 0; k--) if (text[stack[k]!] === match[ch]) { pairs.push([stack[k]!, i]); stack.length = k; break; }
    }
  }
  return pairs.filter(([o, c]) => o < at && at <= c).sort((a, b) => b[0] - a[0]);
}

/** Split the inside of a bracket pair at top-level commas: [start, end] offsets of each argument (untrimmed). */
function splitArgs(text: string, open: number, close: number): [number, number][] {
  const out: [number, number][] = [];
  let depth = 0, quote = "", start = open + 1;
  for (let i = open + 1; i < close; i++) {
    const ch = text[i]!;
    if (quote) { if (ch === "\\") i++; else if (ch === quote) quote = ""; continue; }
    if (ch === '"' || ch === "'" || ch === "`") quote = ch;
    else if ("([{".includes(ch)) depth++;
    else if (")]}".includes(ch)) depth--;
    else if (ch === "," && depth === 0) { out.push([start, i - 1]); start = i + 1; }
  }
  out.push([start, close - 1]);
  return out;
}

const trim = (text: string, [s, e]: [number, number]): [number, number] => {
  while (s <= e && /\s/.test(text[s]!)) s++;
  while (e >= s && /\s/.test(text[e]!)) e--;
  return [s, e];
};

/** ia / aa: a function argument or list item. aa takes the comma and space with it. */
function currentArgument(lines: string[], cursor: Pos, include: boolean): ObjRange | null {
  const text = lines.join("\n");
  let at = offsetOf(lines, cursor);
  let pair = enclosingPairs(text, at + (text[at] && "([{".includes(text[at]!) ? 1 : 0))[0];
  if (!pair) { // next bracket on the line
    const lineEnd = offsetOf(lines, { line: cursor.line, col: (lines[cursor.line] ?? "").length });
    for (let i = at; i < lineEnd; i++) if ("([{".includes(text[i]!)) { pair = enclosingPairs(text, i + 1)[0]; at = i + 1; break; }
    if (!pair) return null;
  }
  const [open, close] = pair;
  const args = splitArgs(text, open, close).map((a) => trim(text, a));
  if (args.length === 1 && args[0]![1] < args[0]![0]) return null; // empty ()
  let idx = args.findIndex(([, e], i) => at <= (args[i + 1] ? args[i + 1]![0] - 1 : close));
  if (at <= open) idx = 0;
  if (idx < 0) idx = args.length - 1;
  const [s, e] = args[idx]!;
  if (!include || args.length === 1) return range(lines, s, e);
  if (idx < args.length - 1) return range(lines, s, args[idx + 1]![0] - 1); // "a, " up to the next argument
  return range(lines, args[idx - 1]![1] + 1, e); // last: ", b" back to the previous one
}

/** iu / au: a function call (name plus parentheses). iu is the arguments. */
function functionCall(lines: string[], cursor: Pos, include: boolean, dots: boolean): ObjRange | null {
  const text = lines.join("\n");
  const at = offsetOf(lines, cursor);
  const name = dots ? /[\w.]/ : /\w/;
  const tryPair = ([o, c]: [number, number]): ObjRange | null => {
    if (text[o] !== "(") return null;
    let s = o;
    while (s > 0 && name.test(text[s - 1]!)) s--;
    if (s === o) return null;
    return include ? range(lines, s, c) : range(lines, o + 1, c - 1);
  };
  // around the cursor (the name counts as part of the call)
  let n = at;
  while (name.test(text[n] ?? "")) n++;
  for (const p of enclosingPairs(text, text[n] === "(" ? n + 1 : at)) { const r = tryPair(p); if (r) return r; }
  const lineEnd = offsetOf(lines, { line: cursor.line, col: (lines[cursor.line] ?? "").length });
  for (let i = at; i < lineEnd; i++) if (text[i] === "(") { const p = enclosingPairs(text, i + 1)[0]; if (p) { const r = tryPair(p); if (r) return r; } }
  return null;
}

/** ag: the whole buffer; ig: without leading and trailing blank lines. */
function wholeBuffer(lines: string[], include: boolean): ObjRange | null {
  let a = 0, b = lines.length - 1;
  if (!include) {
    while (a < b && !(lines[a] ?? "").trim()) a++;
    while (b > a && !(lines[b] ?? "").trim()) b--;
  }
  const end = Math.max(0, (lines[b] ?? "").length - 1);
  return { start: { line: a, col: 0 }, end: { line: b, col: end }, linewise: false, inclusive: (lines[b] ?? "").length > 0 };
}

/** id (digits) and ie (a part of a camelCase / snake_case word): the match under the cursor, else the next one on the line. */
function linePattern(lines: string[], cursor: Pos, re: RegExp): ObjRange | null {
  const line = lines[cursor.line] ?? "";
  re.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line)) !== null) {
    const s = m.index, e = m.index + m[0].length - 1;
    if (e >= cursor.col) return { start: { line: cursor.line, col: s }, end: { line: cursor.line, col: e }, linewise: false, inclusive: true };
  }
  return null;
}

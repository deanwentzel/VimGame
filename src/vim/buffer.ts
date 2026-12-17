// Text buffer helpers: positions, character classes, Vim-style cursor stepping, text edits.
// The stepping functions (inc/dec/cls) are ports of Vim's inc_cursor/dec_cursor/cls so that word
// motions and text objects match Vim exactly. A cursor may sit on the "NUL" (col === line length).

import type { Pos } from "../types";

export const pos = (line: number, col: number): Pos => ({ line, col });
export const cmpPos = (a: Pos, b: Pos): number => (a.line - b.line) || (a.col - b.col);
export const eqPos = (a: Pos, b: Pos): boolean => a.line === b.line && a.col === b.col;
export const minPos = (a: Pos, b: Pos): Pos => (cmpPos(a, b) <= 0 ? a : b);
export const maxPos = (a: Pos, b: Pos): Pos => (cmpPos(a, b) >= 0 ? a : b);

const WORD_RE = /[\p{L}\p{N}_]/u;

export function isBlank(c: string | undefined): boolean {
  return c === " " || c === "\t";
}

/** Vim's class of a character: 0 blank/EOL, 1 punctuation, 2 word character. */
export function charClass(c: string | undefined, bigword: boolean): number {
  if (c === undefined || c === "" || c === " " || c === "\t") return 0;
  if (bigword) return 1;
  return WORD_RE.test(c) ? 2 : 1;
}

export function isWordChar(c: string | undefined): boolean {
  return c !== undefined && c !== "" && WORD_RE.test(c);
}

/** A mutable cursor walker over a buffer. */
export class Walker {
  constructor(public lines: string[], public line: number, public col: number, public bigword = false) {}

  get pos(): Pos { return { line: this.line, col: this.col }; }
  set pos(p: Pos) { this.line = p.line; this.col = p.col; }
  get text(): string { return this.lines[this.line] ?? ""; }
  /** Character under the cursor, "" when on the NUL. */
  char(): string { return this.text[this.col] ?? ""; }
  cls(): number { return charClass(this.char(), this.bigword); }
  lineEmpty(): boolean { return this.text.length === 0; }

  /** Vim inc_cursor: 0 moved within line, 2 moved onto NUL, 1 moved to next line, -1 at end. */
  inc(): number {
    const t = this.text;
    if (this.col < t.length) {
      this.col += 1;
      return this.col < t.length ? 0 : 2;
    }
    if (this.line < this.lines.length - 1) {
      this.line += 1;
      this.col = 0;
      return 1;
    }
    return -1;
  }

  /** Vim dec_cursor: 0 within line, 1 moved to previous line (onto its NUL), -1 at start. */
  dec(): number {
    if (this.col > 0) {
      this.col = Math.min(this.col, this.text.length) - 1;
      if (this.col < 0) this.col = 0;
      return 0;
    }
    if (this.line > 0) {
      this.line -= 1;
      this.col = this.text.length;
      return 1;
    }
    return -1;
  }

  /** Vim incl: like inc but skips over the NUL. */
  incl(): number {
    let r = this.inc();
    if (r >= 1 && this.col) r = this.inc();
    return r;
  }

  /** Vim decl: like dec but skips over the NUL. */
  decl(): number {
    let r = this.dec();
    if (r === 1 && this.col) r = this.dec();
    return r;
  }

  oneleft(): boolean {
    if (this.col > 0) { this.col -= 1; return true; }
    return false;
  }

  /** Move while cls() === cclass. Returns true when hitting the buffer edge. */
  skipChars(cclass: number, forward: boolean): boolean {
    while (this.cls() === cclass) {
      if ((forward ? this.inc() : this.dec()) === -1) return true;
    }
    return false;
  }
}

export function firstNonBlank(text: string): number {
  const m = /[^ \t]/.exec(text);
  return m ? m.index : Math.max(0, text.length - 1);
}

/** Index of first non-blank, or text.length when the line is all blank. */
export function indentLen(text: string): number {
  const m = /^[ \t]*/.exec(text);
  return m ? m[0].length : 0;
}

export function lastNonBlank(text: string): number {
  const m = /[^ \t][ \t]*$/.exec(text);
  return m ? m.index : 0;
}

export function isLineWhite(text: string | undefined): boolean {
  return text === undefined || /^[ \t]*$/.test(text);
}

/** Clamp a position to the buffer. In normal mode col <= len-1, otherwise col <= len. */
export function clampPos(lines: string[], p: Pos, allowEol: boolean): Pos {
  const line = Math.max(0, Math.min(p.line, lines.length - 1));
  const len = (lines[line] ?? "").length;
  const maxCol = allowEol ? len : Math.max(0, len - 1);
  return { line, col: Math.max(0, Math.min(p.col, maxCol)) };
}

/** Text between a (inclusive) and b (exclusive, col may equal the line length). */
export function textBetween(lines: string[], a: Pos, b: Pos): string[] {
  if (a.line === b.line) return [(lines[a.line] ?? "").slice(a.col, b.col)];
  const out = [(lines[a.line] ?? "").slice(a.col)];
  for (let l = a.line + 1; l < b.line; l++) out.push(lines[l] ?? "");
  out.push((lines[b.line] ?? "").slice(0, b.col));
  return out;
}

/** Delete text between a (inclusive) and b (exclusive). Mutates and returns lines. */
export function deleteBetween(lines: string[], a: Pos, b: Pos): string[] {
  const head = (lines[a.line] ?? "").slice(0, a.col);
  const tail = (lines[b.line] ?? "").slice(b.col);
  lines.splice(a.line, b.line - a.line + 1, head + tail);
  return lines;
}

/** Insert multi-line text at p. Returns the position just after the inserted text. */
export function insertAt(lines: string[], p: Pos, text: string[]): Pos {
  const cur = lines[p.line] ?? "";
  const head = cur.slice(0, p.col);
  const tail = cur.slice(p.col);
  if (text.length === 1) {
    lines[p.line] = head + text[0] + tail;
    return { line: p.line, col: p.col + text[0]!.length };
  }
  const mid = text.slice(1, -1);
  const last = text[text.length - 1]!;
  lines.splice(p.line, 1, head + text[0], ...mid, last + tail);
  return { line: p.line + text.length - 1, col: last.length };
}

/** Convert an inclusive end position to an exclusive one. */
export function inclusiveToExclusive(lines: string[], e: Pos): Pos {
  const len = (lines[e.line] ?? "").length;
  if (e.col < len) return { line: e.line, col: e.col + 1 };
  if (e.line < lines.length - 1) return { line: e.line + 1, col: 0 };
  return { line: e.line, col: len };
}

/** Is the column within the indent (only blanks before it)? Vim inindent(0). */
export function inIndent(text: string, col: number): boolean {
  for (let i = 0; i < col; i++) if (!isBlank(text[i])) return false;
  return true;
}

export function joinLines(lines: string[]): string {
  return lines.join("\n");
}

export function splitText(text: string): string[] {
  return text.split("\n");
}

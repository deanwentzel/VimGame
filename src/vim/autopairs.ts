// Insert-mode auto-pairing, modelled on LazyVim's default mini.pairs setup. Pure functions on one line.
//
// - Openers ( [ { insert their closer: "(|)". Not after a backslash, and (LazyVim's `skip_next`)
//   not when the next character is a word character or one of % ' [ " . ` $.
// - Typing a closer (or quote) when the next character is that closer moves over it (overtype).
// - Quotes " ' ` pair only when the previous char is not a word char/backslash and the next char
//   is not a word char (and not in skip_next).
// - <BS> between an empty pair deletes both. <CR> between (), [], {} opens an indented block.

export const OPENERS: Record<string, string> = { "(": ")", "[": "]", "{": "}" };
export const CLOSERS = new Set([")", "]", "}"]);
export const QUOTES = new Set(['"', "'", "`"]);
const PAIR_OF: Record<string, string> = { "(": ")", "[": "]", "{": "}", '"': '"', "'": "'", "`": "`" };

const WORD = /[\p{L}\p{N}_]/u;
const SKIP_NEXT = /[\p{L}\p{N}_%'[".`$]/u;

export interface PairEdit {
  /** The new line text. */
  line: string;
  /** New cursor column. */
  col: number;
  /** Characters inserted (for the literal record used by '.'). */
  inserted: string;
  /** True if the key moved over an existing closer instead of inserting. */
  overtyped: boolean;
}

/** Handle a typed character. Returns null when the character should simply be inserted. */
export function pairInsert(line: string, col: number, ch: string): PairEdit | null {
  const prev = col > 0 ? line[col - 1] : undefined;
  const next = line[col];
  if ((CLOSERS.has(ch) || QUOTES.has(ch)) && next === ch) {
    return { line, col: col + 1, inserted: "", overtyped: true };
  }
  if (OPENERS[ch] !== undefined) {
    if (prev === "\\") return null;
    if (next !== undefined && SKIP_NEXT.test(next)) return null;
    const close = OPENERS[ch]!;
    return { line: line.slice(0, col) + ch + close + line.slice(col), col: col + 1, inserted: ch + close, overtyped: false };
  }
  if (QUOTES.has(ch)) {
    if (prev !== undefined && (WORD.test(prev) || prev === "\\")) return null;
    if (next !== undefined && SKIP_NEXT.test(next)) return null;
    return { line: line.slice(0, col) + ch + ch + line.slice(col), col: col + 1, inserted: ch + ch, overtyped: false };
  }
  return null;
}

/** Is the cursor between an empty pair, e.g. "(|)"? */
export function inEmptyPair(line: string, col: number): boolean {
  const prev = col > 0 ? line[col - 1] : undefined;
  const next = line[col];
  return prev !== undefined && next !== undefined && PAIR_OF[prev] === next;
}

/** <BS> on an empty pair: delete both characters. Returns null when not in an empty pair. */
export function pairBackspace(line: string, col: number): { line: string; col: number } | null {
  if (!inEmptyPair(line, col)) return null;
  return { line: line.slice(0, col - 1) + line.slice(col + 1), col: col - 1 };
}

/** Is <CR> at this position between a bracket pair (for smart Enter)? */
export function enterBetweenPair(line: string, col: number): boolean {
  const prev = col > 0 ? line[col - 1] : undefined;
  const next = line[col];
  return prev !== undefined && next !== undefined && OPENERS[prev] === next;
}

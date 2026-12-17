// Vim (magic mode) regex -> JavaScript RegExp translation, and buffer search.
//
// Supported: literals, . * ^ $ [] classes, \< \> (word boundaries), \( \) groups, \| alternation,
// \+ \= \? quantifiers, \{n,m} and \{-} counts, \d \D \s \S \w \W \a \A \l \L \u \U \x \X \h,
// \c / \C case flags, \t, \e. Not supported (see DEVIATIONS.md): \v \V \m \M modes, \zs \ze,
// multi-line patterns (\n), ~ (previous substitute string is treated literally).

import type { Pos, VimState } from "../types";

export interface Translated { source: string; ignoreCase: boolean | null; error?: string }

const JS_SPECIAL_LITERAL = new Set(["+", "?", "(", ")", "|", "{", "}"]);

export function translateVimRegex(pat: string): Translated {
  let out = "";
  let ignoreCase: boolean | null = null;
  let i = 0;
  while (i < pat.length) {
    const ch = pat[i]!;
    if (ch === "\\") {
      const n = pat[i + 1];
      i += 2;
      if (n === undefined) { out += "\\\\"; break; }
      switch (n) {
        case "<": out += "\\b(?=[\\p{L}\\p{N}_])"; break;
        case ">": out += "(?<=[\\p{L}\\p{N}_])\\b"; break;
        case "(": out += "("; break;
        case ")": out += ")"; break;
        case "|": out += "|"; break;
        case "+": out += "+"; break;
        case "=": case "?": out += "?"; break;
        case "{": {
          const close = pat.indexOf("}", i);
          if (close < 0) return { source: "", ignoreCase, error: "E554: Syntax error in \\{...}" };
          let body = pat.slice(i, close);
          if (body.endsWith("\\")) body = body.slice(0, -1);
          i = close + 1;
          if (body === "-") out += "*?";
          else if (body.startsWith("-")) out += `{${body.slice(1) || "0,"}}?`;
          else if (body === "") out += "*";
          else out += `{${body}}`;
          break;
        }
        case "d": out += "\\d"; break;
        case "D": out += "\\D"; break;
        case "s": out += "[ \\t]"; break;
        case "S": out += "[^ \\t]"; break;
        case "w": out += "[0-9A-Za-z_]"; break;
        case "W": out += "[^0-9A-Za-z_]"; break;
        case "a": out += "[A-Za-z]"; break;
        case "A": out += "[^A-Za-z]"; break;
        case "l": out += "[a-z]"; break;
        case "L": out += "[^a-z]"; break;
        case "u": out += "[A-Z]"; break;
        case "U": out += "[^A-Z]"; break;
        case "x": out += "[0-9A-Fa-f]"; break;
        case "X": out += "[^0-9A-Fa-f]"; break;
        case "h": out += "[A-Za-z_]"; break;
        case "H": out += "[^A-Za-z_]"; break;
        case "t": out += "\\t"; break;
        case "e": out += "\\x1b"; break;
        case "c": ignoreCase = true; break;
        case "C": ignoreCase = false; break;
        case "n": out += "$"; break; // approximation: end of line
        case "/": out += "\\/"; break;
        default:
          out += escapeJs(n);
      }
      continue;
    }
    if (ch === "[") {
      // copy a character class verbatim (Vim and JS agree on the common forms)
      let j = i + 1;
      if (pat[j] === "^") j++;
      if (pat[j] === "]") j++;
      while (j < pat.length && pat[j] !== "]") { if (pat[j] === "\\") j++; j++; }
      if (j >= pat.length) { out += "\\["; i++; continue; }
      let cls = pat.slice(i, j + 1);
      cls = cls.replace(/\[:alpha:\]/g, "A-Za-z").replace(/\[:digit:\]/g, "0-9").replace(/\[:space:\]/g, " \\t")
        .replace(/\[:upper:\]/g, "A-Z").replace(/\[:lower:\]/g, "a-z").replace(/\[:alnum:\]/g, "A-Za-z0-9");
      out += cls;
      i = j + 1;
      continue;
    }
    if (ch === "~") { out += "~"; i++; continue; }
    if (ch === "*" && (out === "" || out.endsWith("|") || out.endsWith("(") || out === "^")) { out += "\\*"; i++; continue; }
    if (ch === "^" && i !== 0 && !(pat[i - 1] === "|" && pat[i - 2] === "\\") && !(pat[i - 1] === "(" && pat[i - 2] === "\\")) { out += "\\^"; i++; continue; }
    if (ch === "$" && i !== pat.length - 1 && !(pat[i + 1] === "\\" && (pat[i + 2] === "|" || pat[i + 2] === ")"))) { out += "\\$"; i++; continue; }
    if (JS_SPECIAL_LITERAL.has(ch)) { out += "\\" + ch; i++; continue; }
    out += ch;
    i++;
  }
  return { source: out, ignoreCase };
}

function escapeJs(c: string): string {
  return /[.*+?^${}()|[\]\\/]/.test(c) ? "\\" + c : c;
}

export function hasUpper(pat: string): boolean {
  // ignore escaped class letters like \S \W
  const stripped = pat.replace(/\\./g, "");
  return /\p{Lu}/u.test(stripped);
}

export function buildRegex(state: VimState, pat: string, noSmartcase = false): { re: RegExp | null; error?: string } {
  const t = translateVimRegex(pat);
  if (t.error) return { re: null, error: t.error };
  let ic = state.options.ignorecase;
  if (ic && state.options.smartcase && !noSmartcase && hasUpper(pat)) ic = false;
  if (t.ignoreCase !== null) ic = t.ignoreCase;
  try {
    return { re: new RegExp(t.source, "gu" + (ic ? "i" : "")) };
  } catch {
    try {
      return { re: new RegExp(t.source, "g" + (ic ? "i" : "")) };
    } catch {
      return { re: null, error: `E486: Pattern not found: ${pat}` };
    }
  }
}

/** All match start/end columns on a line. */
export function matchesInLine(re: RegExp, text: string): { start: number; end: number }[] {
  const out: { start: number; end: number }[] = [];
  re.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    out.push({ start: m.index, end: m.index + m[0].length });
    if (m[0].length === 0) re.lastIndex = m.index + 1;
    if (re.lastIndex > text.length) break;
  }
  return out;
}

export interface SearchResult { pos: Pos | null; message: string }

/** Find the count-th match from `from` (exclusive) in a direction, with wrapscan. */
export function searchPattern(state: VimState, pattern: string, forward: boolean, count: number, from: Pos, isStar = false): SearchResult {
  const { re, error } = buildRegex(state, pattern, isStar);
  if (!re) return { pos: null, message: error ?? `E486: Pattern not found: ${pattern}` };
  const lines = state.lines;
  const n = lines.length;
  let cur = from;
  let message = "";
  for (let c = 0; c < count; c++) {
    let found: Pos | null = null;
    let wrapped = false;
    if (forward) {
      for (let step = 0; step <= n && !found; step++) {
        const l = (cur.line + step) % n;
        if (step > 0 && l === 0 && cur.line + step >= n) wrapped = true;
        const ms = matchesInLine(re, lines[l] ?? "");
        for (const m of ms) {
          if (step === 0 && m.start <= cur.col) continue;
          if (step === n && m.start > cur.col) continue;
          found = { line: l, col: m.start };
          break;
        }
      }
    } else {
      for (let step = 0; step <= n && !found; step++) {
        const l = ((cur.line - step) % n + n) % n;
        if (step > 0 && cur.line - step < 0) wrapped = true;
        const ms = matchesInLine(re, lines[l] ?? "");
        for (let i = ms.length - 1; i >= 0; i--) {
          const m = ms[i]!;
          if (step === 0 && m.start >= cur.col) continue;
          if (step === n && m.start < cur.col) continue;
          found = { line: l, col: m.start };
          break;
        }
      }
    }
    if (!found) return { pos: null, message: `E486: Pattern not found: ${pattern}` };
    if (wrapped) {
      if (!state.options.wrapscan) return { pos: null, message: forward ? `E385: Search hit BOTTOM without match for: ${pattern}` : `E384: Search hit TOP without match for: ${pattern}` };
      message = forward ? "search hit BOTTOM, continuing at TOP" : "search hit TOP, continuing at BOTTOM";
    }
    cur = found;
  }
  return { pos: cur, message: message || (forward ? "/" : "?") + pattern };
}

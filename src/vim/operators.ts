// Operators applied to a normalised range: d c y > < g~ gu gU, plus put (p/P) and join (J).

import type { Pos, VimState } from "../types";
import { textBetween, deleteBetween, insertAt, firstNonBlank, indentLen, clampPos } from "./buffer";
import { writeRegister, readRegister } from "./registers";
import { colFor } from "./motions";
import { surroundPair } from "./surround";

export type OpRange =
  | { type: "char"; a: Pos; b: Pos; start: Pos; bigDelete?: boolean }
  | { type: "line"; l1: number; l2: number; start: Pos }
  | { type: "block"; l1: number; l2: number; c1: number; c2: number; toEol: boolean; start: Pos };

export interface OpResult { insert?: Pos; error?: boolean }

const REPORT = 2; // Vim 'report': messages when more than this many lines change

export function lineCountOf(r: OpRange): number {
  if (r.type === "char") return r.b.line - r.a.line + 1;
  return r.l2 - r.l1 + 1;
}

function blockSlice(text: string, c1: number, c2: number, toEol: boolean): string {
  return toEol ? text.slice(c1) : text.slice(c1, c2 + 1);
}

export function yankRange(state: VimState, r: OpRange): { text: string[]; type: "char" | "line" | "block" } {
  const lines = state.lines;
  if (r.type === "char") return { text: textBetween(lines, r.a, r.b), type: "char" };
  if (r.type === "line") return { text: lines.slice(r.l1, r.l2 + 1), type: "line" };
  const out: string[] = [];
  for (let l = r.l1; l <= r.l2; l++) out.push(blockSlice(lines[l] ?? "", r.c1, r.c2, r.toEol));
  return { text: out, type: "block" };
}

function makeIndent(state: VimState, width: number): string {
  if (width <= 0) return "";
  if (state.options.expandtab) return " ".repeat(width);
  const ts = state.options.tabstop;
  return "\t".repeat(Math.floor(width / ts)) + " ".repeat(width % ts);
}

export function indentWidth(state: VimState, text: string): number {
  let w = 0;
  for (const ch of text) {
    if (ch === " ") w++;
    else if (ch === "\t") w += state.options.tabstop - (w % state.options.tabstop);
    else break;
  }
  return w;
}

export function shiftLine(state: VimState, text: string, amount: number, right: boolean): string {
  if (text.length === 0) return text;
  const sw = state.options.shiftwidth || state.options.tabstop;
  const cur = indentWidth(state, text);
  let w: number;
  if (state.options.shiftround) {
    if (right) w = (Math.floor(cur / sw) + amount) * sw;
    else w = Math.max(0, (Math.ceil(cur / sw) - amount) * sw);
  } else {
    w = right ? cur + amount * sw : Math.max(0, cur - amount * sw);
  }
  return makeIndent(state, w) + text.slice(indentLen(text));
}

function caseChange(op: string, s: string): string {
  if (op === "gU" || op === "U") return s.toUpperCase();
  if (op === "gu" || op === "u") return s.toLowerCase();
  let out = "";
  for (const ch of s) {
    const up = ch.toUpperCase();
    out += ch === up ? ch.toLowerCase() : up;
  }
  return out;
}

export function applyOperator(state: VimState, op: string, r: OpRange, reg: string | null, opt: { amount?: number; oldCurswant: number; visual?: boolean }): OpResult {
  const lines = state.lines;
  const nLines = lineCountOf(r);
  switch (op) {
    case "y": {
      const y = yankRange(state, r);
      writeRegister(state, reg, y.text, y.type, "yank");
      state.cursor = clampPos(lines, r.type === "block" ? { line: r.l1, col: r.c1 } : r.start, false);
      if (r.type === "line" && !opt.visual) state.cursor = clampPos(lines, r.start, false);
      if (nLines > REPORT) state.message = r.type === "block" ? `block of ${nLines} lines yanked` : `${nLines} lines yanked`;
      return {};
    }
    case "d": case "c": {
      const y = yankRange(state, r);
      const big = r.type === "char" ? !!r.bigDelete : false;
      writeRegister(state, reg, y.text, y.type, "delete", big);
      if (r.type === "char") {
        deleteBetween(lines, r.a, r.b);
        if (op === "c") return { insert: { ...r.a } };
        state.cursor = clampPos(lines, r.a, false);
        if (nLines > REPORT + 1) state.message = `${nLines - 1} fewer lines`;
        return {};
      }
      if (r.type === "line") {
        if (op === "c") {
          const indent = state.options.autoindent ? (lines[r.l1] ?? "").slice(0, indentLen(lines[r.l1] ?? "")) : "";
          lines.splice(r.l1, nLines, indent);
          return { insert: { line: r.l1, col: indent.length } };
        }
        lines.splice(r.l1, nLines);
        if (lines.length === 0) { lines.push(""); state.message = "--No lines in buffer--"; }
        else if (nLines > REPORT) state.message = `${nLines} fewer lines`;
        const line = Math.min(r.l1, lines.length - 1);
        // 'nostartofline' (Neovim default): keep the column
        state.cursor = { line, col: colFor(lines[line] ?? "", opt.oldCurswant, false) };
        return {};
      }
      // block
      for (let l = r.l1; l <= r.l2; l++) {
        const t = lines[l] ?? "";
        lines[l] = t.slice(0, r.c1) + (r.toEol ? "" : t.slice(r.c2 + 1));
      }
      if (op === "c") return { insert: { line: r.l1, col: r.c1 } };
      state.cursor = clampPos(lines, { line: r.l1, col: r.c1 }, false);
      return {};
    }
    case ">": case "<": {
      const l1 = r.type === "char" ? r.a.line : r.l1;
      let l2 = r.type === "char" ? r.b.line : r.l2;
      if (r.type === "char" && r.b.col === 0 && r.b.line > r.a.line) l2 = r.b.line - 1;
      const amount = opt.amount ?? 1;
      for (let l = l1; l <= l2; l++) lines[l] = shiftLine(state, lines[l] ?? "", amount, op === ">");
      const n = l2 - l1 + 1;
      if (n > REPORT) state.message = `${n} lines ${op}ed ${amount} time${amount === 1 ? "" : "s"}`;
      state.cursor = { line: l1, col: colFor(lines[l1] ?? "", opt.oldCurswant, false) };
      return {};
    }
    default: {
      if (!op.startsWith("gsa")) break;
      const pair = surroundPair(op.slice(3));
      if (!pair || r.type === "block") return { error: true };
      const a = r.type === "char" ? r.a : { line: r.l1, col: 0 };
      const b = r.type === "char" ? r.b : { line: r.l2, col: (lines[r.l2] ?? "").length };
      insertAt(lines, b, [pair[1]]);
      insertAt(lines, a, [pair[0]]);
      state.cursor = { ...a };
      return {};
    }
    case "gc": {
      const l1 = r.type === "char" ? r.a.line : r.l1;
      let l2 = r.type === "char" ? r.b.line : r.l2;
      if (r.type === "char" && r.b.col === 0 && r.b.line > r.a.line) l2 = r.b.line - 1;
      toggleComment(lines, l1, l2, state.filename);
      state.cursor = { line: l1, col: colFor(lines[l1] ?? "", opt.oldCurswant, false) };
      return {};
    }
    case "g~": case "gu": case "gU": case "~": case "u": case "U": {
      if (r.type === "char") {
        const t = textBetween(lines, r.a, r.b).map((s) => caseChange(op, s));
        deleteBetween(lines, r.a, r.b);
        insertAt(lines, r.a, t);
        state.cursor = clampPos(lines, r.a, false);
      } else if (r.type === "line") {
        for (let l = r.l1; l <= r.l2; l++) lines[l] = caseChange(op, lines[l] ?? "");
        state.cursor = opt.visual ? { line: r.l1, col: 0 } : clampPos(lines, { line: r.l1, col: r.start.line === r.l1 ? r.start.col : 0 }, false);
        if (!opt.visual) state.cursor = clampPos(lines, { line: r.l1, col: 0 }, false);
      } else {
        for (let l = r.l1; l <= r.l2; l++) {
          const t = lines[l] ?? "";
          const end = r.toEol ? t.length : r.c2 + 1;
          lines[l] = t.slice(0, r.c1) + caseChange(op, t.slice(r.c1, end)) + t.slice(end);
        }
        state.cursor = clampPos(lines, { line: r.l1, col: r.c1 }, false);
      }
      if (nLines > REPORT) state.message = `${nLines} lines changed`;
      return {};
    }
  }
  return { error: true };
}

/** p / P. Returns false when the register is empty. */
export function put(state: VimState, reg: string | null, after: boolean, count: number): boolean {
  const r = readRegister(state, reg);
  if (!r) {
    state.message = reg && reg !== '"' ? `E353: Nothing in register ${reg}` : 'E353: Nothing in register "';
    state.messageIsError = true;
    return false;
  }
  const lines = state.lines;
  const cur = state.cursor;
  const n = Math.max(1, count);
  if (r.type === "line") {
    const block: string[] = [];
    for (let i = 0; i < n; i++) block.push(...r.text);
    const at = after ? cur.line + 1 : cur.line;
    lines.splice(at, 0, ...block);
    state.cursor = { line: at, col: firstNonBlank(lines[at] ?? "") };
    if (block.length > REPORT) state.message = `${block.length} more lines`;
    return true;
  }
  if (r.type === "block") {
    const col = after && (lines[cur.line] ?? "").length > 0 ? cur.col + 1 : cur.col;
    const width = Math.max(...r.text.map((t) => t.length));
    for (let i = 0; i < r.text.length; i++) {
      const l = cur.line + i;
      if (l >= lines.length) lines.push("");
      let t = lines[l] ?? "";
      if (t.length < col) t = t + " ".repeat(col - t.length);
      const piece = (r.text[i] ?? "").padEnd(t.length > col ? width : 0, " ");
      lines[l] = t.slice(0, col) + piece.repeat(n) + t.slice(col);
    }
    state.cursor = { line: cur.line, col };
    return true;
  }
  // charwise
  let text = r.text;
  if (n > 1) {
    const joined = r.text.join("\n").repeat(n);
    text = joined.split("\n");
  }
  const line = lines[cur.line] ?? "";
  const col = after && line.length > 0 ? cur.col + 1 : cur.col;
  const end = insertAt(lines, { line: cur.line, col }, text);
  if (text.length === 1) state.cursor = { line: cur.line, col: Math.max(col, end.col - 1) };
  else state.cursor = { line: cur.line, col };
  return true;
}

/** J / gJ on count lines (minimum 2). Returns false if there is nothing to join. */
export function joinLinesCmd(state: VimState, startLine: number, count: number, spaces: boolean): boolean {
  const lines = state.lines;
  const n = Math.max(2, count);
  if (startLine >= lines.length - 1) return false;
  const last = Math.min(lines.length - 1, startLine + n - 1);
  let cur = lines[startLine] ?? "";
  let col = 0;
  for (let l = startLine + 1; l <= last; l++) {
    let next = lines[l] ?? "";
    if (spaces) {
      // Vim do_join: drop leading white of the next line; add one space unless the next line is
      // empty or starts with ")", or the current line is empty or ends in white space.
      next = next.replace(/^[ \t]+/, "");
      col = cur.length;
      if (next.length > 0 && cur.length > 0 && !/[ \t]$/.test(cur) && next[0] !== ")") cur = cur + " " + next;
      else cur = cur + next;
    } else {
      col = cur.length;
      cur = cur + next;
    }
  }
  lines.splice(startLine, last - startLine + 1, cur);
  state.cursor = { line: startLine, col: Math.max(0, Math.min(col, cur.length - 1)) };
  return true;
}

// ───────────── comments (gc, Neovim 0.10+ built-in, which LazyVim uses) ─────────────

/** Comment prefix and suffix for a file, from its extension ("// " when unknown). */
export function commentParts(filename: string): [string, string] {
  const ext = (filename.split(".").pop() ?? "").toLowerCase();
  if (["py", "sh", "bash", "zsh", "fish", "rb", "yaml", "yml", "toml", "conf", "r", "pl", "ex", "exs", "nix", "env"].includes(ext)) return ["# ", ""];
  if (["lua", "sql", "hs"].includes(ext)) return ["-- ", ""];
  if (["html", "xml", "md", "vue", "svg"].includes(ext)) return ["<!-- ", " -->"];
  if (ext === "css") return ["/* ", " */"];
  if (ext === "vim") return ["\" ", ""];
  return ["// ", ""];
}

/**
 * Toggle comments on lines l1..l2 like Neovim's gc: if every non-blank line is already commented,
 * uncomment them; otherwise comment them all at the smallest indent. Blank lines are left alone.
 */
export function toggleComment(lines: string[], l1: number, l2: number, filename: string): void {
  const [pre, post] = commentParts(filename);
  const preT = pre.trim(), postT = post.trim();
  const idx: number[] = [];
  for (let l = l1; l <= l2; l++) if ((lines[l] ?? "").trim()) idx.push(l);
  if (!idx.length) return;
  const commented = (t: string) => { const s = t.trim(); return s.startsWith(preT) && (!postT || s.endsWith(postT)); };
  if (idx.every((l) => commented(lines[l]!))) {
    for (const l of idx) {
      const t = lines[l]!;
      const ind = indentLen(t);
      let rest = t.slice(ind + preT.length);
      if (rest.startsWith(" ")) rest = rest.slice(1);
      if (postT) { rest = rest.trimEnd(); rest = rest.slice(0, rest.length - postT.length); if (rest.endsWith(" ")) rest = rest.slice(0, -1); }
      lines[l] = t.slice(0, ind) + rest;
    }
    return;
  }
  const ind = Math.min(...idx.map((l) => indentLen(lines[l]!)));
  for (const l of idx) { const t = lines[l]!; lines[l] = t.slice(0, ind) + pre + t.slice(ind) + post; }
}

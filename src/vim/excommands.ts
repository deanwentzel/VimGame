// Command-line (":") commands. File commands are simulated: they emit events and update the
// modified flag, with Vim/Neovim's messages.

import type { VimEvent, VimState } from "../types";
import { firstNonBlank, clampPos } from "./buffer";
import { snapshot, dropIfUnchanged, linesEqual } from "./undo";
import { writeRegister } from "./registers";
import { buildRegex, matchesInLine } from "./search";
import { shiftLine } from "./operators";
import { colFor } from "./motions";
import { joinLinesCmd } from "./operators";

interface ExCtx { state: VimState; events: VimEvent[] }

function err(ctx: ExCtx, msg: string): void {
  ctx.state.message = msg;
  ctx.state.messageIsError = true;
}

function bytes(lines: string[]): number {
  return lines.reduce((n, l) => n + new TextEncoder().encode(l).length + 1, 0);
}

function writtenMsg(state: VimState): string {
  return `"${state.filename}" ${state.lines.length}L, ${bytes(state.lines)}B written`;
}

// ───────────── ranges ─────────────

interface Addr { line: number; i: number }

function parseAddress(state: VimState, s: string, i: number): Addr | null | "error" {
  let line: number | null = null;
  const c = s[i];
  if (c === undefined) return null;
  if (/[0-9]/.test(c)) {
    let j = i;
    while (/[0-9]/.test(s[j] ?? "")) j++;
    line = parseInt(s.slice(i, j), 10) - 1;
    i = j;
  } else if (c === ".") { line = state.cursor.line; i++; }
  else if (c === "$") { line = state.lines.length - 1; i++; }
  else if (c === "'") {
    const m = s[i + 1];
    const v = state.lastVisual;
    if ((m === "<" || m === ">") && v) {
      const a = Math.min(v.start.line, v.end.line);
      const b = Math.max(v.start.line, v.end.line);
      line = m === "<" ? a : b;
      i += 2;
    } else return "error";
  } else if (c === "/" || c === "?") {
    const end = s.indexOf(c, i + 1);
    const pat = s.slice(i + 1, end < 0 ? s.length : end);
    i = end < 0 ? s.length : end + 1;
    const { re } = buildRegex(state, pat || state.lastSearch?.pattern || "");
    if (!re) return "error";
    const n = state.lines.length;
    const fwd = c === "/";
    for (let step = 1; step <= n; step++) {
      const l = fwd ? (state.cursor.line + step) % n : ((state.cursor.line - step) % n + n) % n;
      re.lastIndex = 0;
      if (re.test(state.lines[l] ?? "")) { line = l; break; }
    }
    if (line === null) return "error";
  }
  // offsets
  for (;;) {
    const o = s[i];
    if (o !== "+" && o !== "-") break;
    let j = i + 1;
    while (/[0-9]/.test(s[j] ?? "")) j++;
    const n = j > i + 1 ? parseInt(s.slice(i + 1, j), 10) : 1;
    if (line === null) line = state.cursor.line;
    line += o === "+" ? n : -n;
    i = j;
  }
  if (line === null) return null;
  return { line, i };
}

interface Range { l1: number; l2: number; given: number; i: number }

function parseRange(state: VimState, s: string): Range | "error" {
  let i = 0;
  while (s[i] === " " || s[i] === ":") i++;
  if (s[i] === "%") return { l1: 0, l2: state.lines.length - 1, given: 2, i: i + 1 };
  const a = parseAddress(state, s, i);
  if (a === "error") return "error";
  if (a === null) return { l1: state.cursor.line, l2: state.cursor.line, given: 0, i };
  i = a.i;
  if (s[i] === "," || s[i] === ";") {
    i++;
    const b = parseAddress(state, s, i);
    if (b === "error") return "error";
    if (b === null) return { l1: a.line, l2: a.line, given: 1, i };
    return { l1: a.line, l2: b.line, given: 2, i: b.i };
  }
  return { l1: a.line, l2: a.line, given: 1, i };
}

// ───────────── command table ─────────────

const COMMANDS: [string, number][] = [
  ["write", 1], ["wall", 2], ["wqall", 3], ["wq", 2], ["xit", 1], ["exit", 3], ["xall", 2], ["update", 2],
  ["quit", 1], ["qall", 2], ["quitall", 5], ["edit", 1], ["substitute", 1], ["delete", 1], ["yank", 1],
  ["move", 1], ["copy", 2], ["t", 1], ["join", 1], ["nohlsearch", 3], ["set", 2], ["undo", 1], ["redo", 3],
  ["global", 1], ["vglobal", 1], ["normal", 4], ["put", 2], ["registers", 3], ["display", 2], ["marks", 4],
];

function resolveCommand(name: string): string | null {
  for (const [full, min] of COMMANDS) {
    if (name.length >= min && full.startsWith(name)) return full;
  }
  return null;
}

export function executeEx(state: VimState, input: string, helpers: { undo: (n: number) => void; redo: (n: number) => void }): VimEvent[] {
  const ctx: ExCtx = { state, events: [] };
  state.message = "";
  state.messageIsError = false;
  const raw = input.trim();
  if (raw === "") return ctx.events;
  const range = parseRange(state, raw);
  if (range === "error") { err(ctx, "E20: Mark not set"); return ctx.events; }
  const n = state.lines.length;
  if (range.l1 < 0 || range.l2 >= n || range.l1 > n - 1) {
    if (range.given) { err(ctx, "E16: Invalid range"); return ctx.events; }
  }
  if (range.l1 > range.l2) { const t = range.l1; range.l1 = range.l2; range.l2 = t; }
  let rest = raw.slice(range.i).trimStart();

  // just a line number: jump
  if (rest === "") {
    const line = Math.max(0, Math.min(n - 1, range.l2));
    state.cursor = { line, col: colFor(state.lines[line] ?? "", state.desiredCol, false) };
    return ctx.events;
  }

  // shift commands :> :<
  if (rest[0] === ">" || rest[0] === "<") {
    const ch = rest[0];
    let amount = 0;
    while (rest[amount] === ch) amount++;
    snapshot(state);
    for (let l = range.l1; l <= range.l2; l++) state.lines[l] = shiftLine(state, state.lines[l] ?? "", amount, ch === ">");
    state.cursor = { line: range.l2, col: firstNonBlank(state.lines[range.l2] ?? "") };
    finishChange(state);
    return ctx.events;
  }
  if (rest[0] === "&") {
    const keepFlags = rest[1] === "&";
    const ls = state.lastSubstitute;
    if (!ls) { err(ctx, "E35: No previous regular expression"); return ctx.events; }
    substitute(ctx, range, ls.pattern, ls.replacement, keepFlags ? ls.flags : rest.slice(1));
    return ctx.events;
  }

  const m = /^([a-zA-Z]+)(!?)\s*(.*)$/.exec(rest);
  if (!m) {
    // ":s/..." with a non-letter right after "s" is caught above; anything else is unknown
    err(ctx, `E492: Not an editor command: ${raw}`);
    return ctx.events;
  }
  let name = m[1]!;
  let bang = m[2] === "!";
  let arg = m[3] ?? "";
  // ":s" followed directly by a delimiter, e.g. ":s/a/b/", ":%s#a#b#g"
  const sm = /^(s|substitute)([^a-zA-Z0-9\s"|\\].*)$/.exec(rest);
  if (sm) { name = "s"; bang = false; arg = sm[2]!; }
  // ":t." / ":co$" / ":m0" (argument directly after the name)
  const tm = /^(t|co|copy|m|move|d|delete|y|yank)([0-9.$'+\-].*)?$/.exec(rest);
  if (tm && !sm) { name = tm[1]!; arg = (tm[2] ?? "").trim(); }
  const cmd = name === "s" ? "substitute" : resolveCommand(name);
  if (!cmd) { err(ctx, `E492: Not an editor command: ${raw}`); return ctx.events; }

  switch (cmd) {
    case "write": case "update": {
      if (cmd === "write" || state.modified) {
        state.savedLines = [...state.lines];
        state.modified = false;
        ctx.events.push({ type: "write" });
        state.message = writtenMsg(state);
      }
      return ctx.events;
    }
    case "wall": {
      state.savedLines = [...state.lines];
      state.modified = false;
      ctx.events.push({ type: "write", all: true });
      state.message = writtenMsg(state);
      return ctx.events;
    }
    case "wq": case "xit": case "exit": case "wqall": case "xall": {
      const all = cmd === "wqall" || cmd === "xall";
      if (cmd === "wq" || cmd === "wqall" || state.modified) {
        state.savedLines = [...state.lines];
        state.modified = false;
        ctx.events.push({ type: "write", all });
        state.message = writtenMsg(state);
      }
      ctx.events.push({ type: "quit", force: false, all });
      return ctx.events;
    }
    case "quit": case "qall": case "quitall": {
      const all = cmd !== "quit";
      if (state.modified && !bang) {
        err(ctx, all ? `E37: No write since last change (add ! to override)` : "E37: No write since last change (add ! to override)");
        return ctx.events;
      }
      ctx.events.push({ type: "quit", force: bang, all });
      return ctx.events;
    }
    case "edit": {
      if (arg) { err(ctx, "Opening other files is not simulated here"); return ctx.events; }
      if (!bang && state.modified) { err(ctx, "E37: No write since last change (add ! to override)"); return ctx.events; }
      snapshot(state);
      state.lines = [...state.savedLines];
      state.cursor = clampPos(state.lines, state.cursor, false);
      finishChange(state);
      state.modified = false;
      state.message = `"${state.filename}" ${state.lines.length}L, ${bytes(state.lines)}B`;
      ctx.events.push({ type: "revert" });
      return ctx.events;
    }
    case "substitute": {
      parseAndSubstitute(ctx, range, arg);
      return ctx.events;
    }
    case "delete": case "yank": {
      let reg: string | null = null;
      let a = arg.trim();
      if (/^[a-zA-Z"_]/.test(a) && !/^[0-9]/.test(a)) { reg = a[0]!; a = a.slice(1).trim(); }
      let l1 = range.l1, l2 = range.l2;
      if (/^[0-9]+$/.test(a)) { const c = parseInt(a, 10); l1 = l2; l2 = Math.min(n - 1, l1 + c - 1); }
      const text = state.lines.slice(l1, l2 + 1);
      if (cmd === "yank") {
        writeRegister(state, reg, text, "line", "yank");
        if (text.length > 2) state.message = `${text.length} lines yanked`;
        return ctx.events;
      }
      snapshot(state);
      writeRegister(state, reg, text, "line", "delete");
      state.lines.splice(l1, l2 - l1 + 1);
      if (state.lines.length === 0) state.lines.push("");
      const line = Math.min(l1, state.lines.length - 1);
      state.cursor = { line, col: colFor(state.lines[line] ?? "", state.desiredCol, false) };
      if (text.length > 2) state.message = `${text.length} fewer lines`;
      finishChange(state);
      return ctx.events;
    }
    case "move": case "copy": case "t": {
      const dest = parseAddress(state, arg.trim() || ".", 0);
      if (dest === null || dest === "error" || dest.line < -1 || dest.line >= n) { err(ctx, "E14: Invalid address"); return ctx.events; }
      const d = dest.line; // insert after line d (-1 = before first line)
      const block = state.lines.slice(range.l1, range.l2 + 1);
      if (cmd === "move") {
        if (d >= range.l1 && d < range.l2) { err(ctx, "E134: Cannot move a range of lines into itself"); return ctx.events; }
        snapshot(state);
        state.lines.splice(range.l1, block.length);
        const at = d >= range.l2 ? d - block.length + 1 : d + 1;
        state.lines.splice(at, 0, ...block);
        const last = at + block.length - 1;
        state.cursor = { line: last, col: firstNonBlank(state.lines[last] ?? "") };
        state.message = block.length > 2 ? `${block.length} lines moved` : "";
      } else {
        snapshot(state);
        state.lines.splice(d + 1, 0, ...block);
        const last = d + block.length;
        state.cursor = { line: last, col: firstNonBlank(state.lines[last] ?? "") };
        if (block.length > 2) state.message = `${block.length} more lines`;
      }
      finishChange(state);
      return ctx.events;
    }
    case "join": {
      snapshot(state);
      const count = range.given === 2 ? range.l2 - range.l1 + 1 : 2;
      joinLinesCmd(state, range.l1, count, !bang);
      finishChange(state);
      return ctx.events;
    }
    case "nohlsearch":
      state.searchHighlight = false;
      return ctx.events;
    case "set":
      setOptions(ctx, arg);
      return ctx.events;
    case "undo": helpers.undo(1); return ctx.events;
    case "redo": helpers.redo(1); return ctx.events;
    case "global": case "vglobal": case "normal": case "put": case "registers": case "display": case "marks":
      err(ctx, `:${cmd} is not simulated yet`);
      return ctx.events;
  }
  err(ctx, `E492: Not an editor command: ${raw}`);
  return ctx.events;
}

function finishChange(state: VimState): void {
  dropIfUnchanged(state);
  state.modified = !linesEqual(state.lines, state.savedLines);
}

// ───────────── :set ─────────────

const OPTION_ALIASES: Record<string, string> = {
  ic: "ignorecase", ignorecase: "ignorecase", scs: "smartcase", smartcase: "smartcase",
  hls: "hlsearch", hlsearch: "hlsearch", nu: "number", number: "number",
  rnu: "relativenumber", relativenumber: "relativenumber", et: "expandtab", expandtab: "expandtab",
  ts: "tabstop", tabstop: "tabstop", sw: "shiftwidth", shiftwidth: "shiftwidth",
  ws: "wrapscan", wrapscan: "wrapscan", ai: "autoindent", autoindent: "autoindent",
  si: "smartindent", smartindent: "smartindent", sr: "shiftround", shiftround: "shiftround",
};

function setOptions(ctx: ExCtx, arg: string): void {
  const opts = ctx.state.options as unknown as Record<string, boolean | number | string>;
  if (!arg.trim()) { ctx.state.message = ""; return; }
  for (const part of arg.trim().split(/\s+/)) {
    const m = /^(no|inv)?([a-z]+)(!|\?|=(\d+))?$/.exec(part);
    if (!m) { err(ctx, `E518: Unknown option: ${part}`); return; }
    const name = OPTION_ALIASES[m[2]!];
    if (!name) { err(ctx, `E518: Unknown option: ${m[2]}`); return; }
    const cur = opts[name];
    if (m[3] === "?") { ctx.state.message = typeof cur === "boolean" ? (cur ? `  ${name}` : `no${name}`) : `  ${name}=${cur}`; continue; }
    if (typeof cur === "number") {
      if (m[4] === undefined) { ctx.state.message = `  ${name}=${cur}`; continue; }
      const v = parseInt(m[4], 10);
      if (v <= 0) { err(ctx, "E487: Argument must be positive"); return; }
      opts[name] = v;
      continue;
    }
    if (m[4] !== undefined) { err(ctx, `E474: Invalid argument: ${part}`); return; }
    if (m[1] === "no") opts[name] = false;
    else if (m[1] === "inv" || m[3] === "!") opts[name] = !cur;
    else opts[name] = true;
    if (name === "hlsearch" && !opts[name]) ctx.state.searchHighlight = false;
  }
}

// ───────────── :substitute ─────────────

function splitSub(arg: string): { pat: string; rep: string | null; flags: string } | null {
  const delim = arg[0];
  if (!delim) return null;
  const parts: string[] = [];
  let cur = "";
  let i = 1;
  while (i < arg.length && parts.length < 2) {
    const c = arg[i]!;
    if (c === "\\" && i + 1 < arg.length) {
      if (arg[i + 1] === delim) cur += delim; else cur += c + arg[i + 1];
      i += 2;
      continue;
    }
    if (c === delim) { parts.push(cur); cur = ""; i++; continue; }
    cur += c;
    i++;
  }
  if (parts.length === 0) return { pat: cur, rep: null, flags: "" };
  if (parts.length === 1) return { pat: parts[0]!, rep: cur, flags: "" };
  return { pat: parts[0]!, rep: parts[1]!, flags: arg.slice(i).trim() };
}

function parseAndSubstitute(ctx: ExCtx, range: Range, arg: string): void {
  const state = ctx.state;
  if (!arg || /^[&cegiInp# 0-9]*$/.test(arg)) {
    // ":s" or ":s g" repeats the last substitute
    const ls = state.lastSubstitute;
    if (!ls) { err(ctx, "E35: No previous regular expression"); return; }
    const f = arg.replace(/\s/g, "");
    substitute(ctx, range, ls.pattern, ls.replacement, f.startsWith("&") ? ls.flags + f.slice(1) : f);
    return;
  }
  const p = splitSub(arg);
  if (!p) { err(ctx, "E486: Pattern not found"); return; }
  let pat = p.pat;
  if (pat === "") {
    if (!state.lastSearch) { err(ctx, "E35: No previous regular expression"); return; }
    pat = state.lastSearch.pattern;
  }
  substitute(ctx, range, pat, p.rep ?? "", p.flags);
}

function expandReplacement(rep: string, m: RegExpExecArray, prevRep: string): string {
  let out = "";
  let oneCase: "u" | "l" | null = null;
  let allCase: "U" | "L" | null = null;
  const emit = (s: string) => {
    for (const ch of s) {
      let c = ch;
      if (allCase === "U") c = c.toUpperCase();
      else if (allCase === "L") c = c.toLowerCase();
      if (oneCase) { c = oneCase === "u" ? c.toUpperCase() : c.toLowerCase(); oneCase = null; }
      out += c;
    }
  };
  for (let i = 0; i < rep.length; i++) {
    const c = rep[i]!;
    if (c === "\\" && i + 1 < rep.length) {
      const n = rep[++i]!;
      if (/[0-9]/.test(n)) emit(m[parseInt(n, 10)] ?? "");
      else if (n === "r" || n === "n") out += "\n";
      else if (n === "t") out += "\t";
      else if (n === "&") emit("&");
      else if (n === "u" || n === "l") oneCase = n;
      else if (n === "U" || n === "L") allCase = n;
      else if (n === "e" || n === "E") allCase = null;
      else emit(n);
      continue;
    }
    if (c === "&") { emit(m[0]); continue; }
    if (c === "~") { emit(prevRep); continue; }
    emit(c);
  }
  return out;
}

function substitute(ctx: ExCtx, range: Range, pattern: string, rep: string, flagsIn: string): void {
  const state = ctx.state;
  let flags = flagsIn.replace(/\s+\d+$/, "");
  const countM = /(\d+)\s*$/.exec(flagsIn);
  let l1 = range.l1, l2 = range.l2;
  if (countM) { l1 = range.l2; l2 = Math.min(state.lines.length - 1, l1 + parseInt(countM[1]!, 10) - 1); flags = flags.replace(/\d+/, ""); }
  if (flags.includes("c")) { err(ctx, "Confirm flag not simulated yet"); return; }
  const global = flags.includes("g");
  const countOnly = flags.includes("n");
  const noErr = flags.includes("e");
  const saved = { ...state.options };
  if (flags.includes("i")) { state.options.ignorecase = true; state.options.smartcase = false; }
  if (flags.includes("I")) state.options.ignorecase = false;
  const { re, error } = buildRegex(state, pattern);
  state.options.ignorecase = saved.ignorecase;
  state.options.smartcase = saved.smartcase;
  const prevRep = state.lastSubstitute?.replacement ?? "";
  const realRep = rep.replace(/(^|[^\\])~/g, (_s, a: string) => a + prevRep.replace(/\\/g, "\\\\"));
  state.lastSubstitute = { pattern, replacement: realRep, flags: flags.replace(/[&]/g, "") };
  state.lastSearch = { pattern, forward: state.lastSearch?.forward ?? true };
  state.registers["/"] = { text: [pattern], type: "char" };
  state.searchHighlight = state.options.hlsearch;
  if (!re) { if (!noErr) err(ctx, error ?? `E486: Pattern not found: ${pattern}`); return; }

  let subs = 0;
  let linesChanged = 0;
  let lastLine = -1;
  const newLines: string[] = [];
  const out = state.lines;
  const result: string[] = out.slice(0, l1);
  for (let l = l1; l <= l2; l++) {
    const text = out[l] ?? "";
    re.lastIndex = 0;
    let res = "";
    let idx = 0;
    let any = false;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      any = true;
      subs++;
      res += text.slice(idx, m.index) + expandReplacement(realRep, m, prevRep);
      idx = m.index + m[0].length;
      if (m[0].length === 0) { if (m.index < text.length) res += text[m.index]; idx = m.index + 1; re.lastIndex = m.index + 1; }
      if (!global) break;
    }
    if (any) {
      linesChanged++;
      res += text.slice(idx);
      const split = res.split("\n");
      result.push(...split);
      lastLine = result.length - 1;
    } else {
      result.push(text);
    }
  }
  result.push(...out.slice(l2 + 1));
  void newLines;
  if (subs === 0) {
    if (!noErr) err(ctx, `E486: Pattern not found: ${pattern}`);
    return;
  }
  if (countOnly) {
    state.message = `${subs} match${subs === 1 ? "" : "es"} on ${linesChanged} line${linesChanged === 1 ? "" : "s"}`;
    return;
  }
  snapshot(state);
  state.lines = result;
  state.cursor = { line: lastLine, col: firstNonBlank(state.lines[lastLine] ?? "") };
  state.desiredCol = state.cursor.col;
  if (subs > 2) state.message = `${subs} substitution${subs === 1 ? "" : "s"} on ${linesChanged} line${linesChanged === 1 ? "" : "s"}`;
  finishChange(state);
}

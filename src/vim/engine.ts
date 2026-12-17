// The fake-Vim core. Pure: no DOM. `handleKey(state, key)` mutates the state and returns events.
//
// Normal/visual/operator-pending input is accumulated in `state.keybuf` and re-parsed on every key
// (see parseNormal). A complete command is executed; an invalid one is cancelled with a bell.

import type { NormalCmd, Pos, VimEvent, VimOptions, VimState, LastChange } from "../types";
import { tokenize, untokenize } from "./keys";
import {
  clampPos, cmpPos, firstNonBlank, inclusiveToExclusive, inIndent, insertAt, deleteBetween,
  indentLen, isWordChar, isLineWhite, textBetween,
} from "./buffer";
import { doMotion, motionLen, colFor, type MotionResult } from "./motions";
import { objectLen, textObject, type ObjRange } from "./textobjects";
import { deleteSurround, replaceSurround } from "./surround";
import { applyOperator, put, joinLinesCmd, shiftLine, type OpRange } from "./operators";
import { isValidRegister, writeRegister } from "./registers";
import { snapshot, dropIfUnchanged, linesEqual, undo, redo } from "./undo";
import { executeEx } from "./excommands";
import { searchPattern } from "./search";
import { pairInsert, pairBackspace, enterBetweenPair } from "./autopairs";
import { defaultOptions } from "./profile";

// ───────────────────────── state ─────────────────────────

export function createState(text: string, opts: Partial<VimOptions> = {}, cursor: [number, number] = [0, 0], filename = "practice.txt"): VimState {
  const options = { ...defaultOptions(opts.profile ?? "lazyvim"), ...opts };
  const lines = text.split("\n");
  const state: VimState = {
    lines,
    cursor: { line: 0, col: 0 },
    desiredCol: 0,
    mode: "normal",
    insertOneShot: false,
    visualStart: null,
    lastVisual: null,
    keybuf: [],
    pending: "",
    registers: {},
    undoStack: [],
    redoStack: [],
    lastChange: null,
    lastFind: null,
    lastSearch: null,
    lastSubstitute: null,
    searchHighlight: false,
    commandLine: "",
    commandType: null,
    commandPendingCmd: null,
    message: "",
    messageIsError: false,
    modified: false,
    savedLines: [...lines],
    filename,
    options,
    topLine: 0,
    viewHeight: 20,
    insert: null,
    replaced: [],
  };
  state.cursor = clampPos(lines, { line: cursor[0], col: cursor[1] }, false);
  state.desiredCol = state.cursor.col;
  return state;
}

export function cloneState(s: VimState): VimState {
  return structuredClone(s);
}

function stopRecording(state: VimState): void {
  const reg = state.recording!;
  const keys = untokenize(state.recordBuf ?? []).replace(/q$/, "");
  const name = reg.toLowerCase();
  const old = reg !== name ? state.registers[name]?.text.join("\n") ?? "" : "";
  state.registers[name] = { text: [old + keys], type: "char" };
  state.recording = null;
  state.recordBuf = [];
  state.message = "";
}

/** @a: feed the register's keys `count` times. A key that fails (bell) stops the whole macro, like Vim. */
function runMacro(state: VimState, reg: string, count: number, events: VimEvent[]): void {
  const r = state.registers[reg];
  if (!r) { setError(state, `E35: No register ${reg}`); bell(state, events); return; }
  state.lastMacro = reg;
  if (macroDepth >= MACRO_MAX_DEPTH) { macroAbort = true; return; }
  const toks = tokenize(r.text.join("\n"));
  if (macroDepth === 0) { macroAbort = false; macroKeys = 0; }
  macroDepth++;
  try {
    for (let n = 0; n < count && !macroAbort; n++) {
      for (const t of toks) {
        if (macroAbort || ++macroKeys > MACRO_MAX_KEYS) { macroAbort = true; break; }
        const ev = handleKey(state, t);
        events.push(...ev);
        if (ev.some((e) => e.type === "bell")) macroAbort = true;
      }
    }
  } finally {
    macroDepth--;
    if (macroDepth === 0) macroAbort = false;
  }
}

/** Feed a key string like "ci\"world<Esc>". */
export function feedKeys(state: VimState, keys: string): VimEvent[] {
  const events: VimEvent[] = [];
  for (const k of tokenize(keys)) events.push(...handleKey(state, k));
  return events;
}

let repeating = 0; // > 0 while replaying '.'
let macroDepth = 0; // > 0 while running a macro
let macroAbort = false; // set by a failing key: Vim stops the whole macro there
const MACRO_MAX_DEPTH = 50, MACRO_MAX_KEYS = 20000;
let macroKeys = 0;

export function handleKey(state: VimState, key: string): VimEvent[] {
  const events: VimEvent[] = [];
  if (state.recording && macroDepth === 0) (state.recordBuf ??= []).push(key);
  try {
    switch (state.mode) {
      case "insert": insertKey(state, key, events); break;
      case "replace": replaceKey(state, key, events); break;
      case "command": cmdlineKey(state, key, events); break;
      default: normalKey(state, key, events); break;
    }
  } catch (e) {
    // Never crash on input: cancel whatever was pending.
    state.keybuf = [];
    state.pending = "";
    if (state.mode === "operator-pending") state.mode = "normal";
    state.message = "Internal error: " + (e instanceof Error ? e.message : String(e));
    state.messageIsError = true;
    events.push({ type: "bell" });
  }
  ensureVisible(state);
  return events;
}

function ensureVisible(state: VimState): void {
  const so = state.options.profile === "lazyvim" ? 4 : 0;
  const h = Math.max(1, state.viewHeight);
  const margin = Math.min(so, Math.floor((h - 1) / 2));
  const l = state.cursor.line;
  if (l < state.topLine + margin) state.topLine = Math.max(0, l - margin);
  if (l > state.topLine + h - 1 - margin) state.topLine = l - h + 1 + margin;
  const maxTop = Math.max(0, state.lines.length - h + margin);
  if (state.topLine > maxTop) state.topLine = Math.max(0, Math.min(state.topLine, maxTop));
}

const isVisual = (m: string): m is "visual" | "visual-line" | "visual-block" =>
  m === "visual" || m === "visual-line" || m === "visual-block";

function beginChange(state: VimState): void {
  if (state.insert || repeating) return;
  snapshot(state);
}

function finishChange(state: VimState): void {
  if (!state.insert && !repeating) dropIfUnchanged(state);
  state.modified = !linesEqual(state.lines, state.savedLines);
}

function clampNormal(state: VimState): void {
  if (state.lines.length === 0) state.lines.push("");
  state.cursor = clampPos(state.lines, state.cursor, false);
}

function bell(state: VimState, events: VimEvent[]): void {
  events.push({ type: "bell" });
  void state;
}

function setError(state: VimState, msg: string): void {
  state.message = msg;
  state.messageIsError = true;
}

// ───────────────────────── parsing ─────────────────────────

type ParseKind = "motion" | "object" | "op-motion" | "op-object" | "op-line" | "op-search" | "action" | "visual-op";
type Parsed =
  | { status: "incomplete"; opPending: boolean }
  | { status: "invalid"; silent: boolean }
  | { status: "ok"; cmd: NormalCmd; kind: ParseKind };

function readCount(keys: string[], i: number): { n: number; i: number } {
  let j = i;
  if (keys[j] === "0") return { n: 0, i };
  while (j < keys.length && /^[0-9]$/.test(keys[j]!)) j++;
  return { n: j > i ? parseInt(keys.slice(i, j).join(""), 10) : 0, i: j };
}

const NORMAL_ACTIONS = new Set([
  "i", "a", "I", "A", "o", "O", "R", "v", "V", "<C-v>", "x", "X", "D", "C", "Y", "s", "S", "p", "P",
  "~", "J", "u", "<C-r>", ".", ":", "/", "?", "<Esc>", "<C-c>", "<C-s>", "<C-a>", "<C-x>", "U", "&",
  "<Del>", "<C-o>", "<C-i>", "<Tab>", "<C-^>", "<C-g>", "<C-l>", "H", "L", "<Insert>",
]);
const VISUAL_ACTIONS = new Set([
  "o", "O", "I", "A", "x", "X", "D", "C", "S", "R", "Y", "J", "~", "u", "U", "p", "P", ":", "<Esc>",
  "<C-c>", "v", "V", "<C-v>", "s", "<Del>", "<C-s>", "/", "?",
]);

function parseNormal(keys: string[], visual: boolean, profile: string): Parsed {
  const inc = (opPending: boolean): Parsed => ({ status: "incomplete", opPending });
  const invalid = (silent = false): Parsed => ({ status: "invalid", silent });
  let i = 0;
  let reg: string | null = null;
  if (keys[0] === '"') {
    if (keys.length < 2) return inc(false);
    reg = keys[1]!;
    if (!isValidRegister(reg)) return invalid();
    i = 2;
  }
  const c1 = readCount(keys, i);
  i = c1.i;
  if (i >= keys.length) return inc(false);
  const k = keys[i]!;
  if (k === "<Esc>" && (i > 0)) return invalid(true);
  let op: string | null = null;
  if (k === "d" || k === "c" || k === "y" || k === ">" || k === "<") { op = k; i++; }
  else if (k === "g") {
    const n = keys[i + 1];
    if (n === undefined) return inc(false);
    if (n === "~" || n === "u" || n === "U" || n === "c") { op = "g" + n; i += 2; }
    else if (n === "s" && profile === "lazyvim") return parseSurround(keys, i + 2, reg, c1.n, visual);
  }
  const allowHL = profile === "neovim";
  if (op && visual) return { status: "ok", cmd: { reg, count: c1.n, op, keys: [] }, kind: "visual-op" };
  if (op) {
    const c2 = readCount(keys, i);
    i = c2.i;
    const count = c1.n && c2.n ? c1.n * c2.n : c1.n || c2.n;
    if (i >= keys.length) return inc(true);
    const k2 = keys[i]!;
    if (k2 === "<Esc>" || k2 === "<C-c>") return invalid(true);
    const cmd = (ks: string[]): NormalCmd => ({ reg, count, op, keys: ks });
    if (op.length === 1 && k2 === op) return { status: "ok", cmd: cmd([op]), kind: "op-line" };
    if (op.length === 2) {
      if (k2 === op[1]) return { status: "ok", cmd: cmd([op]), kind: "op-line" };
      if (k2 === "g") {
        const k3 = keys[i + 1];
        if (k3 === undefined) return inc(true);
        if (k3 === op[1]) return { status: "ok", cmd: cmd([op]), kind: "op-line" };
      }
    }
    if (k2 === "i" || k2 === "a") {
      const l = objectLen(keys, i);
      if (l === "incomplete") return inc(true);
      if (l === "invalid") return invalid();
      return { status: "ok", cmd: cmd(keys.slice(i, i + l)), kind: "op-object" };
    }
    if (k2 === "/" || k2 === "?") return { status: "ok", cmd: cmd([k2]), kind: "op-search" };
    const l = motionLen(keys, i, allowHL);
    if (l === "incomplete") return inc(true);
    if (l === "invalid") return invalid();
    return { status: "ok", cmd: cmd(keys.slice(i, i + l)), kind: "op-motion" };
  }
  const cmd = (ks: string[]): NormalCmd => ({ reg, count: c1.n, op: null, keys: ks });
  if (visual && (k === "i" || k === "a")) {
    const l = objectLen(keys, i);
    if (l === "incomplete") return inc(false);
    if (l === "invalid") return invalid();
    return { status: "ok", cmd: cmd(keys.slice(i, i + l)), kind: "object" };
  }
  if (k === "g") {
    const n = keys[i + 1];
    if (n === undefined) return inc(false);
    if (n === "J" || n === "v" || n === "i" || n === "p" || n === "P" || n === "I") {
      return { status: "ok", cmd: cmd([k, n]), kind: visual && n !== "v" && n !== "J" ? "action" : "action" };
    }
  }
  const ml = motionLen(keys, i, allowHL);
  if (typeof ml === "number") return { status: "ok", cmd: cmd(keys.slice(i, i + ml)), kind: "motion" };
  if (ml === "incomplete") return inc(false);
  // multi-key actions
  if (k === "r" || k === "q" || k === "@" || k === "m" || k === "'" || k === "`" || k === "Z" || k === "z") {
    const n = keys[i + 1];
    if (n === undefined) return inc(false);
    if (n === "<Esc>" || n === "<C-c>") return invalid(true);
    if (k === "Z" && n !== "Z" && n !== "Q") return invalid();
    if (k === "z" && !["z", "t", "b", ".", "-", "<CR>"].includes(n)) return invalid();
    return { status: "ok", cmd: cmd([k, n]), kind: "action" };
  }
  const actions = visual ? VISUAL_ACTIONS : NORMAL_ACTIONS;
  if (actions.has(k)) return { status: "ok", cmd: cmd([k]), kind: "action" };
  return invalid();
}

/** mini.surround: gsa{motion}{char} (Visual: gsa{char}), gsd{char}, gsr{old}{new}. */
function parseSurround(keys: string[], i: number, reg: string | null, count: number, visual: boolean): Parsed {
  const m = keys[i];
  if (m === undefined) return { status: "incomplete", opPending: false };
  const esc = (k: string | undefined) => k === "<Esc>" || k === "<C-c>";
  if (m === "d" || m === "r") {
    const need = m === "d" ? 1 : 2;
    const chars = keys.slice(i + 1, i + 1 + need);
    if (chars.some(esc)) return { status: "invalid", silent: true };
    if (chars.length < need) return { status: "incomplete", opPending: true };
    return { status: "ok", cmd: { reg, count, op: null, keys: ["gs" + m, ...chars] }, kind: "action" };
  }
  if (m !== "a") return { status: "invalid", silent: false };
  if (visual) {
    const ch = keys[i + 1];
    if (ch === undefined) return { status: "incomplete", opPending: false };
    if (esc(ch)) return { status: "invalid", silent: true };
    return { status: "ok", cmd: { reg, count, op: "gsa" + ch, keys: [] }, kind: "visual-op" };
  }
  const c2 = readCount(keys, i + 1);
  let j = c2.i;
  const total = count && c2.n ? count * c2.n : count || c2.n;
  if (j >= keys.length) return { status: "incomplete", opPending: true };
  if (esc(keys[j])) return { status: "invalid", silent: true };
  let l: number | "incomplete" | "invalid";
  let kind: ParseKind;
  if (keys[j] === "i" || keys[j] === "a") { l = objectLen(keys, j); kind = "op-object"; }
  else { l = motionLen(keys, j, false); kind = "op-motion"; }
  if (l === "incomplete") return { status: "incomplete", opPending: true };
  if (l === "invalid") return { status: "invalid", silent: false };
  const motion = keys.slice(j, j + l);
  j += l;
  const ch = keys[j];
  if (ch === undefined) return { status: "incomplete", opPending: true };
  if (esc(ch)) return { status: "invalid", silent: true };
  return { status: "ok", cmd: { reg, count: total, op: "gsa" + ch, keys: motion }, kind };
}

// ───────────────────────── normal / visual input ─────────────────────────

function normalKey(state: VimState, key: string, events: VimEvent[]): void {
  // q while recording stops it (the q itself isn't part of the macro)
  if (key === "q" && state.recording && state.keybuf.length === 0 && macroDepth === 0) { stopRecording(state); return; }
  if (state.keybuf.length === 0 && !isVisual(state.mode)) {
    state.message = "";
    state.messageIsError = false;
  }
  state.keybuf.push(key);
  const visual = isVisual(state.mode);
  const p = parseNormal(state.keybuf, visual, state.options.profile);
  if (p.status === "incomplete") {
    state.pending = untokenize(state.keybuf);
    if (p.opPending && !visual) state.mode = "operator-pending";
    return;
  }
  state.keybuf = [];
  state.pending = "";
  if (state.mode === "operator-pending") state.mode = "normal";
  if (p.status === "invalid") {
    if (!p.silent) bell(state, events);
    afterCommand(state);
    return;
  }
  executeParsed(state, p.cmd, p.kind, events);
  afterCommand(state);
}

function afterCommand(state: VimState): void {
  if (state.insertOneShot && state.mode === "normal") {
    state.insertOneShot = false;
    state.mode = "insert";
  }
  if (state.mode === "normal" || isVisual(state.mode)) clampNormal(state);
  if (state.mode === "insert" || state.mode === "replace") state.cursor = clampPos(state.lines, state.cursor, true);
}

function executeParsed(state: VimState, cmd: NormalCmd, kind: ParseKind, events: VimEvent[]): void {
  switch (kind) {
    case "motion": return execMotion(state, cmd, events);
    case "object": return execVisualObject(state, cmd, events);
    case "op-motion": case "op-object": case "op-line": return execOperator(state, cmd, kind, events);
    case "op-search": {
      state.commandPendingCmd = cmd;
      state.mode = "command";
      state.commandType = cmd.keys[0] === "/" ? "/" : "?";
      state.commandLine = "";
      return;
    }
    case "visual-op": return execVisualOp(state, cmd, cmd.op!, events);
    case "action": return isVisual(state.mode) ? execVisualAction(state, cmd, events) : execAction(state, cmd, events);
  }
}

function moveTo(state: VimState, r: MotionResult): void {
  state.cursor = { ...r.pos };
  if (r.keepDesired) { /* keep */ }
  else state.desiredCol = r.desiredCol !== undefined ? r.desiredCol : r.pos.col;
  if (r.message !== undefined) {
    state.message = r.message;
    state.messageIsError = r.message.startsWith("E");
  }
}

function execMotion(state: VimState, cmd: NormalCmd, events: VimEvent[]): void {
  if (!isVisual(state.mode) && (cmd.keys[0] === "H" || cmd.keys[0] === "L") && state.options.profile === "lazyvim") {
    return profileKey(state, cmd.keys[0], events);
  }
  const r = doMotion({ state, count: cmd.count, op: null, visual: isVisual(state.mode) }, cmd.keys);
  if (!r) { bell(state, events); return; }
  moveTo(state, r);
  clampNormal(state);
}

function profileKey(state: VimState, key: string, events: VimEvent[]): void {
  events.push({ type: "profile-key", key });
  if (key === "H" || key === "L") state.message = "In LazyVim, H/L switch buffers (see Track 7)";
  else state.message = "In LazyVim, s/S is Flash jump (not simulated yet)";
}

// ───────────────────────── operators ─────────────────────────

function rangeFromMotion(state: VimState, from: Pos, r: MotionResult, op: string): OpRange | null {
  const lines = state.lines;
  if (r.linewise) {
    const l1 = Math.min(from.line, r.pos.line);
    const l2 = Math.max(from.line, r.pos.line);
    const start = cmpPos(from, r.pos) <= 0 ? from : r.pos;
    return { type: "line", l1, l2, start };
  }
  let a = cmpPos(from, r.pos) <= 0 ? from : r.pos;
  let e = cmpPos(from, r.pos) <= 0 ? r.pos : from;
  return charRange(state, a, e, r.inclusive, op, !!r.bigDelete, !!r.noAdjust, lines);
}

function charRange(state: VimState, a: Pos, e: Pos, inclusive: boolean, op: string, big: boolean, noAdjust: boolean, lines: string[]): OpRange | null {
  // Vim's exclusive -> inclusive/linewise adjustment (:help exclusive-linewise)
  if (!inclusive && !noAdjust && e.col === 0 && e.line > a.line) {
    const endLine = e.line - 1;
    if (inIndent(lines[a.line] ?? "", a.col)) {
      return { type: "line", l1: a.line, l2: endLine, start: a };
    }
    const len = (lines[endLine] ?? "").length;
    e = { line: endLine, col: len };
    if (len > 0) { e = { line: endLine, col: len - 1 }; inclusive = true; }
  }
  // "d" special case: multi-line charwise delete with only blanks around becomes linewise
  if (op === "d" && e.line > a.line) {
    const endText = lines[e.line] ?? "";
    const after = endText.slice(e.col + (inclusive && e.col < endText.length ? 1 : 0));
    if (/^[ \t]*$/.test(after) && inIndent(lines[a.line] ?? "", a.col)) {
      return { type: "line", l1: a.line, l2: e.line, start: a };
    }
  }
  const b = inclusive ? inclusiveToExclusive(lines, e) : e;
  return { type: "char", a, b, start: a, bigDelete: big };
}

function rangeFromObject(state: VimState, o: ObjRange, op: string): OpRange | null {
  if (o.linewise) return { type: "line", l1: o.start.line, l2: o.end.line, start: o.start };
  if (cmpPos(o.start, o.end) > 0) return { type: "char", a: o.start, b: o.start, start: o.start };
  return charRange(state, o.start, o.end, o.inclusive, op, false, false, state.lines);
}

function execOperator(state: VimState, cmd: NormalCmd, kind: ParseKind, events: VimEvent[]): void {
  const op = cmd.op!;
  const lines = state.lines;
  const cur = state.cursor;
  let range: OpRange | null = null;
  if (kind === "op-line") {
    const n = Math.max(1, cmd.count);
    if (n > 1 && cur.line === lines.length - 1) { bell(state, events); return; }
    const l2 = Math.min(lines.length - 1, cur.line + n - 1);
    range = { type: "line", l1: cur.line, l2, start: { ...cur } };
  } else if (kind === "op-object") {
    const o = textObject(lines, cur, cmd.keys, cmd.count, state.options.profile);
    if (!o) { bell(state, events); return; }
    range = rangeFromObject(state, o, op);
  } else {
    if ((cmd.keys[0] === "H" || cmd.keys[0] === "L") && state.options.profile === "lazyvim") { bell(state, events); return; }
    const r = doMotion({ state, count: cmd.count, op, visual: false }, cmd.keys);
    if (!r) { bell(state, events); return; }
    if (r.message && r.message.startsWith("E")) { setError(state, r.message); bell(state, events); return; }
    range = rangeFromMotion(state, cur, r, op);
  }
  if (!range) { bell(state, events); return; }
  runOperator(state, cmd, op, range, events, false);
}

function runOperator(state: VimState, cmd: NormalCmd, op: string, range: OpRange, events: VimEvent[], visual: boolean, visualInfo?: LastChange["visual"]): void {
  const isChange = op !== "y";
  if (isChange) beginChange(state);
  const oldCurswant = state.desiredCol;
  const amount = visual ? Math.max(1, cmd.count) : 1;
  const res = applyOperator(state, op, range, cmd.reg, { amount, oldCurswant, visual });
  if (res.error) { bell(state, events); return; }
  if (isChange && !repeating) state.lastChange = { cmd: { ...cmd, op }, insertText: null, insertBackspaces: 0, visual: visualInfo };
  if (res.insert) {
    enterInsert(state, res.insert, { ...cmd, op }, 1, visualInfo);
    return;
  }
  clampNormal(state);
  if (op !== "y" || range.type !== "line") state.desiredCol = state.cursor.col;
  if (op === "y" && range.type === "line") state.desiredCol = state.cursor.col;
  finishChange(state);
}

// ───────────────────────── visual mode ─────────────────────────

function visualRange(state: VimState): OpRange {
  const vs = state.visualStart ?? state.cursor;
  const cur = state.cursor;
  const lines = state.lines;
  const a = cmpPos(vs, cur) <= 0 ? vs : cur;
  const e = cmpPos(vs, cur) <= 0 ? cur : vs;
  if (state.mode === "visual-line") return { type: "line", l1: a.line, l2: e.line, start: a };
  if (state.mode === "visual-block") {
    const c1 = Math.min(vs.col, cur.col);
    const c2 = Math.max(vs.col, cur.col);
    return { type: "block", l1: a.line, l2: e.line, c1, c2, toEol: state.desiredCol === Infinity, start: { line: a.line, col: c1 } };
  }
  let b = inclusiveToExclusive(lines, e);
  if (state.desiredCol === Infinity && e === cur && e.line < lines.length - 1) b = { line: e.line + 1, col: 0 };
  return { type: "char", a, b, start: a };
}

function visualInfoOf(state: VimState): LastChange["visual"] {
  const vs = state.visualStart ?? state.cursor;
  const cur = state.cursor;
  const lines = Math.abs(cur.line - vs.line) + 1;
  const mode = state.mode as "visual" | "visual-line" | "visual-block";
  let cols: number;
  if (mode === "visual-block") cols = Math.abs(cur.col - vs.col) + 1;
  else if (lines === 1) cols = Math.abs(cur.col - vs.col) + 1;
  else cols = (cmpPos(vs, cur) <= 0 ? cur : vs).col + 1;
  return { mode, lines, cols };
}

function exitVisual(state: VimState): void {
  if (isVisual(state.mode) && state.visualStart) {
    state.lastVisual = { start: { ...state.visualStart }, end: { ...state.cursor }, mode: state.mode };
  }
  state.mode = "normal";
  state.visualStart = null;
}

function execVisualObject(state: VimState, cmd: NormalCmd, events: VimEvent[]): void {
  const o = textObject(state.lines, state.cursor, cmd.keys, cmd.count, state.options.profile);
  if (!o) { bell(state, events); return; }
  const vs = state.visualStart ?? state.cursor;
  const single = cmpPos(vs, state.cursor) === 0;
  let start = o.start;
  let end = o.end;
  if (!o.inclusive && !o.linewise) {
    // exclusive end: select up to the char before
    if (end.col > 0) end = { line: end.line, col: end.col - 1 };
    else if (end.line > start.line) end = { line: end.line - 1, col: Math.max(0, (state.lines[end.line - 1] ?? "").length - 1) };
  }
  if (o.linewise) {
    if (state.mode === "visual") state.mode = "visual-line";
    start = { line: start.line, col: 0 };
    end = { line: end.line, col: 0 };
  } else if (state.mode === "visual-line" && single) {
    state.mode = "visual";
  }
  if (single || cmpPos(start, vs) < 0) state.visualStart = start;
  state.cursor = end;
  state.desiredCol = end.col;
}

function execVisualOp(state: VimState, cmd: NormalCmd, op: string, events: VimEvent[]): void {
  const info = visualInfoOf(state);
  let range = visualRange(state);
  const mode = state.mode;
  exitVisual(state);
  if (mode === "visual-block" && op === "c") {
    setError(state, "Visual-block change is not simulated yet (see Later)");
    return;
  }
  if (range.type === "char" && cmpPos(range.a, range.b) === 0) range = { ...range };
  runOperator(state, cmd, op, range, events, true, info);
  // LazyVim maps visual < and > to "<gv" / ">gv": the selection stays
  if ((op === ">" || op === "<") && state.options.profile === "lazyvim" && !repeating && state.lastVisual) {
    const lv = state.lastVisual;
    state.mode = lv.mode;
    state.visualStart = clampPos(state.lines, lv.start, false);
    state.cursor = clampPos(state.lines, lv.end, false);
  }
}

function execVisualAction(state: VimState, cmd: NormalCmd, events: VimEvent[]): void {
  const k = cmd.keys[0]!;
  const k2 = cmd.keys[1];
  const mode = state.mode as "visual" | "visual-line" | "visual-block";
  const asLine = (): OpRange => {
    const r = visualRange(state);
    if (r.type === "line") return r;
    const l1 = r.type === "char" ? r.a.line : r.l1;
    const l2 = r.type === "char" ? (r.b.col === 0 && r.b.line > r.a.line ? r.b.line - 1 : r.b.line) : r.l2;
    return { type: "line", l1, l2, start: { line: l1, col: 0 } };
  };
  const info = visualInfoOf(state);
  switch (k) {
    case "<Esc>": case "<C-c>": exitVisual(state); return;
    case "v": case "V": case "<C-v>": {
      const target = k === "v" ? "visual" : k === "V" ? "visual-line" : "visual-block";
      if (mode === target) exitVisual(state);
      else state.mode = target;
      return;
    }
    case "o": case "O": {
      const vs = state.visualStart ?? state.cursor;
      if (k === "O" && mode === "visual-block") {
        const c = state.cursor.col;
        state.cursor = { line: state.cursor.line, col: vs.col };
        state.visualStart = { line: vs.line, col: c };
      } else {
        state.visualStart = { ...state.cursor };
        state.cursor = { ...vs };
      }
      state.desiredCol = state.cursor.col;
      return;
    }
    case "x": case "<Del>": case "s": {
      if (k === "s") return execVisualOp(state, cmd, "c", events);
      return execVisualOp(state, cmd, "d", events);
    }
    case "X": case "D": {
      if (mode === "visual-block") { state.desiredCol = Infinity; return execVisualOp(state, cmd, "d", events); }
      const r = asLine();
      exitVisual(state);
      return runOperator(state, cmd, "d", r, events, true, info);
    }
    case "C": case "S": case "R": {
      if (mode === "visual-block") { exitVisual(state); setError(state, "Visual-block change is not simulated yet (see Later)"); return; }
      const r = asLine();
      exitVisual(state);
      return runOperator(state, cmd, "c", r, events, true, info);
    }
    case "Y": {
      if (mode === "visual-block") { state.desiredCol = Infinity; return execVisualOp(state, cmd, "y", events); }
      const r = asLine();
      exitVisual(state);
      return runOperator(state, cmd, "y", r, events, true, info);
    }
    case "~": case "u": case "U": return execVisualOp(state, cmd, k, events);
    case "J": case "g": {
      if (k === "g" && k2 === "v") {
        const lv = state.lastVisual;
        if (!lv) return;
        const curSel = { start: { ...(state.visualStart ?? state.cursor) }, end: { ...state.cursor }, mode };
        state.mode = lv.mode; state.visualStart = { ...lv.start }; state.cursor = { ...lv.end };
        state.lastVisual = curSel;
        return;
      }
      if (k === "g" && k2 !== "J") { bell(state, events); return; }
      const r = asLine();
      exitVisual(state);
      if (r.type !== "line") return;
      beginChange(state);
      const ok = joinLinesCmd(state, r.l1, Math.max(2, r.l2 - r.l1 + 1), k === "J");
      if (!ok) bell(state, events);
      else if (!repeating) state.lastChange = { cmd, insertText: null, insertBackspaces: 0, visual: info };
      finishChange(state);
      return;
    }
    case "r": {
      const ch = k2 === "<CR>" ? "\n" : k2!;
      if (ch.length !== 1) { bell(state, events); return; }
      const r = visualRange(state);
      exitVisual(state);
      beginChange(state);
      const lines = state.lines;
      if (r.type === "char") {
        const t = textBetween(lines, r.a, r.b).map((s) => s.replace(/./gu, ch));
        deleteBetween(lines, r.a, r.b);
        insertAt(lines, r.a, t);
        state.cursor = clampPos(lines, r.a, false);
      } else if (r.type === "line") {
        for (let l = r.l1; l <= r.l2; l++) lines[l] = (lines[l] ?? "").replace(/./gu, ch);
        state.cursor = { line: r.l1, col: 0 };
      } else {
        for (let l = r.l1; l <= r.l2; l++) {
          const t = lines[l] ?? "";
          const end = r.toEol ? t.length : Math.min(t.length, r.c2 + 1);
          if (r.c1 < t.length) lines[l] = t.slice(0, r.c1) + ch.repeat(end - r.c1) + t.slice(end);
        }
        state.cursor = clampPos(lines, { line: r.l1, col: r.c1 }, false);
      }
      if (!repeating) state.lastChange = { cmd, insertText: null, insertBackspaces: 0, visual: info };
      finishChange(state);
      return;
    }
    case "p": case "P": {
      const reg = cmd.reg;
      const regVal = state.registers[(reg ?? '"').toLowerCase()];
      if (!regVal) { exitVisual(state); setError(state, 'E353: Nothing in register "'); return; }
      const saved = { text: [...regVal.text], type: regVal.type };
      const r = visualRange(state);
      exitVisual(state);
      beginChange(state);
      const deleted = (() => {
        if (r.type === "char") return { text: textBetween(state.lines, r.a, r.b), type: "char" as const };
        if (r.type === "line") return { text: state.lines.slice(r.l1, r.l2 + 1), type: "line" as const };
        return null;
      })();
      // delete the selection without touching registers, then put the saved text
      if (r.type === "char") { deleteBetween(state.lines, r.a, r.b); state.cursor = { ...r.a }; }
      else if (r.type === "line") {
        state.lines.splice(r.l1, r.l2 - r.l1 + 1);
        if (state.lines.length === 0) state.lines.push("");
        state.cursor = { line: Math.min(r.l1, state.lines.length), col: 0 };
      } else {
        for (let l = r.l1; l <= r.l2; l++) { const t = state.lines[l] ?? ""; state.lines[l] = t.slice(0, r.c1) + (r.toEol ? "" : t.slice(r.c2 + 1)); }
        state.cursor = { line: r.l1, col: r.c1 };
      }
      state.registers["\u0000"] = saved;
      if (r.type === "line") {
        if (saved.type === "line") {
          state.lines.splice(r.l1, 0, ...saved.text);
          state.cursor = { line: r.l1, col: firstNonBlank(state.lines[r.l1] ?? "") };
        } else {
          state.lines.splice(r.l1, 0, ...saved.text);
          state.cursor = { line: r.l1, col: 0 };
        }
      } else if (saved.type === "line") {
        // charwise selection replaced by lines: split the line
        const p = state.cursor;
        const t = state.lines[p.line] ?? "";
        state.lines.splice(p.line, 1, t.slice(0, p.col), ...saved.text, t.slice(p.col));
        state.cursor = { line: p.line + 1, col: firstNonBlank(state.lines[p.line + 1] ?? "") };
      } else {
        const p = state.cursor;
        const end = insertAt(state.lines, p, saved.text);
        state.cursor = saved.text.length === 1 ? { line: p.line, col: Math.max(p.col, end.col - 1) } : { ...p };
      }
      delete state.registers["\u0000"];
      // v_p stores the replaced text in the unnamed register; v_P does not
      if (k === "p" && deleted) writeRegister(state, null, deleted.text, deleted.type, "delete", deleted.type === "line");
      clampNormal(state);
      if (!repeating) state.lastChange = { cmd, insertText: null, insertBackspaces: 0, visual: info };
      finishChange(state);
      return;
    }
    case ":": {
      exitVisual(state);
      state.mode = "command";
      state.commandType = ":";
      state.commandLine = "'<,'>";
      return;
    }
    case "/": case "?": {
      state.commandPendingCmd = { reg: null, count: cmd.count, op: null, keys: [k] };
      state.commandType = k;
      state.commandLine = "";
      // stay in visual: remember the mode by storing visual start in lastVisual temporarily
      (state as VimState & { _visualMode?: string })._visualMode = mode;
      state.mode = "command";
      return;
    }
    case "I": case "A": {
      if (mode === "visual-block") { exitVisual(state); setError(state, "Visual-block insert is not simulated yet (see Later)"); return; }
      const r = visualRange(state);
      exitVisual(state);
      beginChange(state);
      if (k === "I") {
        const p = r.type === "line" ? { line: r.l1, col: firstNonBlank(state.lines[r.l1] ?? "") } : r.type === "char" ? r.a : { line: r.l1, col: r.c1 };
        enterInsert(state, p, { ...cmd, keys: ["i"] }, 1);
      } else {
        const p = r.type === "line" ? { line: r.l2, col: (state.lines[r.l2] ?? "").length } : r.type === "char" ? r.b : { line: r.l2, col: r.c2 + 1 };
        enterInsert(state, p, { ...cmd, keys: ["a"] }, 1);
      }
      return;
    }
    case "<C-s>": {
      if (state.options.profile === "lazyvim") { exitVisual(state); writeFile(state, events); }
      return;
    }
  }
  bell(state, events);
}

// ───────────────────────── normal actions ─────────────────────────

function openLine(state: VimState, below: boolean): Pos {
  const lines = state.lines;
  const cur = state.cursor.line;
  const base = lines[cur] ?? "";
  let indent = state.options.autoindent ? base.slice(0, indentLen(base)) : "";
  if (below && state.options.smartindent && /\{\s*$/.test(base)) indent += smartUnit(state);
  const at = below ? cur + 1 : cur;
  lines.splice(at, 0, indent);
  return { line: at, col: indent.length };
}

function smartUnit(state: VimState): string {
  return state.options.expandtab ? " ".repeat(state.options.shiftwidth) : "\t";
}

function writeFile(state: VimState, events: VimEvent[]): void {
  events.push(...executeEx(state, "w", { undo: (n) => undo(state, n), redo: (n) => redo(state, n) }));
}

function execAction(state: VimState, cmd: NormalCmd, events: VimEvent[]): void {
  const k = cmd.keys[0]!;
  const k2 = cmd.keys[1];
  const lines = state.lines;
  const cur = state.cursor;
  const text = lines[cur.line] ?? "";
  const count1 = Math.max(1, cmd.count);
  const recordSimple = () => { if (!repeating) state.lastChange = { cmd, insertText: null, insertBackspaces: 0 }; };
  const runOp = (op: string, keys: string[]) => {
    const c: NormalCmd = { reg: cmd.reg, count: cmd.count, op, keys };
    const r = doMotion({ state, count: c.count, op, visual: false }, keys);
    if (!r) { bell(state, events); return; }
    const range = rangeFromMotion(state, cur, r, op);
    if (!range) { bell(state, events); return; }
    runOperator(state, c, op, range, events, false);
    if (!repeating && op !== "y") state.lastChange = { cmd: { ...cmd }, insertText: state.lastChange?.insertText ?? null, insertBackspaces: 0 };
  };
  switch (k) {
    case "gsd": case "gsr": {
      beginChange(state);
      if (k === "gsd" ? deleteSurround(state, k2!) : replaceSurround(state, k2!, cmd.keys[2]!)) recordSimple();
      else bell(state, events);
      finishChange(state);
      return;
    }
    case "i": case "a": case "I": case "A": case "<Insert>": {
      beginChange(state);
      let p: Pos;
      if (k === "i" || k === "<Insert>") p = { ...cur };
      else if (k === "a") p = { line: cur.line, col: text.length ? cur.col + 1 : 0 };
      else if (k === "I") p = { line: cur.line, col: indentLen(text) };
      else p = { line: cur.line, col: text.length };
      enterInsert(state, p, cmd, count1);
      return;
    }
    case "o": case "O": {
      beginChange(state);
      const p = openLine(state, k === "o");
      enterInsert(state, p, cmd, count1);
      if (state.insert) state.insert.autoIndentLine = p.col > 0 ? p.line : -1;
      return;
    }
    case "R": {
      beginChange(state);
      state.mode = "replace";
      state.replaced = [];
      state.insert = { cmd, count: count1, startText: lines.join("\n"), startCursor: { ...cur }, autoIndentLine: -1, escBuffer: "", repeatOnly: repeating > 0 };
      return;
    }
    case "v": case "V": case "<C-v>": {
      state.mode = k === "v" ? "visual" : k === "V" ? "visual-line" : "visual-block";
      state.visualStart = { ...cur };
      return;
    }
    case "x": case "<Del>": {
      if (text.length === 0) { bell(state, events); return; }
      return runOp("d", ["l"]);
    }
    case "X": {
      if (cur.col === 0) { bell(state, events); return; }
      return runOp("d", ["h"]);
    }
    case "D": return runOp("d", ["$"]);
    case "C": return runOp("c", ["$"]);
    case "Y": return runOp("y", ["$"]);
    case "s": case "S": {
      if (state.options.profile === "lazyvim") return profileKey(state, k, events);
      if (k === "s") {
        if (text.length === 0) {
          beginChange(state);
          enterInsert(state, { ...cur }, { reg: cmd.reg, count: cmd.count, op: "c", keys: ["l"] }, 1);
          return;
        }
        return runOp("c", ["l"]);
      }
      return execOperator(state, { reg: cmd.reg, count: cmd.count, op: "c", keys: ["c"] }, "op-line", events);
    }
    case "p": case "P": {
      beginChange(state);
      if (put(state, cmd.reg, k === "p", count1)) recordSimple();
      else bell(state, events);
      state.desiredCol = state.cursor.col;
      finishChange(state);
      return;
    }
    case "r": {
      const ch = k2 === "<CR>" ? "\n" : k2 === "<Tab>" ? "\t" : k2!;
      if (ch.length !== 1) { bell(state, events); return; }
      if (cur.col + count1 > text.length) { bell(state, events); return; }
      beginChange(state);
      if (ch === "\n") {
        lines.splice(cur.line, 1, text.slice(0, cur.col), text.slice(cur.col + count1).replace(/^[ \t]+/, ""));
        state.cursor = { line: cur.line + 1, col: 0 };
      } else {
        lines[cur.line] = text.slice(0, cur.col) + ch.repeat(count1) + text.slice(cur.col + count1);
        state.cursor = { line: cur.line, col: cur.col + count1 - 1 };
      }
      state.desiredCol = state.cursor.col;
      recordSimple();
      finishChange(state);
      return;
    }
    case "~": {
      if (text.length === 0) { bell(state, events); return; }
      beginChange(state);
      const end = Math.min(text.length, cur.col + count1);
      let seg = "";
      for (const ch of text.slice(cur.col, end)) { const up = ch.toUpperCase(); seg += ch === up ? ch.toLowerCase() : up; }
      lines[cur.line] = text.slice(0, cur.col) + seg + text.slice(end);
      state.cursor = { line: cur.line, col: Math.min(end, text.length - 1) };
      state.desiredCol = state.cursor.col;
      recordSimple();
      finishChange(state);
      return;
    }
    case "J": case "g": {
      if (k === "g") {
        if (k2 === "v") {
          const lv = state.lastVisual;
          if (!lv) { bell(state, events); return; }
          state.mode = lv.mode; state.visualStart = { ...lv.start }; state.cursor = clampPos(lines, lv.end, false);
          return;
        }
        if (k2 === "i" || k2 === "I") {
          beginChange(state);
          enterInsert(state, k2 === "I" ? { line: cur.line, col: 0 } : { ...cur }, { ...cmd, keys: ["i"] }, count1);
          return;
        }
        if (k2 === "p" || k2 === "P") {
          beginChange(state);
          if (put(state, cmd.reg, k2 === "p", count1)) {
            // gp/gP: cursor just after the pasted text
            const reg = state.registers[(cmd.reg ?? '"').toLowerCase()];
            if (reg?.type === "line") state.cursor = { line: Math.min(lines.length - 1, state.cursor.line + reg.text.length * count1), col: 0 };
            else state.cursor = { line: state.cursor.line, col: state.cursor.col + 1 };
            recordSimple();
          } else bell(state, events);
          finishChange(state);
          return;
        }
        if (k2 !== "J") { bell(state, events); return; }
      }
      beginChange(state);
      if (!joinLinesCmd(state, cur.line, cmd.count, k === "J")) bell(state, events);
      else recordSimple();
      state.desiredCol = state.cursor.col;
      finishChange(state);
      return;
    }
    case "u": undo(state, count1); state.modified = !linesEqual(state.lines, state.savedLines); return;
    case "<C-r>": redo(state, count1); state.modified = !linesEqual(state.lines, state.savedLines); return;
    case ".": return dotRepeat(state, cmd.count, events);
    case ":": {
      state.mode = "command";
      state.commandType = ":";
      state.commandLine = cmd.count ? (cmd.count === 1 ? "." : `.,.+${cmd.count - 1}`) : "";
      return;
    }
    case "/": case "?": {
      state.mode = "command";
      state.commandType = k;
      state.commandLine = "";
      state.commandPendingCmd = { reg: null, count: cmd.count, op: null, keys: [k] };
      return;
    }
    case "<Esc>": case "<C-c>": {
      if (state.options.profile === "lazyvim") state.searchHighlight = false;
      return;
    }
    case "<C-s>": {
      if (state.options.profile === "lazyvim") writeFile(state, events);
      return;
    }
    case "Z": {
      if (k2 === "Z") events.push(...runEx(state, "x"));
      else events.push(...runEx(state, "q!"));
      return;
    }
    case "z": {
      const h = state.viewHeight;
      if (k2 === "z" || k2 === ".") state.topLine = Math.max(0, cur.line - Math.floor(h / 2));
      else if (k2 === "t" || k2 === "<CR>") state.topLine = cur.line;
      else if (k2 === "b" || k2 === "-") state.topLine = Math.max(0, cur.line - h + 1);
      if (k2 === "." || k2 === "<CR>" || k2 === "-") state.cursor = { line: cur.line, col: firstNonBlank(text) };
      return;
    }
    case "<C-a>": case "<C-x>": {
      beginChange(state);
      if (increment(state, k === "<C-a>" ? count1 : -count1)) recordSimple();
      else bell(state, events);
      finishChange(state);
      return;
    }
    case "&": {
      events.push(...runEx(state, "&&"));
      return;
    }
    case "H": case "L": return profileKey(state, k, events);
    case "q": {
      if (!/^[a-zA-Z0-9"]$/.test(k2 ?? "")) { bell(state, events); return; }
      state.recording = k2!;
      state.recordBuf = [];
      state.message = `recording @${k2!.toLowerCase()}`;
      return;
    }
    case "@": {
      const reg = k2 === "@" ? state.lastMacro : k2;
      if (!reg) { setError(state, "E748: No previously used register"); bell(state, events); return; }
      runMacro(state, reg.toLowerCase(), count1, events);
      return;
    }
    case "m": case "'": case "`": case "U": case "<C-o>": case "<C-i>": case "<Tab>": {
      const what: Record<string, string> = { m: "Marks", "'": "Marks", "`": "Marks", U: "Line undo (U)", "<C-o>": "The jump list", "<C-i>": "The jump list", "<Tab>": "The jump list" };
      state.message = `${what[k]} are not simulated yet (see Later)`;
      return;
    }
    case "<C-^>": state.message = "Use <Space>bb in LazyVim (Ctrl-6 is reserved by the browser)"; return;
    case "<C-g>": state.message = `"${state.filename}"${state.modified ? " [Modified]" : ""} ${lines.length} lines --${Math.round(((cur.line + 1) * 100) / lines.length)}%--`; return;
    case "<C-l>": return;
  }
  bell(state, events);
}

function runEx(state: VimState, cmdline: string): VimEvent[] {
  return executeEx(state, cmdline, { undo: (n) => undo(state, n), redo: (n) => redo(state, n) });
}

function increment(state: VimState, delta: number): boolean {
  const lines = state.lines;
  const cur = state.cursor;
  const text = lines[cur.line] ?? "";
  // hex number containing or after the cursor
  const hexRe = /0[xX][0-9a-fA-F]+/g;
  let m: RegExpExecArray | null;
  while ((m = hexRe.exec(text)) !== null) {
    if (m.index + m[0].length > cur.col) {
      const digits = m[0].slice(2);
      const v = (parseInt(digits, 16) + delta) >>> 0;
      let out = v.toString(16);
      if (/[A-F]/.test(digits) && !/[a-f]/.test(digits)) out = out.toUpperCase();
      out = out.padStart(digits.length, "0");
      const repl = m[0].slice(0, 2) + out;
      lines[cur.line] = text.slice(0, m.index) + repl + text.slice(m.index + m[0].length);
      state.cursor = { line: cur.line, col: m.index + repl.length - 1 };
      return true;
    }
    break;
  }
  let s = cur.col;
  if (/[0-9]/.test(text[s] ?? "")) { while (s > 0 && /[0-9]/.test(text[s - 1]!)) s--; }
  else { while (s < text.length && !/[0-9]/.test(text[s]!)) s++; }
  if (s >= text.length) return false;
  let e = s;
  while (e < text.length && /[0-9]/.test(text[e]!)) e++;
  let neg = false;
  let start = s;
  if (s > 0 && text[s - 1] === "-") { neg = true; start = s - 1; }
  const n = parseInt(text.slice(s, e), 10) * (neg ? -1 : 1) + delta;
  let out = String(Math.abs(n));
  const digits = text.slice(s, e);
  if (digits.length > 1 && digits.startsWith("0")) out = out.padStart(digits.length, "0");
  if (n < 0) out = "-" + out;
  lines[cur.line] = text.slice(0, start) + out + text.slice(e);
  state.cursor = { line: cur.line, col: start + out.length - 1 };
  state.desiredCol = state.cursor.col;
  return true;
}

// ───────────────────────── dot repeat ─────────────────────────

function dotRepeat(state: VimState, count: number, events: VimEvent[]): void {
  const lc = state.lastChange;
  if (!lc) return;
  const cmd: NormalCmd = { ...lc.cmd, count: count || lc.cmd.count };
  // "1p... increments the numbered register
  if (cmd.reg && /^[1-8]$/.test(cmd.reg) && (cmd.keys[0] === "p" || cmd.keys[0] === "P")) {
    cmd.reg = String(parseInt(cmd.reg, 10) + 1);
    lc.cmd.reg = cmd.reg;
  }
  snapshot(state);
  repeating++;
  try {
    if (lc.visual) {
      const v = lc.visual;
      const cur = state.cursor;
      state.mode = v.mode;
      state.visualStart = { ...cur };
      const endLine = Math.min(state.lines.length - 1, cur.line + v.lines - 1);
      if (v.mode === "visual-line") state.cursor = { line: endLine, col: cur.col };
      else if (v.mode === "visual-block") state.cursor = { line: endLine, col: cur.col + v.cols - 1 };
      else if (v.lines === 1) state.cursor = { line: cur.line, col: cur.col + v.cols - 1 };
      else state.cursor = { line: endLine, col: v.cols - 1 };
      state.cursor = clampPos(state.lines, state.cursor, false);
      if (cmd.op) execVisualOp(state, { ...lc.cmd, count: count || lc.cmd.count }, cmd.op, events);
      else execVisualAction(state, { ...lc.cmd }, events);
    } else if (cmd.op) {
      const kind: ParseKind = cmd.keys[0] === cmd.op || cmd.keys[0] === cmd.op.slice(1) && cmd.keys.length === 1 ? "op-line"
        : (cmd.keys[0] === "i" || cmd.keys[0] === "a") && cmd.keys.length === 2 ? "op-object" : "op-motion";
      if (cmd.keys[0] === "/" || cmd.keys[0] === "?") {
        // repeat a search-motion operator with the last search
        if (state.lastSearch) {
          const r = searchPattern(state, state.lastSearch.pattern, cmd.keys[0] === "/", Math.max(1, cmd.count), state.cursor);
          if (r.pos) {
            const range = rangeFromMotion(state, state.cursor, { pos: r.pos, linewise: false, inclusive: false, bigDelete: true }, cmd.op);
            if (range) runOperator(state, cmd, cmd.op, range, events, false);
          }
        }
      } else execOperator(state, cmd, kind, events);
    } else {
      execAction(state, cmd, events);
    }
    if (state.mode === "insert" || state.mode === "replace") {
      const s = state.insert;
      if (s) s.repeatOnly = true;
      if (state.mode === "replace") {
        for (const ch of lc.insertText ?? "") replaceKey(state, ch === "\n" ? "<CR>" : ch, events);
        exitReplace(state);
      } else {
        for (let i = 0; i < lc.insertBackspaces; i++) rawBackspace(state);
        rawInsert(state, lc.insertText ?? "");
        exitInsert(state);
      }
    }
  } finally {
    repeating--;
  }
  dropIfUnchanged(state);
  state.modified = !linesEqual(state.lines, state.savedLines);
  clampNormal(state);
  state.desiredCol = state.cursor.col;
}

// ───────────────────────── insert mode ─────────────────────────

function enterInsert(state: VimState, p: Pos, cmd: NormalCmd | null, count: number, visual?: LastChange["visual"]): void {
  state.mode = "insert";
  state.cursor = clampPos(state.lines, p, true);
  state.insert = {
    cmd, count, startText: state.lines.join("\n"), startCursor: { ...state.cursor },
    autoIndentLine: -1, escBuffer: "", repeatOnly: repeating > 0, visualRepeat: visual,
  };
}

function rawInsert(state: VimState, text: string): void {
  if (!text) return;
  const end = insertAt(state.lines, state.cursor, text.split("\n"));
  state.cursor = end;
}

function rawBackspace(state: VimState): void {
  const cur = state.cursor;
  if (cur.col > 0) {
    const t = state.lines[cur.line] ?? "";
    state.lines[cur.line] = t.slice(0, cur.col - 1) + t.slice(cur.col);
    state.cursor = { line: cur.line, col: cur.col - 1 };
  } else if (cur.line > 0) {
    const prev = state.lines[cur.line - 1] ?? "";
    state.lines.splice(cur.line - 1, 2, prev + (state.lines[cur.line] ?? ""));
    state.cursor = { line: cur.line - 1, col: prev.length };
  }
}

function insertedDiff(before: string, after: string): { inserted: string; deleted: number } {
  let p = 0;
  const max = Math.min(before.length, after.length);
  while (p < max && before[p] === after[p]) p++;
  let s = 0;
  while (s < max - p && before[before.length - 1 - s] === after[after.length - 1 - s]) s++;
  return { inserted: after.slice(p, after.length - s), deleted: before.length - s - p };
}

function exitInsert(state: VimState): void {
  const s = state.insert;
  state.mode = "normal";
  state.insertOneShot = false;
  if (s) {
    const { inserted, deleted } = insertedDiff(s.startText, state.lines.join("\n"));
    const cmdKey = s.cmd?.keys[0];
    if (s.count > 1 && inserted) {
      for (let i = 1; i < s.count; i++) {
        if (cmdKey === "o" || cmdKey === "O") {
          const p = openLine(state, true);
          state.cursor = p;
          rawInsert(state, inserted.replace(/^[ \t]*/, ""));
        } else {
          rawInsert(state, inserted);
        }
      }
    }
    // remove an auto-indent that was never typed on
    const line = state.cursor.line;
    if (s.autoIndentLine === line && isLineWhite(state.lines[line]) && (state.lines[line] ?? "").length > 0) {
      state.lines[line] = "";
      state.cursor = { line, col: 0 };
    }
    if (!s.repeatOnly && s.cmd) {
      state.lastChange = { cmd: s.cmd, insertText: inserted, insertBackspaces: deleted > 0 && !s.cmd.op ? deleted : 0, visual: s.visualRepeat };
    }
    state.insert = null;
  }
  if (state.cursor.col > 0) state.cursor = { line: state.cursor.line, col: state.cursor.col - 1 };
  clampNormal(state);
  state.desiredCol = state.cursor.col;
  if (!repeating) dropIfUnchanged(state);
  state.modified = !linesEqual(state.lines, state.savedLines);
}

function insertKey(state: VimState, key: string, events: VimEvent[]): void {
  const s = state.insert;
  const lines = state.lines;
  const cur = state.cursor;
  const text = lines[cur.line] ?? "";
  if (s && state.options.escMapping.length === 2 && key.length === 1) {
    const map = state.options.escMapping;
    if (s.escBuffer === map[0] && key === map[1]) {
      // remove the first char of the mapping that was inserted, then <Esc>
      rawBackspace(state);
      s.escBuffer = "";
      exitInsert(state);
      return;
    }
    s.escBuffer = key === map[0] ? key : "";
  }
  if (s && key.length === 1 && s.autoIndentLine === cur.line) s.autoIndentLine = -1;
  switch (key) {
    case "<Esc>": case "<C-c>": case "<C-[>":
      exitInsert(state);
      return;
    case "<C-s>":
      if (state.options.profile === "lazyvim") {
        exitInsert(state);
        writeFile(state, events);
      }
      return;
    case "<C-o>":
      state.mode = "normal";
      state.insertOneShot = true;
      return;
    case "<CR>": case "<C-m>": case "<C-j>": {
      const before = text.slice(0, cur.col);
      const after = text.slice(cur.col);
      const baseIndent = state.options.autoindent ? text.slice(0, Math.min(indentLen(text), cur.col)) : "";
      // the current line only had an untouched auto-indent: drop it
      let keepBefore = before;
      if (s && s.autoIndentLine === cur.line && isLineWhite(before)) { keepBefore = ""; }
      if (state.options.autopairs && state.options.smartEnter && enterBetweenPair(text, cur.col)) {
        const inner = baseIndent + smartUnit(state);
        lines.splice(cur.line, 1, keepBefore, inner, baseIndent + after);
        state.cursor = { line: cur.line + 1, col: inner.length };
        if (s) s.autoIndentLine = -1;
        return;
      }
      let indent = baseIndent;
      if (state.options.smartindent && /\{\s*$/.test(before)) indent += smartUnit(state);
      const rest = after.replace(/^[ \t]+/, "");
      lines.splice(cur.line, 1, keepBefore.replace(/[ \t]+$/, (m) => (isLineWhite(keepBefore) ? "" : m)), indent + rest);
      state.cursor = { line: cur.line + 1, col: indent.length };
      if (s) s.autoIndentLine = indent.length > 0 && rest.length === 0 ? cur.line + 1 : -1;
      return;
    }
    case "<BS>": case "<C-h>": {
      if (state.options.autopairs && !s?.repeatOnly) {
        const pb = pairBackspace(text, cur.col);
        if (pb) { lines[cur.line] = pb.line; state.cursor = { line: cur.line, col: pb.col }; return; }
      }
      if (cur.col === 0 && cur.line === 0) return;
      rawBackspace(state);
      return;
    }
    case "<Del>": {
      if (cur.col < text.length) lines[cur.line] = text.slice(0, cur.col) + text.slice(cur.col + 1);
      else if (cur.line < lines.length - 1) lines.splice(cur.line, 2, text + (lines[cur.line + 1] ?? ""));
      return;
    }
    case "<Tab>": {
      let ins = "\t";
      if (state.options.expandtab) {
        const ts = state.options.tabstop;
        const n = ts - (cur.col % ts);
        ins = " ".repeat(n);
      }
      lines[cur.line] = text.slice(0, cur.col) + ins + text.slice(cur.col);
      state.cursor = { line: cur.line, col: cur.col + ins.length };
      return;
    }
    case "<C-w>": {
      let c = cur.col;
      if (c === 0) { rawBackspace(state); return; }
      while (c > 0 && (text[c - 1] === " " || text[c - 1] === "\t")) c--;
      if (c > 0 && isWordChar(text[c - 1])) while (c > 0 && isWordChar(text[c - 1])) c--;
      else if (c > 0) while (c > 0 && !isWordChar(text[c - 1]) && text[c - 1] !== " " && text[c - 1] !== "\t") c--;
      lines[cur.line] = text.slice(0, c) + text.slice(cur.col);
      state.cursor = { line: cur.line, col: c };
      return;
    }
    case "<C-u>": {
      const ind = indentLen(text);
      const c = cur.col > ind ? ind : 0;
      lines[cur.line] = text.slice(0, c) + text.slice(cur.col);
      state.cursor = { line: cur.line, col: c };
      return;
    }
    case "<Left>": if (cur.col > 0) state.cursor = { line: cur.line, col: cur.col - 1 }; return;
    case "<Right>": if (cur.col < text.length) state.cursor = { line: cur.line, col: cur.col + 1 }; return;
    case "<Up>": if (cur.line > 0) state.cursor = clampPos(lines, { line: cur.line - 1, col: cur.col }, true); return;
    case "<Down>": if (cur.line < lines.length - 1) state.cursor = clampPos(lines, { line: cur.line + 1, col: cur.col }, true); return;
    case "<Home>": state.cursor = { line: cur.line, col: 0 }; return;
    case "<End>": state.cursor = { line: cur.line, col: text.length }; return;
  }
  if (key.length !== 1) return; // other special keys are ignored in insert mode
  if (state.options.autopairs && !s?.repeatOnly) {
    const pe = pairInsert(text, cur.col, key);
    if (pe) {
      lines[cur.line] = pe.line;
      state.cursor = { line: cur.line, col: pe.col };
      return;
    }
  }
  // smartindent: "}" typed as the first char of a line dedents it
  if (key === "}" && state.options.smartindent && isLineWhite(text.slice(0, cur.col)) && cur.col > 0) {
    const shifted = shiftLine(state, text.slice(0, cur.col) + "x", 1, false).slice(0, -1);
    lines[cur.line] = shifted + "}" + text.slice(cur.col);
    state.cursor = { line: cur.line, col: shifted.length + 1 };
    return;
  }
  lines[cur.line] = text.slice(0, cur.col) + key + text.slice(cur.col);
  state.cursor = { line: cur.line, col: cur.col + 1 };
}

// ───────────────────────── replace mode ─────────────────────────

function exitReplace(state: VimState): void {
  const s = state.insert;
  if (s && !s.repeatOnly && s.cmd) {
    const { inserted } = insertedDiff(s.startText, state.lines.join("\n"));
    // record the typed characters (approximation: the new text of the replaced span)
    const typed = state.replaced.length ? textTyped(state, s) : inserted;
    state.lastChange = { cmd: s.cmd, insertText: typed, insertBackspaces: 0 };
  }
  state.insert = null;
  state.replaced = [];
  state.mode = "normal";
  if (state.cursor.col > 0) state.cursor = { line: state.cursor.line, col: state.cursor.col - 1 };
  clampNormal(state);
  state.desiredCol = state.cursor.col;
  if (!repeating) dropIfUnchanged(state);
  state.modified = !linesEqual(state.lines, state.savedLines);
}

function textTyped(state: VimState, s: { startCursor: Pos }): string {
  const a = s.startCursor;
  const b = state.cursor;
  if (cmpPos(b, a) <= 0) return "";
  return textBetween(state.lines, a, b).join("\n");
}

function replaceKey(state: VimState, key: string, events: VimEvent[]): void {
  const lines = state.lines;
  const cur = state.cursor;
  const text = lines[cur.line] ?? "";
  switch (key) {
    case "<Esc>": case "<C-c>": exitReplace(state); return;
    case "<BS>": {
      if (state.replaced.length === 0) { if (cur.col > 0) state.cursor = { line: cur.line, col: cur.col - 1 }; return; }
      const orig = state.replaced.pop();
      const c = cur.col - 1;
      if (c < 0) return;
      lines[cur.line] = text.slice(0, c) + (orig ?? "") + text.slice(c + 1);
      state.cursor = { line: cur.line, col: c };
      return;
    }
    case "<CR>": {
      lines.splice(cur.line, 1, text.slice(0, cur.col), text.slice(cur.col));
      state.cursor = { line: cur.line + 1, col: 0 };
      return;
    }
  }
  if (key.length !== 1) { void events; return; }
  if (cur.col < text.length) {
    state.replaced.push(text[cur.col]!);
    lines[cur.line] = text.slice(0, cur.col) + key + text.slice(cur.col + 1);
  } else {
    state.replaced.push(null);
    lines[cur.line] = text + key;
  }
  state.cursor = { line: cur.line, col: cur.col + 1 };
}

// ───────────────────────── command line ─────────────────────────

function cmdlineKey(state: VimState, key: string, events: VimEvent[]): void {
  const st = state as VimState & { _visualMode?: "visual" | "visual-line" | "visual-block" };
  const cancel = () => {
    state.mode = "normal";
    state.commandLine = "";
    state.commandType = null;
    state.commandPendingCmd = null;
    if (st._visualMode) { state.mode = st._visualMode; delete st._visualMode; }
    afterCommand(state);
  };
  switch (key) {
    case "<Esc>": case "<C-c>": cancel(); return;
    case "<BS>": case "<C-h>":
      if (state.commandLine === "") { cancel(); return; }
      state.commandLine = state.commandLine.slice(0, -1);
      return;
    case "<C-u>": state.commandLine = ""; return;
    case "<C-w>": state.commandLine = state.commandLine.replace(/(\w+|[^\w\s]+)\s*$/, ""); return;
    case "<CR>": case "<C-m>": {
      const type = state.commandType;
      const line = state.commandLine;
      state.mode = "normal";
      state.commandLine = "";
      state.commandType = null;
      if (type === ":") {
        state.message = "";
        state.messageIsError = false;
        events.push(...runEx(state, line));
        if ((state.mode as string) === "command") state.mode = "normal";
        if (state.message) events.push({ type: "message", text: state.message, error: state.messageIsError });
        afterCommand(state);
        return;
      }
      // search
      const pending = state.commandPendingCmd;
      state.commandPendingCmd = null;
      const forward = type === "/";
      let pattern = line;
      if (pattern === "") {
        if (!state.lastSearch) { setError(state, "E35: No previous regular expression"); cancel(); return; }
        pattern = state.lastSearch.pattern;
      }
      state.lastSearch = { pattern, forward };
      state.registers["/"] = { text: [pattern], type: "char" };
      state.searchHighlight = state.options.hlsearch;
      const count = Math.max(1, pending?.count ?? 1);
      const r = searchPattern(state, pattern, forward, count, state.cursor);
      if (st._visualMode) { state.mode = st._visualMode; delete st._visualMode; }
      if (!r.pos) { setError(state, r.message); bell(state, events); afterCommand(state); return; }
      state.message = r.message;
      state.messageIsError = false;
      if (pending?.op) {
        const range = rangeFromMotion(state, state.cursor, { pos: r.pos, linewise: false, inclusive: false, bigDelete: true }, pending.op);
        if (range) runOperator(state, pending, pending.op, range, events, false);
      } else {
        state.cursor = r.pos;
        state.desiredCol = r.pos.col;
      }
      afterCommand(state);
      return;
    }
    case "<Tab>": case "<Up>": case "<Down>": case "<Left>": case "<Right>": return;
  }
  if (key.length === 1) state.commandLine += key;
}

// ───────────────────────── helpers for the UI ─────────────────────────

export function modeLabel(state: VimState): string {
  switch (state.mode) {
    case "insert": return "-- INSERT --";
    case "replace": return "-- REPLACE --";
    case "visual": return "-- VISUAL --";
    case "visual-line": return "-- VISUAL LINE --";
    case "visual-block": return "-- VISUAL BLOCK --";
    case "normal": return state.insertOneShot ? "-- (insert) --" : "";
    default: return "";
  }
}

export function visualSelection(state: VimState): OpRange | null {
  if (!isVisual(state.mode)) return null;
  return visualRange(state);
}

export function bufferText(state: VimState): string {
  return state.lines.join("\n");
}

export { tokenize };

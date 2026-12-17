// Typing test engine (pure, no DOM): caret, errors, timing, ghost closers, error classification.

import type { ErrorClass, TypingErrorRec } from "../types";
import { OPENERS, QUOTES } from "../vim/autopairs";

export interface TypingOptions {
  stopOnError: boolean;
  suddenDeath: boolean;
  allowBackspace: boolean;
  autoPairs: boolean;
  /** Multi-line: after Enter, the next line's indentation is inserted automatically. */
  autoIndent: boolean;
}

export interface CharState {
  ch: string;           // target char
  typed: string | null; // what was typed at this position (null = not yet)
  correct: boolean;
  auto: boolean;        // auto-inserted indentation
  everWrong: boolean;   // was typed wrong at some point (for "corrected errors")
}

export interface Keystroke { t: number; key: string; pos: number; correct: boolean }

export interface TypingState {
  target: string;
  chars: CharState[];
  pos: number;
  startedAt: number | null;
  endedAt: number | null;
  finished: boolean;
  failed: boolean;            // sudden death
  keystrokes: Keystroke[];
  correctKeys: number;
  wrongKeys: number;
  correctedErrors: number;
  combo: number;
  maxCombo: number;
  errors: TypingErrorRec[];
  transpositions: number;
  ghosts: { ch: string; line: number }[]; // ghost closers ahead of the caret (top = nearest)
  lastKeyAt: number | null;
  /** Inter-key latencies per expected char and bigram, collected for stats. */
  samples: { ch: string; prev: string; ms: number; ok: boolean }[];
  options: TypingOptions;
}

const CLOSER_OF: Record<string, string> = { ...OPENERS, '"': '"', "'": "'", "`": "`" };

export const SHIFT_PAIRS: Record<string, string> = {
  "_": "-", "{": "[", "}": "]", "(": "9", ")": "0", ":": ";", '"': "'", "<": ",", ">": ".",
  "?": "/", "|": "\\", "+": "=", "~": "`", "!": "1", "@": "2", "#": "3", "$": "4", "%": "5",
  "^": "6", "&": "7", "*": "8",
};
const UNSHIFT_OF: Record<string, string> = {};
for (const [s, u] of Object.entries(SHIFT_PAIRS)) UNSHIFT_OF[s] = u;

export function isShifted(c: string): boolean {
  return (c.length === 1 && c !== c.toLowerCase() && c === c.toUpperCase()) || c in SHIFT_PAIRS;
}

export function unshifted(c: string): string {
  if (c in SHIFT_PAIRS) return SHIFT_PAIRS[c]!;
  return c.toLowerCase();
}

export function classifyError(expected: string, typed: string, prev: string, next: string | undefined): ErrorClass {
  if (isShifted(expected) && unshifted(expected) === typed) return "missed-shift";
  if (isShifted(typed) && unshifted(typed) === expected) return "extra-shift";
  if (next !== undefined && typed === next) return "missing";
  if (typed === prev) return "extra";
  return "wrong";
}

export function createTypingState(target: string, options: TypingOptions): TypingState {
  const chars: CharState[] = [...target].map((ch) => ({ ch, typed: null, correct: false, auto: false, everWrong: false }));
  const st: TypingState = {
    target, chars, pos: 0, startedAt: null, endedAt: null, finished: false, failed: false,
    keystrokes: [], correctKeys: 0, wrongKeys: 0, correctedErrors: 0, combo: 0, maxCombo: 0,
    errors: [], transpositions: 0, ghosts: [], lastKeyAt: null, samples: [], options,
  };
  if (options.autoIndent) autoIndentAt(st, 0);
  return st;
}

function lineOf(st: TypingState, pos: number): number {
  let l = 0;
  for (let i = 0; i < pos && i < st.chars.length; i++) if (st.chars[i]!.ch === "\n") l++;
  return l;
}

/** Skip (auto-fill) leading whitespace at the start of a line. */
function autoIndentAt(st: TypingState, pos: number): void {
  let p = pos;
  while (p < st.chars.length && (st.chars[p]!.ch === " " || st.chars[p]!.ch === "\t")) {
    const c = st.chars[p]!;
    c.typed = c.ch; c.correct = true; c.auto = true;
    p++;
  }
  st.pos = p;
}

/** Type a character ("\n" for Enter). Returns false if the key was ignored. */
export function typeChar(st: TypingState, key: string, now: number): boolean {
  if (st.finished) return false;
  if (st.startedAt === null) st.startedAt = now;
  const i = st.pos;
  const cs = st.chars[i];
  if (!cs) return false;
  const expected = cs.ch;
  const prev = i > 0 ? st.chars[i - 1]!.ch : "";
  const correct = key === expected;
  const latency = st.lastKeyAt === null ? 0 : now - st.lastKeyAt;
  st.lastKeyAt = now;
  st.keystrokes.push({ t: now, key, pos: i, correct });
  if (latency > 0 && latency < 3000) st.samples.push({ ch: expected, prev, ms: latency, ok: correct });
  else st.samples.push({ ch: expected, prev, ms: 0, ok: correct });

  if (correct) {
    st.correctKeys++;
    st.combo++;
    if (st.combo > st.maxCombo) st.maxCombo = st.combo;
    // transposition: previous position was wrong with this char's... e.g. expected "th", typed "h" then "t"
    const prevState = i > 0 ? st.chars[i - 1] : undefined;
    void prevState;
  } else {
    st.wrongKeys++;
    st.combo = 0;
    const next = st.chars[i + 1]?.ch;
    const rec: TypingErrorRec = { expected, typed: key, prev, cls: classifyError(expected, key, prev, next) };
    // Transposition: the previous position was typed wrong with *this* expected char, and now the
    // user types the previous expected char here (e.g. target "th", typed "ht").
    const p = i > 0 ? st.chars[i - 1] : undefined;
    if (p && p.typed !== null && !p.correct && p.typed === expected && key === p.ch) {
      rec.cls = "transposition";
      const last = st.errors[st.errors.length - 1];
      if (last && last.expected === p.ch && last.typed === expected) last.cls = "transposition";
      st.transpositions++;
    }
    st.errors.push(rec);
    if (st.options.suddenDeath) {
      cs.typed = key; cs.correct = false; cs.everWrong = true;
      st.failed = true;
      finish(st, now);
      return true;
    }
    if (st.options.stopOnError) {
      cs.everWrong = true;
      return true; // caret does not advance
    }
  }

  // ghosts (purely visual): an opener typed correctly shows its closer ahead of the caret
  if (st.options.autoPairs) {
    const top = st.ghosts[st.ghosts.length - 1];
    if (top && key === top.ch && (correct || true)) st.ghosts.pop();
    else if (correct && CLOSER_OF[key] !== undefined && (!QUOTES.has(key) || !/[\p{L}\p{N}_]/u.test(prev))) {
      st.ghosts.push({ ch: CLOSER_OF[key]!, line: lineOf(st, i) });
    }
  }

  cs.typed = key;
  cs.correct = correct;
  if (!correct) cs.everWrong = true;
  st.pos = i + 1;
  if (key === "\n" || expected === "\n") {
    // Enter drops ghosts on the line
    const line = lineOf(st, i);
    st.ghosts = st.ghosts.filter((g) => g.line > line);
    if (st.options.autoIndent && correct) autoIndentAt(st, st.pos);
  }
  if (st.pos >= st.chars.length) finish(st, now);
  return true;
}

export function backspace(st: TypingState, now: number, word = false): boolean {
  if (st.finished || !st.options.allowBackspace) return false;
  if (st.pos === 0) return false;
  let p = st.pos;
  const step = () => {
    p--;
    while (p > 0 && st.chars[p]!.auto) p--;
    const c = st.chars[p]!;
    if (c.auto) return false;
    if (c.typed !== null && !c.correct) st.correctedErrors++;
    // removing an opener with its ghost
    if (st.options.autoPairs && c.correct && CLOSER_OF[c.ch] !== undefined) {
      const top = st.ghosts[st.ghosts.length - 1];
      if (top && top.ch === CLOSER_OF[c.ch]) st.ghosts.pop();
    }
    c.typed = null;
    c.correct = false;
    return true;
  };
  if (!step()) return false;
  if (word) {
    while (p > 0 && st.chars[p - 1]!.ch !== " " && st.chars[p - 1]!.ch !== "\n" && !st.chars[p - 1]!.auto) step();
  }
  st.pos = p;
  st.lastKeyAt = now;
  st.keystrokes.push({ t: now, key: "<BS>", pos: p, correct: true });
  return true;
}

export function finish(st: TypingState, now: number): void {
  if (st.finished) return;
  st.finished = true;
  st.endedAt = now;
}

export interface TypingResult {
  durationMs: number;
  grossWpm: number;
  netWpm: number;
  cpm: number;
  accuracy: number;
  consistency: number;
  rawErrors: number;
  correctedErrors: number;
  transpositions: number;
  maxCombo: number;
  wpmSeries: number[];
  typedChars: number;
  correctChars: number;
}

/** Compute metrics. `elapsedMs` overrides the duration (timed tests). */
export function results(st: TypingState, elapsedMs?: number): TypingResult {
  const start = st.startedAt ?? 0;
  const end = st.endedAt ?? (st.keystrokes[st.keystrokes.length - 1]?.t ?? start);
  const dur = Math.max(1, elapsedMs ?? end - start);
  let typed = 0;
  let correct = 0;
  for (const c of st.chars) {
    if (c.auto) continue;
    if (c.typed !== null) { typed++; if (c.correct) correct++; }
  }
  const minutes = dur / 60000;
  const grossWpm = typed / 5 / minutes;
  const netWpm = correct / 5 / minutes;
  const totalKeys = st.correctKeys + st.wrongKeys;
  const accuracy = totalKeys ? (st.correctKeys / totalKeys) * 100 : 100;
  // per-second raw WPM series
  const secs = Math.max(1, Math.ceil(dur / 1000));
  const perSec = new Array<number>(secs).fill(0);
  for (const k of st.keystrokes) {
    if (k.key === "<BS>") continue;
    const s = Math.min(secs - 1, Math.floor((k.t - start) / 1000));
    if (s >= 0) perSec[s]! += 1;
  }
  const wpmSeries = perSec.map((n) => n * 12); // chars/sec → wpm (×60/5)
  const consistency = consistencyOf(wpmSeries);
  return {
    durationMs: dur, grossWpm, netWpm, cpm: correct / minutes, accuracy, consistency,
    rawErrors: st.wrongKeys, correctedErrors: st.correctedErrors, transpositions: st.transpositions,
    maxCombo: st.maxCombo, wpmSeries, typedChars: typed, correctChars: correct,
  };
}

/** 100 - coefficient of variation (%), clamped to 0-100. */
export function consistencyOf(series: number[]): number {
  const vals = series.length > 2 ? series.slice(0, -1) : series;
  if (vals.length === 0) return 100;
  const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
  if (mean === 0) return 0;
  const sd = Math.sqrt(vals.reduce((a, b) => a + (b - mean) ** 2, 0) / vals.length);
  return Math.max(0, Math.min(100, 100 - (sd / mean) * 100));
}

/** Text typed so far as it would appear (for checking the final text equals the target). */
export function typedText(st: TypingState): string {
  return st.chars.map((c) => c.typed ?? "").join("");
}

/**
 * Target positions of the closers the ghost closers stand for, nearest first: the next unmatched
 * closer of each ghost's kind on the current line. -1 when the target has no such closer.
 * Lets the UI mark those characters instead of inserting extra text (which shifts the line).
 */
export function ghostTargets(st: TypingState): number[] {
  const out: number[] = [];
  const ghosts = [...st.ghosts].reverse(); // nearest first
  let g = 0;
  const stack: string[] = [];
  const openerOf: Record<string, string> = {};
  for (const [o, c] of Object.entries(CLOSER_OF)) if (o !== c) openerOf[c] = o;
  for (let j = st.pos; j < st.chars.length && g < ghosts.length; j++) {
    const c = st.chars[j]!.ch;
    if (c === "\n") break;
    const want = ghosts[g]!.ch;
    if (c === want && (stack.length === 0 || stack[stack.length - 1] !== openerOf[c])) { out.push(j); g++; continue; }
    if (openerOf[c] !== undefined) { if (stack[stack.length - 1] === openerOf[c]) stack.pop(); }
    else if (CLOSER_OF[c] !== undefined && CLOSER_OF[c] !== c) stack.push(c);
  }
  while (out.length < ghosts.length) out.push(-1);
  return out;
}

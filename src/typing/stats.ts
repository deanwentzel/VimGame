// Aggregating typing results into stored stats (per key, per bigram, confusions, error classes).

import type { Stats, TypingSession, KeyAgg, BigramAgg, ErrorClass } from "../types";
import type { TypingState, TypingResult } from "./engine";
import { todayKey } from "../rng";

export function emptyStats(): Stats {
  return {
    typing: [], vim: [], keys: {}, bigrams: {}, confusions: {},
    errorClasses: { wrong: 0, transposition: 0, "missed-shift": 0, "extra-shift": 0, missing: 0, extra: 0 },
    commandStats: {}, lookups: [], days: {}, pbs: {}, games: {}, daily: {},
  };
}

function addKey(map: Record<string, KeyAgg>, k: string, ok: boolean, ms: number): void {
  const a = map[k] ?? { n: 0, err: 0, latSum: 0, latN: 0 };
  a.n++;
  if (!ok) a.err++;
  if (ms > 0) { a.latSum += ms; a.latN++; }
  map[k] = a;
}

/** Fold one finished test into the stats (mutates). */
export function recordTyping(stats: Stats, st: TypingState, session: TypingSession): void {
  stats.typing.push(session);
  if (stats.typing.length > 500) stats.typing.splice(0, stats.typing.length - 500);
  for (const s of st.samples) {
    if (s.ch === "\n") continue;
    addKey(stats.keys, s.ch, s.ok, s.ms);
    if (s.prev && s.prev !== "\n") {
      const bg = s.prev + s.ch;
      const b: BigramAgg = stats.bigrams[bg] ?? { n: 0, err: 0, latSum: 0, latN: 0, trans: 0 };
      b.n++;
      if (!s.ok) b.err++;
      if (s.ms > 0) { b.latSum += s.ms; b.latN++; }
      stats.bigrams[bg] = b;
    }
  }
  for (const e of st.errors) {
    stats.errorClasses[e.cls as ErrorClass] = (stats.errorClasses[e.cls as ErrorClass] ?? 0) + 1;
    const key = `${e.expected}→${e.typed}`;
    stats.confusions[key] = (stats.confusions[key] ?? 0) + 1;
    if (e.cls === "transposition" && e.prev) {
      const bg = e.prev + e.expected;
      const b = stats.bigrams[bg];
      if (b) b.trans++;
    }
  }
  addDay(stats, session.durationMs, session.netWpm);
}

export function addDay(stats: Stats, ms: number, wpm = 0): void {
  const d = todayKey();
  const day = stats.days[d] ?? { minutes: 0, sessions: 0, bestWpm: 0 };
  void ms; // time is tracked by activity.ts
  day.sessions++;
  day.bestWpm = Math.max(day.bestWpm, wpm);
  stats.days[d] = day;
}

/** Personal-best key: separate per source/preset/language and length (spec §8.1a). */
export function pbKey(s: Pick<TypingSession, "source" | "preset" | "lang" | "mode" | "length">): string {
  return [s.source, s.preset ?? "-", s.lang ?? "-", s.mode, s.length].join("|");
}

/** Returns which PBs were beaten: speed and/or "best WPM at ≥ 97% accuracy". */
export function updatePbs(stats: Stats, s: TypingSession): { speed: boolean; accurate: boolean } {
  const k = pbKey(s);
  const res = { speed: false, accurate: false };
  const cur = stats.pbs[k];
  if (!cur || s.netWpm > cur.wpm) { stats.pbs[k] = { wpm: s.netWpm, acc: s.accuracy, at: s.createdAt }; res.speed = true; }
  if (s.accuracy >= 97) {
    const ka = k + "|acc97";
    const ca = stats.pbs[ka];
    if (!ca || s.netWpm > ca.wpm) { stats.pbs[ka] = { wpm: s.netWpm, acc: s.accuracy, at: s.createdAt }; res.accurate = true; }
  }
  return res;
}

export function weakBigrams(stats: Stats, n = 10, minSamples = 5): { bg: string; rate: number; lat: number; trans: number }[] {
  return Object.entries(stats.bigrams)
    .filter(([bg, b]) => b.n >= minSamples && !/\s/.test(bg))
    .map(([bg, b]) => ({ bg, rate: b.err / b.n, lat: b.latN ? b.latSum / b.latN : 0, trans: b.trans }))
    .sort((a, b) => (b.rate + b.trans * 0.05 + b.lat / 4000) - (a.rate + a.trans * 0.05 + a.lat / 4000))
    .slice(0, n);
}

export function weakKeys(stats: Stats, n = 10, minSamples = 5): { key: string; rate: number; lat: number }[] {
  return Object.entries(stats.keys)
    .filter(([k, a]) => a.n >= minSamples && k !== " ")
    .map(([key, a]) => ({ key, rate: a.err / a.n, lat: a.latN ? a.latSum / a.latN : 0 }))
    .sort((a, b) => (b.rate + b.lat / 4000) - (a.rate + a.lat / 4000))
    .slice(0, n);
}

export const SYMBOLS = [..."; : ' \" ( ) [ ] { } < > _ - = + | \\ / ? ! @ # $ % ^ & *".split(" ")];

export function sessionFrom(res: TypingResult, meta: Omit<TypingSession, "durationMs" | "grossWpm" | "netWpm" | "cpm" | "accuracy" | "consistency" | "rawErrors" | "correctedErrors" | "transpositions" | "maxCombo" | "wpmSeries">): TypingSession {
  return {
    ...meta,
    durationMs: Math.round(res.durationMs),
    grossWpm: round1(res.grossWpm), netWpm: round1(res.netWpm), cpm: Math.round(res.cpm),
    accuracy: round1(res.accuracy), consistency: round1(res.consistency),
    rawErrors: res.rawErrors, correctedErrors: res.correctedErrors, transpositions: res.transpositions,
    maxCombo: res.maxCombo, wpmSeries: res.wpmSeries.map((x) => Math.round(x)),
  };
}

const round1 = (x: number) => Math.round(x * 10) / 10;

// Spaced repetition (SM-2-like) per command (spec §11).

import type { SrsItem } from "./types";

const DAY = 86400000;

export function newItem(now = Date.now()): SrsItem {
  return { ease: 2.5, intervalDays: 0, dueAt: now, lastResult: null, streak: 0, lapses: 0, avgSolveMs: 0, reps: 0 };
}

/**
 * Update after an attempt. success + fast → interval grows (× ease); failure or very slow → lapse:
 * interval resets to 1 day, ease decreases (min 1.3).
 */
export function review(item: SrsItem | undefined, success: boolean, solveMs: number, expectedMs: number, now = Date.now()): SrsItem {
  const it = { ...(item ?? newItem(now)) };
  it.reps += 1;
  it.avgSolveMs = it.avgSolveMs ? Math.round(it.avgSolveMs * 0.7 + solveMs * 0.3) : solveMs;
  const slow = solveMs > expectedMs * 2.5;
  if (!success || slow) {
    it.lapses += success ? 0 : 1;
    it.streak = 0;
    it.intervalDays = 1;
    it.ease = Math.max(1.3, it.ease - (success ? 0.15 : 0.2));
    it.lastResult = success ? "pass" : "fail";
  } else {
    it.streak += 1;
    const fast = solveMs < expectedMs;
    if (it.intervalDays < 1) it.intervalDays = 1;
    else if (it.streak === 2) it.intervalDays = 3;
    else it.intervalDays = Math.round(it.intervalDays * it.ease * 10) / 10;
    it.ease = Math.min(3.0, it.ease + (fast ? 0.1 : 0));
    it.lastResult = "pass";
  }
  it.dueAt = now + it.intervalDays * DAY;
  return it;
}

/** Soft signal: repeated cheat-sheet lookups lower ease slightly (spec §11). */
export function lookupPenalty(item: SrsItem | undefined, lookupsThisWeek: number, now = Date.now()): SrsItem | undefined {
  if (!item || lookupsThisWeek < 3) return item;
  return { ...item, ease: Math.max(1.3, item.ease - 0.05), dueAt: Math.min(item.dueAt, now + DAY) };
}

export function isDue(item: SrsItem | undefined, now = Date.now()): boolean {
  return !!item && item.dueAt <= now;
}

export function mastered(item: SrsItem | undefined): boolean {
  return !!item && item.intervalDays >= 7 && item.lastResult === "pass";
}

export function dueList(items: Record<string, SrsItem>, now = Date.now()): string[] {
  return Object.entries(items).filter(([, it]) => it.dueAt <= now).sort((a, b) => a[1].dueAt - b[1].dueAt).map(([id]) => id);
}

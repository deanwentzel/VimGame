// Pure helpers for practice time and the daily goal (no DOM, no store), so they're unit-tested.

import type { Activity, DayAgg } from "./types";
import { todayKey } from "./rng";

export const ACTIVITY_LABEL: Record<Activity, string> = { lessons: "Lessons", typing: "Typing", vim: "Vim practice", games: "Games" };

/** Which practice area a route counts towards, or null when time there isn't practice. */
export function activityArea(path: string): Activity | null {
  if (/^\/lessons\/[\w-]+\/[\w-]+$/.test(path)) return "lessons";
  if (path === "/practice/typing") return "typing";
  if (/^\/practice\/(vimtest|drill|mixed|quiz|weak|sandbox|workspace)$/.test(path)) return "vim";
  if (/^\/games\/[\w-]+$/.test(path)) return "games";
  return null;
}

/**
 * Days in a row that met the goal. Today counts once it's met; until then the streak still
 * stands on yesterday, so it doesn't look broken in the morning.
 */
export function goalStreak(days: Record<string, DayAgg>, goal: number, now = new Date()): number {
  const met = (k: string) => (days[k]?.minutes ?? 0) >= Math.max(goal, 1) - 1e-9;
  const d = new Date(now);
  if (!met(todayKey(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (met(todayKey(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

/** Longest run of goal days ever. */
export function bestGoalStreak(days: Record<string, DayAgg>, goal: number): number {
  const keys = Object.keys(days).filter((k) => days[k]!.minutes >= Math.max(goal, 1) - 1e-9).sort();
  let best = 0, run = 0, prev = "";
  for (const k of keys) {
    const p = new Date(k + "T12:00:00");
    p.setDate(p.getDate() - 1);
    run = prev === todayKey(p) ? run + 1 : 1;
    best = Math.max(best, run);
    prev = k;
  }
  return best;
}

/** "45 s", "7 min", "1 h 5 min". */
export function fmtMinutes(min: number): string {
  if (min < 1) return `${Math.round(min * 60)} s`;
  const m = Math.floor(min);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`;
}

/** The last `n` day keys, oldest first. */
export function lastDays(n: number, now = new Date()): string[] {
  const out: string[] = [];
  const d = new Date(now);
  for (let i = 0; i < n; i++) { out.unshift(todayKey(d)); d.setDate(d.getDate() - 1); }
  return out;
}

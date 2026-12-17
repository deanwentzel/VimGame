// Active practice time. Counts a second when the tab is visible, you're on a practice page
// (lessons, practice, games) and you've pressed a key, clicked or scrolled within the last minute.
// Saved into stats.days[today].minutes (and byArea) every 15 s and when the tab hides.

import { store, settings } from "./app";
import { currentPath } from "./router";
import { todayKey } from "./rng";
import { activityArea, fmtMinutes } from "./time";
import { toast } from "./ui/dom";
import { sound } from "./ui/sound";
import type { Activity } from "./types";

const IDLE_MS = 60_000, TICK_MS = 1000, FLUSH_MS = 15_000;

let lastInput = 0;
let lastTick = 0;
let lastFlush = 0;
let pending: Partial<Record<Activity, number>> = {}; // ms not yet saved
let pendingDay = "";
let active = false;
const listeners = new Set<() => void>();

const pendingMs = () => Object.values(pending).reduce((a, b) => a + b, 0);

/** Minutes practised today, including time not saved yet. */
export function todayMinutes(): number {
  return (store.data.stats.days[todayKey()]?.minutes ?? 0) + (pendingDay === todayKey() ? pendingMs() / 60000 : 0);
}
/** Today's minutes per area, including unsaved time. */
export function todayByArea(): Partial<Record<Activity, number>> {
  const out = { ...store.data.stats.days[todayKey()]?.byArea };
  if (pendingDay === todayKey()) for (const [a, ms] of Object.entries(pending)) out[a as Activity] = (out[a as Activity] ?? 0) + ms / 60000;
  return out;
}
/** True while time is being counted (shown in the header). */
export const isCounting = (): boolean => active;
export function onTimeChange(fn: () => void): () => void { listeners.add(fn); return () => listeners.delete(fn); }

export function flushTime(): void {
  const ms = pendingMs();
  lastFlush = Date.now();
  if (!ms || !pendingDay) return;
  const p = pending, day = pendingDay;
  pending = {};
  store.update("stats", (s) => {
    const d = (s.days[day] ??= { minutes: 0, sessions: 0, bestWpm: 0 });
    d.minutes += ms / 60000;
    d.byArea ??= {};
    for (const [a, v] of Object.entries(p)) d.byArea[a as Activity] = (d.byArea[a as Activity] ?? 0) + v / 60000;
  });
}

function tick(): void {
  const now = Date.now();
  const dt = Math.min(now - (lastTick || now), 2 * TICK_MS);
  lastTick = now;
  const area = activityArea(currentPath());
  const wasActive = active;
  active = !!area && document.visibilityState !== "hidden" && now - lastInput < IDLE_MS;
  if (active && area) {
    const day = todayKey();
    if (pendingDay && day !== pendingDay) flushTime(); // midnight: close out yesterday
    pendingDay = day;
    const goal = settings().dailyGoal;
    const before = todayMinutes();
    pending[area] = (pending[area] ?? 0) + dt;
    if (goal > 0 && before < goal && todayMinutes() >= goal) {
      toast(`Daily goal reached: ${fmtMinutes(goal)} today!`, "good", 4000);
      sound("success");
      flushTime();
    }
  }
  if (now - lastFlush >= FLUSH_MS) flushTime();
  if (active || wasActive) for (const fn of listeners) fn();
}

export function installActivity(): void {
  const mark = () => { lastInput = Date.now(); };
  for (const ev of ["keydown", "pointerdown", "wheel"]) document.addEventListener(ev, mark, { capture: true, passive: true });
  let lastMove = 0;
  document.addEventListener("pointermove", () => { const n = Date.now(); if (n - lastMove > 2000) { lastMove = n; mark(); } }, { passive: true });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flushTime(); });
  window.addEventListener("pagehide", flushTime);
  lastFlush = Date.now();
  const t = setInterval(tick, TICK_MS) as unknown as { unref?: () => void };
  t.unref?.(); // don't keep test runners alive
}

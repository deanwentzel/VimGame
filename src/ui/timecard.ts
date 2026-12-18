// "Today" practice-time card (home and stats) and the 7-day bar strip.

import { h } from "./dom";
import { store, settings } from "../app";
import { todayMinutes, todayByArea } from "../activity";
import { ACTIVITY_LABEL, fmtMinutes, goalStreak, bestGoalStreak, lastDays } from "../time";
import { todayKey } from "../rng";
import type { Activity } from "../types";
import { achievementsPill } from "./achievements-view";

export function weekBars(): HTMLElement {
  const days = store.data.stats.days, goal = settings().dailyGoal, today = todayKey();
  const keys = lastDays(7);
  const mins = keys.map((k) => (k === today ? todayMinutes() : days[k]?.minutes ?? 0));
  const max = Math.max(goal, ...mins, 1);
  return h("div", { class: "time-bars", role: "img", "aria-label": `Practice minutes, last 7 days: ${mins.map((m) => Math.round(m)).join(", ")}` },
    ...keys.map((k, i) => {
      const m = mins[i]!;
      const day = new Date(k + "T12:00:00").toLocaleDateString(undefined, { weekday: "short" });
      return h("div", { class: `time-bar${goal && m >= goal ? " met" : ""}${k === today ? " today" : ""}`, title: `${k}: ${fmtMinutes(m)}` },
        h("span", null, m >= 1 ? String(Math.floor(m)) : ""), h("div", { class: "b", style: `height:${(m / max) * 100}%` }), h("span", null, day));
    }));
}

export function todayCard(cls = ""): HTMLElement {
  const goal = settings().dailyGoal, min = todayMinutes();
  const days = store.data.stats.days;
  const streak = goal ? goalStreak({ ...days, [todayKey()]: { minutes: min, sessions: 0, bestWpm: 0 } }, goal) : 0;
  const best = goal ? Math.max(streak, bestGoalStreak(days, goal)) : 0;
  const areas = Object.entries(todayByArea()).filter(([, m]) => m >= 0.05).sort((a, b) => b[1] - a[1]) as [Activity, number][];
  const left = goal - min;
  return h("div", { class: `card stack${cls ? " " + cls : ""}` },
    h("div", { class: "row spread" }, h("h2", { style: "margin:0" }, "Today"), h("div", { class: "row" }, streak ? h("span", { class: "pill accent" }, `${streak}-day goal streak`) : null, achievementsPill())),
    h("div", { class: "row", style: "gap:0.6rem;align-items:baseline" }, h("span", { class: "big" }, fmtMinutes(min)), goal ? h("span", { class: "dim" }, `of ${goal} min goal`) : null),
    goal ? h("div", { class: "goal-bar", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": String(goal), "aria-valuenow": String(Math.floor(min)) }, h("div", { style: `width:${Math.min(100, (min / goal) * 100)}%` })) : null,
    h("p", { class: "dim", style: "margin:0" }, goal ? (left > 0 ? `${fmtMinutes(left)} to go.` : "Goal reached. Nice work!") : "No daily goal set (Settings → Practice).",
      best > 1 ? ` Best streak: ${best} days.` : ""),
    areas.length ? h("div", { class: "row" }, ...areas.map(([a, m]) => h("span", { class: "pill" }, `${ACTIVITY_LABEL[a]} ${fmtMinutes(m)}`))) : null,
    weekBars(),
    h("p", { class: "dim", style: "margin:0;font-size:0.85em" }, "Counts time in lessons, practice and games while you're active (paused after a minute with no input)."));
}

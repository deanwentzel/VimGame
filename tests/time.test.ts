import { test } from "node:test";
import assert from "node:assert/strict";
import { activityArea, goalStreak, bestGoalStreak, fmtMinutes, lastDays } from "../src/time";
import { todayKey } from "../src/rng";
import type { DayAgg } from "../src/types";

test("time: routes map to practice areas", () => {
  assert.equal(activityArea("/lessons/t1/t1-l1"), "lessons");
  assert.equal(activityArea("/lessons"), null, "the lesson list isn't practice");
  assert.equal(activityArea("/practice/typing"), "typing");
  assert.equal(activityArea("/practice/drill"), "vim");
  assert.equal(activityArea("/practice/workspace"), "vim");
  assert.equal(activityArea("/games/snake"), "games");
  assert.equal(activityArea("/games"), null);
  assert.equal(activityArea("/stats"), null);
  assert.equal(activityArea("/"), null);
});

const day = (minutes: number): DayAgg => ({ minutes, sessions: 1, bestWpm: 0 });
const ago = (n: number, now: Date) => { const d = new Date(now); d.setDate(d.getDate() - n); return todayKey(d); };

test("time: goal streak counts consecutive goal days and survives an unfinished today", () => {
  const now = new Date(2026, 5, 15, 9);
  const days = { [ago(1, now)]: day(12), [ago(2, now)]: day(10), [ago(3, now)]: day(4), [ago(4, now)]: day(30) };
  assert.equal(goalStreak(days, 10, now), 2, "today not met yet: yesterday's streak stands");
  assert.equal(goalStreak({ ...days, [ago(0, now)]: day(10) }, 10, now), 3, "today met: counts");
  assert.equal(goalStreak({ [ago(2, now)]: day(20) }, 10, now), 0, "a missed day breaks it");
  assert.equal(bestGoalStreak({ ...days, [ago(5, now)]: day(10), [ago(6, now)]: day(11) }, 10), 3);
});

test("time: formatting and day lists", () => {
  assert.equal(fmtMinutes(0.5), "30 s");
  assert.equal(fmtMinutes(7.9), "7 min");
  assert.equal(fmtMinutes(65), "1 h 5 min");
  assert.equal(fmtMinutes(120), "2 h");
  const now = new Date(2026, 0, 2, 12);
  assert.deepEqual(lastDays(3, now), ["2025-12-31", "2026-01-01", "2026-01-02"]);
});

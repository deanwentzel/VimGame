import { test } from "node:test";
import assert from "node:assert/strict";
import { ACHIEVEMENTS, newlyEarned } from "../src/achievements";
import { defaultData, mergeArea } from "../src/store";
import { ALL_LESSONS } from "../src/data/lessons";
import { todayKey } from "../src/rng";

test("achievements: ids are unique and nothing is earned on a fresh start", () => {
  assert.equal(new Set(ACHIEVEMENTS.map((a) => a.id)).size, ACHIEVEMENTS.length);
  assert.deepEqual(newlyEarned(defaultData()), []);
});

test("achievements: earned from lessons, typing, games and time; recorded ones aren't repeated", () => {
  const d = defaultData();
  const l = ALL_LESSONS[0]!;
  d.progress.lessons[l.id] = { tasks: {}, completed: true, stars: 3, bestScore: 100 };
  d.stats.typing.push({ netWpm: 65, accuracy: 100, durationMs: 30000 } as never);
  d.stats.games.snake = { best: 320, runs: [] };
  d.stats.games["bughunt:easy"] = { best: 10, runs: [] };
  d.stats.days[todayKey()] = { minutes: 75, sessions: 1, bestWpm: 65 };
  const ids = newlyEarned(d).map((a) => a.id);
  for (const id of ["first-lesson", "three-stars", "first-test", "wpm-40", "wpm-60", "acc-100", "snake-300", "goal-1", "hours-1"]) assert.ok(ids.includes(id), id);
  for (const id of ["wpm-80", "all-lessons", "bughunt-3000", "streak-3", "hours-10", "games-5"]) assert.ok(!ids.includes(id), id);
  for (const id of ids) d.meta.achievements[id] = 1;
  assert.deepEqual(newlyEarned(d), []);
});

test("achievements: import merge keeps the earliest time", () => {
  const a = defaultData().meta, b = defaultData().meta;
  a.achievements = { x: 50, y: 10 };
  b.achievements = { x: 20, z: 5 };
  mergeArea("meta", a, b);
  assert.deepEqual(a.achievements, { x: 20, y: 10, z: 5 });
});

test("achievements: the game list matches the Games page", async () => {
  const { ALL_GAMES } = await import("../src/achievements");
  const src = (await import("node:fs")).readFileSync("src/pages/games.ts", "utf8");
  const ids = [...src.matchAll(/^\s*\["([\w-]+)", "/gm)].map((m) => m[1]);
  assert.deepEqual([...ids].sort(), [...ALL_GAMES].sort());
});

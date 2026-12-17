// Achievements: pure checks over saved data (no DOM, no store), so they're unit-tested.
// Earned ones are remembered in meta.achievements (id -> time earned).

import type { StoreData } from "./types";
import { TRACKS, ALL_LESSONS } from "./data/lessons";
import { goalStreak, bestGoalStreak } from "./time";
import { todayKey } from "./rng";

export interface Achievement { id: string; icon: string; title: string; desc: string; check: (d: StoreData) => boolean }

const lessonsDone = (d: StoreData) => ALL_LESSONS.filter((l) => d.progress.lessons[l.id]?.completed).length;
const stars = (d: StoreData) => Object.values(d.progress.lessons).reduce((a, l) => a + (l.stars ?? 0), 0);
const perfectTasks = (d: StoreData) => Object.values(d.progress.lessons).reduce((a, l) => a + Object.values(l.tasks).filter((t) => t.stars >= 3).length, 0);
const bestWpm = (d: StoreData, minAcc = 0) => Math.max(0, ...d.stats.typing.filter((t) => t.accuracy >= minAcc && t.durationMs >= 15000).map((t) => t.netWpm));
const totalMin = (d: StoreData) => Object.values(d.stats.days).reduce((a, x) => a + x.minutes, 0);
const gameBest = (d: StoreData, id: string) => d.stats.games[id]?.best ?? 0;
const gamesPlayed = (d: StoreData) => new Set(Object.keys(d.stats.games).map((k) => k.split(":")[0])).size;
const goal = (d: StoreData) => d.settings.dailyGoal || 10;
const streakBest = (d: StoreData) => Math.max(goalStreak(d.stats.days, goal(d)), bestGoalStreak(d.stats.days, goal(d)));
function dailyStreakBest(d: StoreData): number {
  const keys = Object.keys(d.stats.daily).filter((k) => d.stats.daily[k]!.done).sort();
  let best = 0, run = 0, prev = "";
  for (const k of keys) {
    const p = new Date(k + "T12:00:00"); p.setDate(p.getDate() - 1);
    run = prev === todayKey(p) ? run + 1 : 1; best = Math.max(best, run); prev = k;
  }
  return best;
}

/** Every game id (kept here rather than imported, so this module stays free of page code). */
export const ALL_GAMES = ["daily", "shooter", "shooter-vim", "overflow", "ghost", "snake", "jumphunt", "objdrop", "registers", "dotgolf", "search", "bughunt"];

export const ACHIEVEMENTS: Achievement[] = [
  // lessons
  { id: "first-lesson", icon: "🎓", title: "First steps", desc: "Complete your first lesson.", check: (d) => lessonsDone(d) >= 1 },
  { id: "lessons-10", icon: "📚", title: "Getting the hang of it", desc: "Complete 10 lessons.", check: (d) => lessonsDone(d) >= 10 },
  { id: "track-done", icon: "🛤", title: "Track finished", desc: "Complete every lesson in one track.", check: (d) => TRACKS.some((t) => t.lessons.every((l) => d.progress.lessons[l.id]?.completed)) },
  { id: "all-lessons", icon: "🏁", title: "Graduate", desc: "Complete every lesson.", check: (d) => lessonsDone(d) >= ALL_LESSONS.length },
  { id: "three-stars", icon: "⭐", title: "Flawless lesson", desc: "Earn 3 stars on a lesson.", check: (d) => Object.values(d.progress.lessons).some((l) => l.stars >= 3) },
  { id: "stars-50", icon: "🌟", title: "Star collector", desc: "Earn 50 lesson stars.", check: (d) => stars(d) >= 50 },
  { id: "par-25", icon: "⛳", title: "On par", desc: "Solve 25 tasks at par or better (3 stars).", check: (d) => perfectTasks(d) >= 25 },
  { id: "par-100", icon: "⛳", title: "Vim golfer", desc: "Solve 100 tasks at par or better.", check: (d) => perfectTasks(d) >= 100 },
  // typing
  { id: "first-test", icon: "⌨", title: "Warmed up", desc: "Finish a typing test.", check: (d) => d.stats.typing.length >= 1 },
  { id: "wpm-40", icon: "🚲", title: "40 WPM", desc: "Reach 40 net WPM in a test of 15 s or more.", check: (d) => bestWpm(d) >= 40 },
  { id: "wpm-60", icon: "🏎", title: "60 WPM", desc: "Reach 60 net WPM.", check: (d) => bestWpm(d) >= 60 },
  { id: "wpm-80", icon: "🚀", title: "80 WPM", desc: "Reach 80 net WPM.", check: (d) => bestWpm(d) >= 80 },
  { id: "wpm-100", icon: "⚡", title: "Triple digits", desc: "Reach 100 net WPM.", check: (d) => bestWpm(d) >= 100 },
  { id: "acc-100", icon: "🎯", title: "Clean run", desc: "Finish a typing test of 15 s or more with 100% accuracy.", check: (d) => bestWpm(d, 100) > 0 },
  { id: "tests-50", icon: "🔁", title: "Regular", desc: "Finish 50 typing tests.", check: (d) => d.stats.typing.length >= 50 },
  // vim practice and games
  { id: "first-vimtest", icon: "✎", title: "Editor tested", desc: "Finish a Vim test or drill.", check: (d) => d.stats.vim.some((v) => v.kind === "vim-test" || v.kind === "drill" || v.kind === "quiz") },
  { id: "daily-1", icon: "📅", title: "Daily habit", desc: "Finish a daily challenge.", check: (d) => Object.values(d.stats.daily).some((x) => x.done) },
  { id: "daily-7", icon: "🗓", title: "Week of dailies", desc: "Finish the daily challenge 7 days in a row.", check: (d) => dailyStreakBest(d) >= 7 },
  { id: "games-5", icon: "🕹", title: "Arcade regular", desc: "Play 5 different games.", check: (d) => gamesPlayed(d) >= 5 },
  { id: "snake-300", icon: "🐍", title: "Long snake", desc: "Score 300 in Snake.", check: (d) => gameBest(d, "snake") >= 300 },
  { id: "jumphunt-1000", icon: "🦘", title: "Kangaroo", desc: "Score 1000 in Jump Hunt.", check: (d) => gameBest(d, "jumphunt") >= 1000 },
  { id: "search-800", icon: "🔎", title: "Search party", desc: "Score 800 in Search & Rescue.", check: (d) => gameBest(d, "search") >= 800 },
  { id: "objdrop-2000", icon: "🧱", title: "Object permanence", desc: "Score 2000 in Object Drop.", check: (d) => gameBest(d, "objdrop") >= 2000 },
  { id: "registers-1000", icon: "🗂", title: "Juggler", desc: "Score 1000 in Register Juggler.", check: (d) => gameBest(d, "registers") >= 1000 },
  { id: "dotgolf-1200", icon: "🏌", title: "Hole in dot", desc: "Score 1200 in Dot Golf.", check: (d) => gameBest(d, "dotgolf") >= 1200 },
  { id: "all-games", icon: "🎮", title: "Completionist", desc: "Play every game at least once.", check: (d) => ALL_GAMES.every((g) => Object.keys(d.stats.games).some((k) => k.split(":")[0] === g) || (g === "daily" && Object.keys(d.stats.daily).length > 0)) },
  { id: "bughunt-3000", icon: "🐞", title: "Exterminator", desc: "Score 3000 in Bug Hunt.", check: (d) => gameBest(d, "bughunt") >= 3000 },
  // time
  { id: "goal-1", icon: "✅", title: "Goal!", desc: "Reach your daily practice goal.", check: (d) => Object.values(d.stats.days).some((x) => x.minutes >= goal(d)) },
  { id: "streak-3", icon: "🔥", title: "On a roll", desc: "Reach your daily goal 3 days in a row.", check: (d) => streakBest(d) >= 3 },
  { id: "streak-7", icon: "🔥", title: "One week", desc: "Reach your daily goal 7 days in a row.", check: (d) => streakBest(d) >= 7 },
  { id: "streak-30", icon: "🏆", title: "One month", desc: "Reach your daily goal 30 days in a row.", check: (d) => streakBest(d) >= 30 },
  { id: "hours-1", icon: "⏱", title: "First hour", desc: "Practise for 1 hour in total.", check: (d) => totalMin(d) >= 60 },
  { id: "hours-10", icon: "⌛", title: "Ten hours", desc: "Practise for 10 hours in total.", check: (d) => totalMin(d) >= 600 },
];

/** Achievements earned now that aren't recorded yet. */
export function newlyEarned(d: StoreData): Achievement[] {
  const have = d.meta.achievements ?? {};
  return ACHIEVEMENTS.filter((a) => !have[a.id] && a.check(d));
}

// Lesson progress, unlocking, attempt recording and SRS updates (spec §7.1, §10, §11).

import type { Lesson, Task, TaskAttempt, WsTask } from "./types";
import { store, settings } from "./app";
import { TRACKS, ALL_LESSONS, lessonById } from "./data/lessons";
import { commandById } from "./data/commands";
import { stars as starCount, taskPassed, taskScore, lessonComplete, expectedMs } from "./scoring";
import { review } from "./srs";
import { uid, todayKey } from "./rng";

export type AnyTask = Task | WsTask;

export function lessonTaskIds(lessonId: string, tasks: AnyTask[]): string[] {
  return tasks.filter((t) => t.lessonId === lessonId).map((t) => t.id);
}

export function isLessonComplete(lessonId: string): boolean {
  return !!store.data.progress.lessons[lessonId]?.completed;
}

export function isLessonUnlocked(lessonId: string): boolean {
  if (settings().unlockAll) return true;
  const idx = ALL_LESSONS.findIndex((l) => l.id === lessonId);
  if (idx <= 0) return true;
  // Anything up to the furthest lesson you've worked on stays open, so lessons added to the course
  // later never lock lessons you'd already reached.
  if (idx <= furthestLessonIndex()) return true;
  // linear within a track; a track's first lesson needs the previous track's last lesson
  return isLessonComplete(ALL_LESSONS[idx - 1]!.id);
}

function furthestLessonIndex(): number {
  const done = store.data.progress.lessons;
  let max = -1;
  ALL_LESSONS.forEach((l, i) => { if (done[l.id]) max = i; });
  return max;
}

export function isTrackUnlocked(trackId: string): boolean {
  const t = TRACKS.find((x) => x.id === trackId);
  return !!t && isLessonUnlocked(t.lessons[0]!.id);
}

/** Next lesson to continue: the first unlocked, incomplete one. */
export function nextLesson(): Lesson | undefined {
  const last = store.data.progress.lastLesson;
  if (last && !isLessonComplete(last) && isLessonUnlocked(last)) return lessonById(last);
  return ALL_LESSONS.find((l) => isLessonUnlocked(l.id) && !isLessonComplete(l.id));
}

/** Command ids a task practises: lesson commands whose keys appear in the solution. */
export function taskCommands(task: AnyTask): string[] {
  const lesson = lessonById(task.lessonId);
  if (!lesson) return [];
  const sol = task.solutions[0] ?? "";
  const ids = lesson.commandIds.filter((id) => {
    const c = commandById(id);
    if (!c) return false;
    const core = c.keys.replace(/\{[^}]*\}/g, "").replace(/^[nvix]:/, "");
    return core.length > 0 && sol.includes(core);
  });
  return ids.length ? ids : lesson.commandIds.slice(0, 1);
}

export interface AttemptResult { passed: boolean; stars: number; score: number; firstPass: boolean; lessonCompleted: boolean }

export function recordAttempt(task: AnyTask, keystrokes: number, ms: number, hints: number, revealed: boolean, route: string, totalTasks: number): AttemptResult {
  const passed = taskPassed(task.par, keystrokes, revealed);
  const st = passed ? starCount(task.par, keystrokes, hints, revealed) : 0;
  const score = Math.round(taskScore(task.par, keystrokes, ms, hints, revealed));
  let firstPass = false, lessonCompleted = false;
  store.update("progress", (p) => {
    const att: TaskAttempt = { id: uid(), createdAt: Date.now(), taskId: task.id, keystrokes, par: task.par, ms, passed, hints, revealed };
    p.attempts.push(att);
    if (p.attempts.length > 2000) p.attempts.splice(0, p.attempts.length - 2000);
    p.lastLesson = task.lessonId;
    const lp = (p.lessons[task.lessonId] ??= { tasks: {}, completed: false, stars: 0, bestScore: 0 });
    const prev = lp.tasks[task.id];
    firstPass = passed && !prev?.passed;
    lp.tasks[task.id] = {
      passed: !!prev?.passed || passed,
      bestKeys: prev ? Math.min(prev.bestKeys, keystrokes) : keystrokes,
      stars: Math.max(prev?.stars ?? 0, st),
      bestRoute: !prev || keystrokes < prev.bestKeys ? route : prev.bestRoute,
    };
    const ts = Object.values(lp.tasks);
    const nPassed = ts.filter((x) => x.passed).length;
    const wasComplete = lp.completed;
    lp.completed = lp.completed || lessonComplete(nPassed, totalTasks);
    if (lp.completed && !wasComplete) { lp.completedAt = Date.now(); lessonCompleted = true; }
    const starSum = ts.reduce((a, x) => a + x.stars, 0);
    lp.stars = Math.round(starSum / Math.max(1, totalTasks));
    lp.bestScore = Math.max(lp.bestScore, Math.round(ts.reduce((a, x) => a + (x.passed ? x.stars * 333 : 0), 0) / Math.max(1, totalTasks)));
  });
  const cmds = taskCommands(task);
  store.update("srs", (s) => {
    for (const id of cmds) s[id] = review(s[id], passed && hints === 0 && !revealed, ms, expectedMs(task.par));
  });
  store.update("stats", (s) => {
    for (const id of cmds) {
      const c = (s.commandStats[id] ??= { attempts: 0, success: 0, msSum: 0 });
      c.attempts++;
      if (passed) c.success++;
      c.msSum += ms;
    }
    s.days[todayKey()] ??= { minutes: 0, sessions: 0, bestWpm: 0 }; // time is tracked by activity.ts
  });
  return { passed, stars: st, score, firstPass, lessonCompleted };
}

/** Record a cheat-sheet lookup (soft SRS signal, spec §11, §13). */
export function recordLookup(cmdId: string): void {
  if (!settings().logLookups) return;
  store.update("stats", (s) => {
    s.lookups.push({ id: uid(), cmd: cmdId, at: Date.now() });
    if (s.lookups.length > 1000) s.lookups.splice(0, s.lookups.length - 1000);
  });
}

export function totalStars(): number {
  return Object.values(store.data.progress.lessons).reduce((a, l) => a + Object.values(l.tasks).reduce((b, t) => b + t.stars, 0), 0);
}

/** Commands from lessons the user has unlocked (for tests, drills, games). */
export function unlockedCommandIds(): string[] {
  const ids = new Set<string>();
  for (const l of ALL_LESSONS) if (isLessonUnlocked(l.id)) for (const c of l.commandIds) ids.add(c);
  return [...ids];
}

export function unlockedLessonIds(): string[] {
  return ALL_LESSONS.filter((l) => isLessonUnlocked(l.id)).map((l) => l.id);
}

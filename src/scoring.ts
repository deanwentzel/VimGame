// Scoring, stars and combos (spec §10).

export function efficiency(par: number, keystrokes: number): number {
  if (par <= 0) return 1;
  return par / Math.max(par, keystrokes);
}

/** ★ completed; ★★ efficiency ≥ 0.6; ★★★ efficiency ≥ 0.85 and no hints/reveal. */
export function stars(par: number, keystrokes: number, hintsUsed: number, revealed: boolean): number {
  if (revealed) return 1;
  const e = efficiency(par, keystrokes);
  if (e >= 0.85 && hintsUsed === 0) return 3;
  if (e >= 0.6) return 2;
  return 1;
}

/** Expected time for a task: par * 0.6 s + 5 s. */
export function expectedMs(par: number): number {
  return (par * 0.6 + 5) * 1000;
}

/** 0.7-1.0 depending on time relative to the expected time. */
export function speedFactor(par: number, ms: number): number {
  const exp = expectedMs(par);
  if (ms <= exp) return 1;
  const ratio = ms / exp;
  return Math.max(0.7, 1 - (ratio - 1) * 0.15);
}

export function taskScore(par: number, keystrokes: number, ms: number, hintsUsed: number, revealed: boolean): number {
  if (revealed) return 0;
  const s = 1000 * efficiency(par, keystrokes) * speedFactor(par, ms) - hintsUsed * 150;
  return Math.max(0, Math.round(s));
}

/** Pass rule (spec §7.1, revised): within par × 3 keystrokes and not revealed. */
export function taskPassed(par: number, keystrokes: number, revealed: boolean): boolean {
  return !revealed && keystrokes <= par * 3;
}

/** Lesson completion: at least 90% of tasks passed, rounded up. */
export function lessonComplete(passed: number, total: number): boolean {
  if (total === 0) return false;
  return passed >= Math.ceil(total * 0.9);
}

/** Clean-streak combo multiplier tiers at 10/25/50/100. */
export function comboMultiplier(combo: number): number {
  if (combo >= 100) return 5;
  if (combo >= 50) return 4;
  if (combo >= 25) return 3;
  if (combo >= 10) return 2;
  return 1;
}

export function wpm(chars: number, ms: number): number {
  if (ms <= 0) return 0;
  return chars / 5 / (ms / 60000);
}

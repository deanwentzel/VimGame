// Shared game plumbing (spec §12): fixed-timestep loop, pause (Alt+m, visible button, tab blur),
// difficulty, high scores and run history.

import { h, button } from "../ui/dom";
import { store, reducedMotion } from "../app";
import { onHotkey } from "../hotkeys";
import { uid, todayKey } from "../rng";

export type Difficulty = "easy" | "normal" | "hard";
export const DIFF_SPEED: Record<Difficulty, number> = { easy: 0.7, normal: 1, hard: 1.4 };

export interface GameCtx {
  root: HTMLElement;
  difficulty: Difficulty;
  /** Call when the run ends. */
  end: (score: number, acc: number, extra?: Node) => void;
}

/** Fixed-timestep loop at 60 updates/s. Returns controls; render runs once per frame. */
export function gameLoop(update: (dt: number) => void, render: () => void): { pause: () => void; resume: () => void; stop: () => void; paused: () => boolean } {
  const STEP = 1000 / 60;
  let acc = 0, last = 0, raf = 0, paused = false, stopped = false;
  const frame = (t: number) => {
    if (stopped) return;
    if (!last) last = t;
    acc += Math.min(250, t - last);
    last = t;
    if (!paused) { while (acc >= STEP) { update(STEP / 1000); acc -= STEP; } render(); } else acc = 0;
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return {
    pause: () => { paused = true; },
    resume: () => { paused = false; last = 0; },
    stop: () => { stopped = true; cancelAnimationFrame(raf); },
    paused: () => paused,
  };
}

/** Pause overlay wiring: Alt+m, the Pause button and losing focus pause; returns cleanup. */
export function pausable(area: HTMLElement, loop: ReturnType<typeof gameLoop>, refocus: () => void): { el: HTMLElement; cleanup: () => void; toggle: () => void } {
  const overlay = h("div", { class: "game-pause", hidden: true }, h("div", { class: "card stack", style: "text-align:center" },
    h("h2", null, "Paused"), button("Resume", () => toggle(false), "btn primary"), h("a", { class: "btn", href: "#/games" }, "Quit to games")));
  area.appendChild(overlay);
  const toggle = (pause = !loop.paused()) => {
    if (pause) { loop.pause(); overlay.hidden = false; (overlay.querySelector("button") as HTMLElement | null)?.focus(); }
    else { loop.resume(); overlay.hidden = true; refocus(); }
  };
  const btn = button("Pause", () => toggle(), "btn small");
  const off = onHotkey("menu", () => toggle());
  const blur = () => { if (!loop.paused()) toggle(true); };
  window.addEventListener("blur", blur);
  document.addEventListener("visibilitychange", blur);
  return { el: btn, toggle, cleanup: () => { off(); window.removeEventListener("blur", blur); document.removeEventListener("visibilitychange", blur); loop.stop(); } };
}

export function recordGame(id: string, score: number, acc: number, ms: number): boolean {
  let best = false;
  store.update("stats", (s) => {
    const g = (s.games[id] ??= { best: 0, runs: [] });
    best = score > g.best;
    g.best = Math.max(g.best, score);
    g.runs.push({ id: uid(), at: Date.now(), score, acc: Math.round(acc) });
    if (g.runs.length > 100) g.runs.splice(0, g.runs.length - 100);
    const d = (s.days[todayKey()] ??= { minutes: 0, sessions: 0, bestWpm: 0 });
    d.sessions++; // time is tracked by activity.ts
  });
  return best;
}

export function shake(el: HTMLElement): void {
  if (reducedMotion() || !store.data.settings.screenShake) return;
  el.classList.remove("shake");
  void el.offsetWidth;
  el.classList.add("shake");
}

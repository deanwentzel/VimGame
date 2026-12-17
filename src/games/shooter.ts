// Space shooter (spec §12.1). Typing variant: words fall; type the first letter to lock on, finish
// the word to shoot it. Vim variant: each enemy is a junk line in a small buffer; clear it with
// the commands it names before it lands.

import { h } from "../ui/dom";
import { store, settings } from "../app";
import { gameLoop, pausable, shake, DIFF_SPEED, type GameCtx } from "./common";
import { mulberry32, pick, type Rng } from "../rng";
import { identifier } from "../typing/textgen";
import { COMMON_WORDS, PROGRAMMING_WORDS } from "../data/texts/words";
import { weakKeys, SYMBOLS } from "../typing/stats";
import { comboMultiplier } from "../scoring";
import { sound } from "../ui/sound";
import { TASKS } from "../data/tasks/index";
import { isLessonUnlocked } from "../progress";
import { TaskPlayer } from "../pages/taskplayer";
import type { Task } from "../types";

const TOKENS = ["=>", "{}", "[]", "()", "!==", "===", "&&", "||", "?.", "??", "::", "->", "<=", ">=", "+=", "...", "`${x}`", ".map(x => x)", "fn()", "arr[i]", "obj.key", "#include", "$HOME", "i++", "x?.y", "'a'", "\"b\"", "a_b", "!ok", "@decorator", "%s", "a | b", "x ^ y", "*ptr", "&ref", "~/.config", "<div>", "</p>", "len(xs)", "self.x"];

export function enemyWord(rng: Rng, wave: number, code: boolean, weakSyms: string[]): string {
  if (code) {
    const r = rng();
    if (weakSyms.length && r < 0.2) { const s = pick(rng, weakSyms); const t = TOKENS.filter((x) => x.includes(s)); if (t.length) return pick(rng, t); }
    if (r < 0.45) return pick(rng, TOKENS);
    if (r < 0.8 || wave < 3) return wave < 2 ? pick(rng, PROGRAMMING_WORDS) : identifier(rng);
    return identifier(rng) + pick(rng, ["()", ".length", "[0]", " = 0", "?.id"]);
  }
  const list = COMMON_WORDS.slice(0, Math.min(COMMON_WORDS.length, 200 + wave * 100));
  return pick(rng, list);
}

interface Enemy { word: string; x: number; y: number; typed: number; el: HTMLElement; boss: boolean }

export function typingShooter(ctx: GameCtx): () => void {
  const rng = mulberry32(Date.now() % 1e9);
  const code = settings().textSource === "code";
  const weakSyms = weakKeys(store.data.stats, 10).map((k) => k.key).filter((k) => SYMBOLS.includes(k));
  const speed = DIFF_SPEED[ctx.difficulty];
  const field = h("div", { class: "shooter-field" });
  const hud = h("div", { class: "game-hud" });
  const area = h("div", { class: "game-area", tabindex: 0, role: "application", "aria-label": "Space shooter. Type the falling words." }, hud, field, h("div", { class: "ship", "aria-hidden": "true" }, "▲"));
  let enemies: Enemy[] = [];
  let target: Enemy | null = null;
  let wave = 1, killed = 0, score = 0, combo = 0, best = 0, lives = 3, shield = 0, hits = 0, misses = 0, spawnT = 0, waveLeft = 8, t0 = performance.now(), over = false;

  const spawn = () => {
    const boss = waveLeft === 1 && wave % 3 === 0;
    const word = boss ? Array.from({ length: 3 }, () => enemyWord(rng, wave, code, weakSyms)).join(" ") : enemyWord(rng, wave, code, weakSyms);
    const el = h("div", { class: "enemy" + (boss ? " boss" : "") });
    const e: Enemy = { word, x: 5 + rng() * 70, y: -5, typed: 0, el, boss };
    field.appendChild(el);
    enemies.push(e);
    paintEnemy(e);
    waveLeft--;
  };
  const paintEnemy = (e: Enemy) => {
    e.el.replaceChildren(h("span", { class: "hit" }, e.word.slice(0, e.typed)), e.word.slice(e.typed));
    e.el.classList.toggle("locked", e === target);
  };
  const kill = (e: Enemy) => {
    e.el.remove();
    enemies = enemies.filter((x) => x !== e);
    if (target === e) target = null;
  };
  const update = (dt: number) => {
    if (over) return;
    spawnT -= dt;
    if (waveLeft > 0 && spawnT <= 0) { spawn(); spawnT = Math.max(0.8, 2.6 - wave * 0.15) / speed; }
    if (waveLeft <= 0 && !enemies.length) { wave++; waveLeft = 8 + wave * 2; spawnT = 1.5; sound("level"); }
    const v = (4 + wave * 0.7) * speed;
    for (const e of [...enemies]) {
      e.y += (e.boss ? v * 0.5 : v) * dt;
      if (e.y >= 88) {
        kill(e);
        if (shield > 0) shield--; else { lives--; shake(area); sound("error"); }
        combo = 0;
        if (lives <= 0) { over = true; finish(); }
      }
    }
  };
  const render = () => {
    for (const e of enemies) { e.el.style.left = `${e.x}%`; e.el.style.top = `${e.y}%`; }
    hud.replaceChildren(h("span", null, `wave ${wave}`), h("span", null, `score ${score}`), h("span", null, `${"♥".repeat(Math.max(0, lives))}${shield ? " ⛨".repeat(shield) : ""}`),
      h("span", null, `acc ${hits + misses ? Math.round((hits / (hits + misses)) * 100) : 100}%`), h("span", null, combo >= 5 ? `combo ${combo} ×${comboMultiplier(combo)}` : ""), pause.el);
  };
  area.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1 || over || loop.paused()) return;
    e.preventDefault();
    const ch = e.key;
    if (!target) {
      const cands = enemies.filter((x) => x.word[0] === ch).sort((a, b) => b.y - a.y);
      target = cands[0] ?? null;
      if (!target) { misses++; combo = 0; sound("error"); return; }
    }
    if (target.word[target.typed] === ch) {
      hits++; target.typed++; combo++; best = Math.max(best, combo);
      sound("click");
      if (target.typed >= target.word.length) {
        score += Math.round(target.word.length * 10 * comboMultiplier(combo) * (target.boss ? 3 : 1));
        killed++;
        if (killed % 10 === 0 && shield < 2) shield++;
        sound("hit");
        kill(target);
      } else paintEnemy(target);
    } else {
      misses++; combo = 0; sound("error");
      target.typed = 0; paintEnemy(target); target = null;
      for (const x of enemies) paintEnemy(x);
    }
  });
  const finish = () => {
    loop.stop();
    ctx.end(score, hits + misses ? (hits / (hits + misses)) * 100 : 0, h("p", null, `Wave ${wave} · ${killed} destroyed · best combo ${best} · ${Math.round((performance.now() - t0) / 1000)} s`));
  };
  const loop = gameLoop(update, render);
  const pause = pausable(area, loop, () => area.focus());
  ctx.root.replaceChildren(area);
  setTimeout(() => area.focus(), 20);
  return pause.cleanup;
}

/** Vim variant: one enemy task at a time with a falling timer bar; wrong edits cost integrity. */
export function vimShooter(ctx: GameCtx): () => void {
  const rng = mulberry32(Date.now() % 1e9);
  let pool = TASKS.filter((t) => isLessonUnlocked(t.lessonId) && !t.goalEvents && !t.goalCursor && /^t[2-6]-/.test(t.lessonId));
  if (pool.length < 5) pool = TASKS.filter((t) => /^t[23]-/.test(t.lessonId) && !t.goalEvents && !t.goalCursor);
  const speed = DIFF_SPEED[ctx.difficulty];
  const hud = h("div", { class: "game-hud" });
  const bar = h("div", { class: "fall-bar" }, h("div"));
  const holder = h("div", { style: "padding:0.6rem" });
  const area = h("div", { class: "game-area", tabindex: -1 }, hud, bar, holder);
  let integrity = 100, score = 0, killed = 0, combo = 0, wave = 1, timeLeft = 1, limit = 1, solved = 0, failed = 0, over = false;
  let player: TaskPlayer | null = null;
  const t0 = performance.now();
  const next = () => {
    if (over) return;
    const task: Task = pick(rng, pool);
    limit = Math.max(6, (4 + task.par * 1.3) / speed - wave * 0.3);
    timeLeft = limit;
    player = new TaskPlayer(task, { label: "Enemy buffer", onDone: (o) => {
      if (o.failed) { failed++; integrity -= 20; combo = 0; shake(area); sound("error"); }
      else {
        solved++; killed++; combo++;
        const over3 = o.keystrokes > task.par * 2;
        if (over3) integrity -= 5;
        score += Math.round((100 * Math.min(1, task.par / o.keystrokes) + 50 * (timeLeft / limit)) * comboMultiplier(combo * 5));
        sound("hit");
        if (killed % 5 === 0) { wave++; sound("level"); }
      }
      if (integrity <= 0) { over = true; finish(); return; }
      setTimeout(next, 250);
    } });
    holder.replaceChildren(player.el);
    player.focus();
  };
  const update = (dt: number) => {
    if (over || !player) return;
    timeLeft -= dt;
    if (timeLeft <= 0) { timeLeft = 0; const p = player; player = null; p.skip(); }
  };
  const render = () => {
    (bar.firstChild as HTMLElement).style.width = `${Math.max(0, (timeLeft / limit) * 100)}%`;
    hud.replaceChildren(h("span", null, `wave ${wave}`), h("span", null, `score ${score}`), h("span", { class: integrity < 40 ? "bad" : "" }, `integrity ${Math.max(0, integrity)}%`), h("span", null, `${killed} cleared`), pause.el);
  };
  const finish = () => {
    loop.stop();
    ctx.end(score, solved + failed ? (solved / (solved + failed)) * 100 : 0, h("p", null, `${killed} enemies cleared · wave ${wave} · ${Math.round((performance.now() - t0) / 1000)} s`));
  };
  const loop = gameLoop(update, render);
  const pause = pausable(area, loop, () => player?.focus());
  ctx.root.replaceChildren(area);
  next();
  return pause.cleanup;
}


// hjkl Snake: steer with h j k l, eat the food, don't run into yourself. Easy wraps at the edges;
// normal and hard have solid walls. Arrow keys only work when "Allow arrow keys" is on in Settings.

import { h } from "../ui/dom";
import { settings } from "../app";
import { gameLoop, pausable, shake, DIFF_SPEED, type GameCtx } from "./common";
import { mulberry32 } from "../rng";
import { sound } from "../ui/sound";
import { Board, hjklLegend } from "./board";
import { newSnake, turnSnake, stepSnake, keyDir, type Dir } from "./grid";

const W = 24, H = 16;
const ARROW_GLYPH: Record<Dir, string> = { h: "◀", j: "▼", k: "▲", l: "▶" };

export function snakeGame(ctx: GameCtx): () => void {
  const rng = mulberry32(Date.now() % 1e9);
  const speed = DIFF_SPEED[ctx.difficulty];
  const wrap = ctx.difficulty === "easy";
  const s = newSnake(W, H, wrap, rng);
  const board = new Board(W, H, "Snake board");
  const hud = h("div", { class: "game-hud" });
  const msg = h("div", { class: "grid-msg", "aria-live": "polite" }, "Press h, j, k or l to start");
  const area = h("div", { class: "game-area grid-game", tabindex: 0, role: "application", "aria-label": "Snake. Steer with h j k l." },
    hud, h("div", { class: "grid-wrap" }, board.el, msg),
    hjklLegend(wrap ? "Edges wrap around on easy." : "Walls are solid."));
  let started = false, over = false, score = 0, good = 0, bad = 0, tick = 0, elapsed = 0, best = s.body.length;

  const tickRate = () => Math.min(16, 6 + s.eaten * 0.3) * speed; // moves per second
  const update = (dt: number) => {
    if (!started || over) return;
    elapsed += dt;
    tick += dt;
    const every = 1 / tickRate();
    while (tick >= every && !over) {
      tick -= every;
      const r = stepSnake(s, rng);
      if (r === "eat" || r === "full") {
        score += 10 * (1 + Math.floor(s.eaten / 5));
        best = Math.max(best, s.body.length + s.grow);
        sound(s.eaten % 5 === 0 ? "level" : "hit");
      }
      if (r === "dead") { shake(area); sound("error"); finish("You crashed."); }
      if (r === "full") finish("You filled the whole board!");
    }
  };
  const render = () => {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) board.set(x, y, "");
    if (s.food) board.set(s.food[0], s.food[1], "food", "●");
    s.body.forEach(([x, y], i) => board.set(x, y, i === 0 ? "snake head" : "snake", i === 0 ? ARROW_GLYPH[s.queue[0] ?? s.dir] : ""));
    hud.replaceChildren(h("span", null, `score ${score}`), h("span", null, `length ${s.body.length}`), h("span", null, `speed ${tickRate().toFixed(1)}/s`),
      h("span", null, `${Math.floor(elapsed)} s`), pause.el);
  };
  area.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || over || loop.paused()) return;
    const d = keyDir(e.key, settings().allowArrows);
    if (!d) return;
    e.preventDefault();
    if (d === "arrow") { bad++; sound("error"); msg.textContent = "Use h j k l (arrow keys are off in Settings)"; msg.hidden = false; return; }
    good++;
    if (!started) { started = true; msg.hidden = true; }
    turnSnake(s, d);
    if (msg.textContent?.startsWith("Use")) msg.hidden = true;
  });
  const finish = (why: string) => {
    over = true;
    loop.stop();
    ctx.end(score, good + bad ? (good / (good + bad)) * 100 : 100,
      h("p", null, `${why} You ate ${s.eaten}, grew to length ${best} and lasted ${Math.floor(elapsed)} s.`));
  };
  const loop = gameLoop(update, render);
  const pause = pausable(area, loop, () => area.focus());
  ctx.root.replaceChildren(area);
  setTimeout(() => area.focus(), 20);
  return pause.cleanup;
}

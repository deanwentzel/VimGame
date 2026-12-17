// Bug Hunt: a maze game steered with h j k l. You are the cursor; collect every bit (·) while bugs
// (ж) hunt you. A debugger (◆) lets you squash bugs for a few seconds. Clear the maze to level up.
// Vim motions work too: a count dashes (3l = exactly 3 cells, at double speed, then stop) and
// w / b run along the corridor to the next junction (b turns around first).

import { h } from "../ui/dom";
import { settings } from "../app";
import { gameLoop, pausable, shake, DIFF_SPEED, type GameCtx } from "./common";
import { mulberry32 } from "../rng";
import { sound } from "../ui/sound";
import { Board, hjklLegend } from "./board";
import { MAZES, parseMaze, isWall, step, itemsLeft, distances, bugDir, keyDir, samePos, dashPath, corridorPath, OPPOSITE, type Dir, type Maze, type Pos } from "./grid";

interface Bug { pos: Pos; prev: Pos; start: Pos; dir: Dir | null; t: number; wait: number; smart: number; scared: boolean }

const SMART = [0.8, 0.55, 0.35, 0.65];

export function bugHunt(ctx: GameCtx): () => void {
  const rng = mulberry32(Date.now() % 1e9);
  const speed = DIFF_SPEED[ctx.difficulty];
  const smartness = ctx.difficulty === "easy" ? 0.7 : ctx.difficulty === "hard" ? 1.15 : 1;
  const playerSpeed = ctx.difficulty === "hard" ? 8 : 7; // cells per second
  let level = 1, lives = 3, score = 0, good = 0, bad = 0, squashed = 0, bits = 0, elapsed = 0;
  let started = false, over = false, freeze = 0, scaredT = 0, chain = 0;
  let m: Maze = parseMaze(MAZES[0]!);
  let me = { pos: m.player, prev: m.player, dir: null as Dir | null, want: null as Dir | null, t: 0, path: [] as Pos[] };
  let count = "", dashes = 0;
  let bugs: Bug[] = [];

  const board = new Board(m.w, m.h, "Bug Hunt maze");
  const hud = h("div", { class: "game-hud" });
  const msg = h("div", { class: "grid-msg", "aria-live": "polite" }, "Press h, j, k or l to start");
  const area = h("div", { class: "game-area grid-game", tabindex: 0, role: "application", "aria-label": "Bug Hunt. Move with h j k l." },
    hud, h("div", { class: "grid-wrap" }, board.el, msg), hjklLegend("· bit 10 · ◆ debugger 50 · squash bugs while it lasts"),
    h("p", { class: "dim grid-legend" }, h("span", null, h("kbd", null, "3l"), " dash exactly 3 cells (fast)"), h("span", null, h("kbd", null, "w"), " run to the next junction"), h("span", null, h("kbd", null, "b"), " turn around and run back")));

  const placeActors = () => {
    me = { pos: m.player, prev: m.player, dir: null, want: me.want, t: 0, path: [] };
    bugs = m.bugs.map((p, i) => ({ pos: p, prev: p, start: p, dir: null, t: 0, wait: 1 + i * 2.5, smart: Math.min(0.95, SMART[i % SMART.length]! * smartness), scared: false }));
    scaredT = 0;
  };
  const loadLevel = () => {
    m = parseMaze(MAZES[(level - 1) % MAZES.length]!);
    placeActors();
  };
  const say = (text: string, secs: number) => { msg.textContent = text; msg.hidden = false; freeze = secs; };

  const bugSpeed = (b: Bug) => Math.min(playerSpeed * 0.95, 4.5 * speed * (1 + 0.07 * (level - 1))) * (b.scared ? 0.55 : 1);

  const collide = (): boolean => {
    for (const b of bugs) {
      if (b.wait > 0) continue;
      const hit = samePos(b.pos, me.pos) || (samePos(b.prev, me.pos) && samePos(me.prev, b.pos));
      if (!hit) continue;
      if (b.scared) {
        chain++; squashed++;
        score += 100 * 2 ** chain;
        sound("combo");
        b.pos = b.prev = b.start; b.dir = null; b.wait = 3; b.scared = false;
        continue;
      }
      lives--;
      shake(area); sound("error");
      if (lives <= 0) { finish("The bugs got you."); return true; }
      placeActors();
      say(`${lives} ${lives === 1 ? "life" : "lives"} left. Ready…`, 1.4);
      return true;
    }
    return false;
  };

  const movePlayer = (): boolean => {
    if (me.path.length) {
      const q = me.path.shift()!;
      me.dir = (["h", "j", "k", "l"] as Dir[]).find((d) => samePos(step(me.pos, d), q)) ?? me.dir;
      me.prev = me.pos;
      me.pos = q;
      if (!me.path.length) me.want = null; // a counted move stops, like in Vim
    } else {
      if (me.want && !isWall(m, step(me.pos, me.want))) me.dir = me.want;
      if (!me.dir || isWall(m, step(me.pos, me.dir))) return false;
      me.prev = me.pos;
      me.pos = step(me.pos, me.dir);
    }
    const i = me.pos[1] * m.w + me.pos[0];
    const item = m.items[i];
    if (item) {
      m.items[i] = "";
      if (item === ".") { score += 10; bits++; }
      else {
        score += 50;
        scaredT = Math.max(3, 8 - level);
        chain = 0;
        for (const b of bugs) if (b.wait <= 0) { b.scared = true; if (b.dir) b.dir = null; }
        sound("level");
      }
      if (!itemsLeft(m)) {
        score += 250 * level;
        level++;
        sound("success");
        loadLevel();
        say(`Level ${level}`, 1.6);
      }
    }
    return true;
  };

  const update = (dt: number) => {
    if (!started || over) return;
    elapsed += dt;
    if (freeze > 0) { freeze -= dt; if (freeze <= 0) msg.hidden = true; return; }
    if (scaredT > 0) { scaredT -= dt; if (scaredT <= 0) for (const b of bugs) b.scared = false; }

    me.t += dt;
    while (me.t >= 1 / (me.path.length ? playerSpeed * 2 : playerSpeed)) {
      me.t -= 1 / (me.path.length ? playerSpeed * 2 : playerSpeed);
      const counted = me.path.length > 0;
      if (!movePlayer()) { me.t = 0; break; }
      if (counted && !me.path.length) me.dir = null;
      if (freeze > 0 || over) return; // level cleared
      if (collide()) return;
    }

    let dist: number[] | null = null;
    for (const b of bugs) {
      if (b.wait > 0) { b.wait -= dt; continue; }
      b.t += dt;
      const every = 1 / bugSpeed(b);
      while (b.t >= every) {
        b.t -= every;
        dist ??= distances(m, me.pos);
        const d = bugDir(m, b.pos, b.dir, dist, rng, b.scared ? 0.7 : b.smart, b.scared);
        if (!d) break;
        b.dir = d; b.prev = b.pos; b.pos = step(b.pos, d);
        if (collide()) return;
      }
    }
  };

  const render = () => {
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
      const i = y * m.w + x;
      if (m.walls[i]) board.set(x, y, "wall");
      else if (m.items[i] === ".") board.set(x, y, "bit", "·");
      else if (m.items[i] === "*") board.set(x, y, "power", "◆");
      else board.set(x, y, "");
    }
    for (const b of bugs) if (b.wait <= 0 || !started) board.set(b.pos[0], b.pos[1], b.scared ? (scaredT < 1.5 ? "bug scared blink" : "bug scared") : "bug", "ж");
    board.set(me.pos[0], me.pos[1], "me");
    hud.replaceChildren(h("span", null, `level ${level}`), h("span", null, `score ${score}`), h("span", null, "♥".repeat(Math.max(0, lives))),
      h("span", null, `${itemsLeft(m)} left`), h("span", null, scaredT > 0 ? `debugger ${scaredT.toFixed(1)} s` : ""), h("span", { class: "accent" }, count ? `${count}…` : ""), pause.el);
  };

  area.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || over || loop.paused()) return;
    if (/^[0-9]$/.test(e.key) && !(e.key === "0" && !count)) { e.preventDefault(); count = (count + e.key).slice(-2); return; }
    if (e.key === "Escape") { count = ""; return; }
    if ((e.key === "w" || e.key === "b") && started && freeze <= 0) {
      e.preventDefault();
      const dir = me.dir ?? me.want;
      count = "";
      if (!dir) { msg.textContent = "Pick a direction with h j k l first"; msg.hidden = false; return; }
      const d = e.key === "w" ? dir : OPPOSITE[dir];
      me.path = corridorPath(m, me.pos, d);
      if (me.path.length) { good++; dashes++; me.want = null; me.dir = d; }
      return;
    }
    const d = keyDir(e.key, settings().allowArrows);
    if (!d) return;
    e.preventDefault();
    if (d === "arrow") { bad++; sound("error"); msg.textContent = "Use h j k l (arrow keys are off in Settings)"; msg.hidden = false; return; }
    good++;
    const n = Number(count || "0");
    count = "";
    if (n > 1 && started && freeze <= 0) {
      me.path = dashPath(m, me.pos, d, n);
      if (me.path.length) { dashes++; me.want = null; me.dir = d; }
      return;
    }
    me.path = [];
    me.want = d;
    if (!started) { started = true; msg.hidden = true; }
    else if (freeze <= 0) msg.hidden = true;
  });

  const finish = (why: string) => {
    over = true;
    loop.stop();
    ctx.end(score, good + bad ? (good / (good + bad)) * 100 : 100,
      h("p", null, `${why} You reached level ${level}, collected ${bits} bits, squashed ${squashed} bugs and made ${dashes} motion jumps in ${Math.floor(elapsed)} s.`));
  };

  loadLevel();
  const loop = gameLoop(update, render);
  const pause = pausable(area, loop, () => area.focus());
  ctx.root.replaceChildren(area);
  setTimeout(() => area.focus(), 20);
  return pause.cleanup;
}

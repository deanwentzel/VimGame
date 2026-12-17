// Pure logic for the hjkl grid games (Snake and Bug Hunt). No DOM here, so it is unit-tested.

import type { Rng } from "../rng";

export type Dir = "h" | "j" | "k" | "l";
export type Pos = [number, number]; // [x, y]
export const DIRS: Dir[] = ["h", "j", "k", "l"];
export const DELTA: Record<Dir, Pos> = { h: [-1, 0], j: [0, 1], k: [0, -1], l: [1, 0] };
export const OPPOSITE: Record<Dir, Dir> = { h: "l", l: "h", j: "k", k: "j" };
const ARROWS: Record<string, Dir> = { ArrowLeft: "h", ArrowDown: "j", ArrowUp: "k", ArrowRight: "l" };

/** A keydown's direction: "h"…"l", "arrow" for an arrow key when arrows are off, or null. */
export function keyDir(key: string, allowArrows: boolean): Dir | "arrow" | null {
  if (key === "h" || key === "j" || key === "k" || key === "l") return key;
  const a = ARROWS[key];
  if (!a) return null;
  return allowArrows ? a : "arrow";
}

export const samePos = (a: Pos, b: Pos): boolean => a[0] === b[0] && a[1] === b[1];

// ---------------------------------------------------------------- Snake

export interface SnakeState {
  w: number; h: number; wrap: boolean;
  body: Pos[]; // head first
  dir: Dir;
  queue: Dir[]; // up to 2 buffered turns, so quick "jl" turns aren't lost
  food: Pos | null;
  grow: number;
  eaten: number;
}

export function newSnake(w: number, h: number, wrap: boolean, rng: Rng): SnakeState {
  const y = Math.floor(h / 2), x = Math.floor(w / 3);
  const s: SnakeState = { w, h, wrap, body: [[x, y], [x - 1, y], [x - 2, y]], dir: "l", queue: [], food: null, grow: 0, eaten: 0 };
  s.food = placeFood(s, rng);
  return s;
}

/** Queue a turn. Returns false when it's ignored (same direction or a U-turn). */
export function turnSnake(s: SnakeState, d: Dir): boolean {
  const last = s.queue[s.queue.length - 1] ?? s.dir;
  if (d === last || d === OPPOSITE[last] || s.queue.length >= 2) return false;
  s.queue.push(d);
  return true;
}

export function placeFood(s: SnakeState, rng: Rng): Pos | null {
  const taken = new Set(s.body.map(([x, y]) => y * s.w + x));
  const free: number[] = [];
  for (let i = 0; i < s.w * s.h; i++) if (!taken.has(i)) free.push(i);
  if (!free.length) return null;
  const i = free[Math.floor(rng() * free.length)]!;
  return [i % s.w, Math.floor(i / s.w)];
}

/** Advance one tick: "move", "eat", "dead" (wall or own tail) or "full" (board filled). */
export function stepSnake(s: SnakeState, rng: Rng): "move" | "eat" | "dead" | "full" {
  s.dir = s.queue.shift() ?? s.dir;
  const [dx, dy] = DELTA[s.dir];
  let x = s.body[0]![0] + dx, y = s.body[0]![1] + dy;
  if (s.wrap) { x = (x + s.w) % s.w; y = (y + s.h) % s.h; }
  else if (x < 0 || y < 0 || x >= s.w || y >= s.h) return "dead";
  // The tail moves out of the way this tick unless the snake is growing.
  const solid = s.grow > 0 ? s.body : s.body.slice(0, -1);
  if (solid.some((p) => p[0] === x && p[1] === y)) return "dead";
  s.body.unshift([x, y]);
  if (s.grow > 0) s.grow--; else s.body.pop();
  if (s.food && samePos(s.food, [x, y])) {
    s.eaten++;
    s.grow++;
    s.food = placeFood(s, rng);
    return s.food ? "eat" : "full";
  }
  return "move";
}

// ---------------------------------------------------------------- Bug Hunt mazes

export interface Maze {
  w: number; h: number;
  walls: boolean[];
  items: ("" | "." | "*")[]; // "." bit, "*" debugger power-up
  player: Pos;
  bugs: Pos[];
}

/** Each row is the left half plus the centre column; the right half is mirrored. */
const mirror = (rows: string[]): string[] => rows.map((r) => r + [...r.slice(0, -1)].reverse().join(""));

// "#" wall, "." bit, "*" power-up, "P" player start, "B" bug start (mirrored, so they come in pairs),
// "C" one bug on the centre column, " " empty floor.
export const MAZES: string[][] = [
  mirror([
    "###########",
    "#*.........",
    "#.###.###.#",
    "#...#...#..",
    "###.#.#.#.#",
    "#.....#....",
    "#.###...#B#",
    "#...#.#.#..",
    "#.#.#.#...#",
    "#.#...#.#.P",
    "#.#.###.#.#",
    "#*.........",
    "###########",
  ]),
  mirror([
    "###########",
    "#.........#",
    "#.#.#####..",
    "#*#.....#.#",
    "#.###.#.#..",
    "#.....#...C",
    "###.#.###.#",
    "#...#..B...",
    "#.#.##.##.#",
    "#.#.......P",
    "#.####.#.##",
    "#*.....#...",
    "###########",
  ]),
];

export function parseMaze(rows: string[]): Maze {
  const h = rows.length, w = rows[0]!.length;
  const m: Maze = { w, h, walls: [], items: [], player: [0, 0], bugs: [] };
  rows.forEach((row, y) => {
    if (row.length !== w) throw new Error(`maze row ${y} has ${row.length} columns, expected ${w}`);
    [...row].forEach((c, x) => {
      m.walls.push(c === "#");
      m.items.push(c === "." ? "." : c === "*" ? "*" : "");
      if (c === "P") m.player = [x, y];
      if (c === "B" || c === "C") m.bugs.push([x, y]);
    });
  });
  return m;
}

export const isWall = (m: Maze, [x, y]: Pos): boolean => x < 0 || y < 0 || x >= m.w || y >= m.h || m.walls[y * m.w + x]!;
export const step = ([x, y]: Pos, d: Dir): Pos => [x + DELTA[d][0], y + DELTA[d][1]];
export const itemsLeft = (m: Maze): number => m.items.filter(Boolean).length;

/** Steps from `from` to every floor cell (-1 = unreachable). */
export function distances(m: Maze, from: Pos): number[] {
  const dist = new Array<number>(m.w * m.h).fill(-1);
  const q: Pos[] = [from];
  dist[from[1] * m.w + from[0]] = 0;
  for (let i = 0; i < q.length; i++) {
    const p = q[i]!;
    for (const d of DIRS) {
      const n = step(p, d);
      if (isWall(m, n) || dist[n[1] * m.w + n[0]]! >= 0) continue;
      dist[n[1] * m.w + n[0]] = dist[p[1] * m.w + p[0]]! + 1;
      q.push(n);
    }
  }
  return dist;
}

/**
 * A bug's next direction. It never reverses unless it is in a dead end. With probability `smart`
 * it takes the step that gets closest to the player (or, when scared, farthest away); otherwise a
 * random open direction.
 */
export function bugDir(m: Maze, pos: Pos, dir: Dir | null, distToPlayer: number[], rng: Rng, smart: number, scared: boolean): Dir | null {
  const open = DIRS.filter((d) => !isWall(m, step(pos, d)));
  if (!open.length) return null;
  const forward = dir ? open.filter((d) => d !== OPPOSITE[dir]) : open;
  const opts = forward.length ? forward : open;
  if (rng() >= smart) return opts[Math.floor(rng() * opts.length)]!;
  const score = (d: Dir) => { const [x, y] = step(pos, d); const v = distToPlayer[y * m.w + x]!; return v < 0 ? 1e9 : v; };
  return opts.reduce((best, d) => ((scared ? score(d) > score(best) : score(d) < score(best)) ? d : best));
}

// ---------------------------------------------------------------- Bug Hunt motions (counts, w/b)

const openDirs = (m: Maze, p: Pos): Dir[] => DIRS.filter((d) => !isWall(m, step(p, d)));
/** A junction: a cell with three or four ways out. */
export const isJunction = (m: Maze, p: Pos): boolean => openDirs(m, p).length >= 3;

/** `3l`: up to n cells in a straight line, stopping early at a wall. */
export function dashPath(m: Maze, from: Pos, d: Dir, n: number): Pos[] {
  const out: Pos[] = [];
  let p = from;
  for (let i = 0; i < n; i++) {
    const q = step(p, d);
    if (isWall(m, q)) break;
    out.push(q); p = q;
  }
  return out;
}

/**
 * `w` / `b`: run along the corridor (following its bends) until the next junction or dead end,
 * like a word motion. `w` keeps the current direction; `b` turns around first.
 */
export function corridorPath(m: Maze, from: Pos, d: Dir, limit = 60): Pos[] {
  const out: Pos[] = [];
  let p = from, dir = d;
  if (isWall(m, step(p, dir))) return out;
  while (out.length < limit) {
    p = step(p, dir);
    out.push(p);
    if (isJunction(m, p)) break;
    const ways = openDirs(m, p).filter((x) => x !== OPPOSITE[dir]);
    if (ways.length !== 1) break; // dead end
    dir = ways[0]!;
  }
  return out;
}

import { test } from "node:test";
import assert from "node:assert/strict";
import { keyDir, newSnake, turnSnake, stepSnake, MAZES, parseMaze, distances, bugDir, isWall, step, itemsLeft, type SnakeState } from "../src/games/grid";
import { mulberry32 } from "../src/rng";

test("grid games: keys map to directions", () => {
  assert.equal(keyDir("h", false), "h");
  assert.equal(keyDir("l", true), "l");
  assert.equal(keyDir("ArrowUp", true), "k");
  assert.equal(keyDir("ArrowUp", false), "arrow");
  assert.equal(keyDir("x", false), null);
  assert.equal(keyDir("H", false), null);
});

const snake = (body: [number, number][], dir: SnakeState["dir"] = "l", wrap = false): SnakeState =>
  ({ w: 6, h: 4, wrap, body, dir, queue: [], food: null, grow: 0, eaten: 0 });

test("snake: moves, turns, ignores U-turns and buffers two turns", () => {
  const rng = mulberry32(1);
  const s = snake([[2, 1], [1, 1], [0, 1]]);
  assert.equal(stepSnake(s, rng), "move");
  assert.deepEqual(s.body, [[3, 1], [2, 1], [1, 1]]);
  assert.equal(turnSnake(s, "h"), false, "no reversing into yourself");
  assert.equal(turnSnake(s, "l"), false, "same direction is a no-op");
  assert.equal(turnSnake(s, "j"), true);
  assert.equal(turnSnake(s, "h"), true, "j then h is a quick U-turn over two ticks");
  assert.equal(turnSnake(s, "k"), false, "only two turns are buffered");
  stepSnake(s, rng);
  assert.deepEqual(s.body[0], [3, 2]);
  stepSnake(s, rng);
  assert.deepEqual(s.body[0], [2, 2]);
});

test("snake: eating grows, walls kill, wrap wraps, tail tip is not solid", () => {
  const rng = mulberry32(2);
  const s = snake([[2, 1], [1, 1], [0, 1]]);
  s.food = [3, 1];
  assert.equal(stepSnake(s, rng), "eat");
  assert.equal(s.eaten, 1);
  stepSnake(s, rng);
  assert.equal(s.body.length, 4);
  assert.ok(s.food && !s.body.some((p) => p[0] === s.food![0] && p[1] === s.food![1]), "food lands on a free cell");

  const wall = snake([[5, 0], [4, 0], [3, 0]]);
  assert.equal(stepSnake(wall, rng), "dead");
  const wrap = snake([[5, 0], [4, 0], [3, 0]], "l", true);
  assert.equal(stepSnake(wrap, rng), "move");
  assert.deepEqual(wrap.body[0], [0, 0]);

  // A 2x2 loop: the head may move into the cell the tail is leaving.
  const loop = snake([[1, 1], [1, 2], [2, 2], [2, 1]], "k");
  loop.queue = ["l"];
  assert.equal(stepSnake(loop, rng), "move");
  const bite = snake([[1, 1], [1, 2], [2, 2], [2, 1]], "k");
  bite.queue = ["l"]; bite.grow = 1;
  assert.equal(stepSnake(bite, rng), "dead", "a growing tail stays put");

  const start = newSnake(24, 16, false, rng);
  assert.equal(start.body.length, 3);
  assert.ok(start.food);
});

test("bug hunt mazes: well formed, closed, every bit reachable", () => {
  for (const [n, rows] of MAZES.entries()) {
    const m = parseMaze(rows);
    assert.ok(!isWall(m, m.player), `maze ${n}: player starts on floor`);
    assert.ok(m.bugs.length >= 2, `maze ${n}: has bugs`);
    for (let x = 0; x < m.w; x++) assert.ok(isWall(m, [x, 0]) && isWall(m, [x, m.h - 1]), `maze ${n}: closed top/bottom`);
    for (let y = 0; y < m.h; y++) assert.ok(isWall(m, [0, y]) && isWall(m, [m.w - 1, y]), `maze ${n}: closed sides`);
    const dist = distances(m, m.player);
    m.items.forEach((it, i) => { if (it) assert.ok(dist[i]! >= 0, `maze ${n}: item at ${i % m.w},${Math.floor(i / m.w)} is reachable`); });
    for (const b of m.bugs) assert.ok(dist[b[1] * m.w + b[0]]! > 0, `maze ${n}: bug can reach the player`);
    assert.ok(itemsLeft(m) > 40, `maze ${n}: enough bits`);
    assert.ok(m.items.includes("*"), `maze ${n}: has a debugger`);
  }
});

test("bug hunt: smart bugs chase, scared bugs flee, no reversing", () => {
  const m = parseMaze([
    "#######",
    "#.....#",
    "#######",
  ]);
  const rng = mulberry32(3);
  const dist = distances(m, [5, 1]);
  assert.equal(bugDir(m, [3, 1], null, dist, rng, 1, false), "l", "chases toward the player");
  assert.equal(bugDir(m, [3, 1], null, dist, rng, 1, true), "h", "flees when scared");
  assert.equal(bugDir(m, [3, 1], "l", dist, rng, 1, true), "l", "won't reverse in a corridor");
  assert.equal(bugDir(m, [1, 1], "h", dist, rng, 1, false), "l", "reverses only at a dead end");
  assert.deepEqual(step([1, 1], "j"), [1, 2]);
});

test("bug hunt motions: counts dash and stop at walls; w/b follow a corridor to the next junction", async () => {
  const { dashPath, corridorPath, isJunction } = await import("../src/games/grid");
  const m = parseMaze([
    "#########",
    "#.......#",
    "#.###.#.#",
    "#...#...#",
    "#########",
  ]);
  assert.deepEqual(dashPath(m, [1, 1], "l", 3), [[2, 1], [3, 1], [4, 1]]);
  assert.deepEqual(dashPath(m, [1, 1], "k", 3), [], "wall right away");
  assert.equal(dashPath(m, [6, 1], "l", 9).length, 1, "stops at the wall");
  assert.ok(isJunction(m, [5, 1]), "T-junction");
  assert.deepEqual(corridorPath(m, [1, 1], "l").at(-1), [5, 1], "w runs to the next junction");
  const bend = corridorPath(m, [1, 1], "j");
  assert.deepEqual(bend.at(-1), [3, 3], "follows the bend to the dead end");
  assert.deepEqual(bend, [[1, 2], [1, 3], [2, 3], [3, 3]]);
});

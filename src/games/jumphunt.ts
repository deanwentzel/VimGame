// Jump Hunt: a character in real code lights up; get the cursor onto it in as few keys as you can,
// using motions only (w b e, f/t, counts, 0 ^ $, gg G, { } %). Par is the shortest route the
// game can find; after each jump it shows that route so you learn better ones.
// Search & Rescue is the same game on a longer file with far-away word targets, where search
// (/ ? n N * #) is allowed and usually the way to go.

import { h, keycaps } from "../ui/dom";
import { settings } from "../app";
import { gameLoop, pausable, type GameCtx } from "./common";
import { mulberry32, pick, type Rng } from "../rng";
import { Editor } from "../vim/render";
import { createState } from "../vim/engine";
import { tokenize } from "../vim/keys";
import { defaultOptions } from "../vim/profile";
import { countKeystrokes } from "../vim/keycount";
import { sound } from "../ui/sound";
import { CODE_SNIPPETS } from "../data/texts/code";
import { bestRoute, searchRoute, type Cell } from "./motion";
import type { VimState } from "../types";

/** Keys that may start a command here: motions, counts, Esc. Everything that edits is refused. */
export const MOTION_START = new Set(["h", "j", "k", "l", "w", "b", "e", "W", "B", "E", "g", "G", "0", "1", "2", "3", "4", "5", "6", "7", "8", "9",
  "^", "$", "f", "F", "t", "T", ";", ",", "{", "}", "%", "H", "M", "L", "<Esc>"]);

export const SEARCH_START = new Set([...MOTION_START, "/", "?", "n", "N", "*", "#"]);

export interface Target { cell: Cell; par: number; route: string }

/** A random target whose best route costs between `min` and `max` keys. */
export function pickTarget(st: VimState, rng: Rng, min: number, max: number, tries = 40): Target | null {
  let fallback: Target | null = null;
  for (let i = 0; i < tries; i++) {
    const line = Math.floor(rng() * st.lines.length);
    const text = st.lines[line]!;
    const cols = [...text].map((c, j) => (c.trim() ? j : -1)).filter((j) => j >= 0);
    if (!cols.length) continue;
    const col = pick(rng, cols);
    if (line === st.cursor.line && col === st.cursor.col) continue;
    const route = bestRoute(st, [line, col], max);
    if (route === null) continue;
    const t = { cell: [line, col] as Cell, par: Math.max(1, countKeystrokes(tokenize(route))), route };
    if (t.par >= min) return t;
    fallback ??= t;
  }
  return fallback;
}

/** A word far from the cursor (at least `minDist` lines away), preferably one best reached by search. */
export function pickSearchTarget(st: VimState, rng: Rng, minDist = 6, tries = 40): Target | null {
  let fallback: Target | null = null;
  for (let i = 0; i < tries; i++) {
    const line = Math.floor(rng() * st.lines.length);
    if (Math.abs(line - st.cursor.line) < minDist) continue;
    const text = st.lines[line]!;
    const cols = [...text].map((c, j) => (/[A-Za-z_]/.test(c) && !/\w/.test(text[j - 1] ?? " ") ? j : -1)).filter((j) => j >= 0);
    if (!cols.length) continue;
    const col = pick(rng, cols);
    const route = searchRoute(st, [line, col]);
    if (route === null) continue;
    const t: Target = { cell: [line, col], par: Math.max(1, countKeystrokes(tokenize(route))), route };
    if (/^[/?]/.test(route)) return t; // prefer targets where searching is the best route
    fallback ??= t;
  }
  return fallback;
}

/** Several snippets joined into one longer file (Search & Rescue). */
export function longText(rng: Rng, minLines = 30): string {
  const parts: string[] = [];
  while (parts.join("\n\n").split("\n").length < minLines) parts.push(snippetText(rng));
  return parts.join("\n\n");
}

export function snippetText(rng: Rng): string {
  const pool = CODE_SNIPPETS.filter((s) => { const n = s.text.split("\n").length; return n >= 5 && n <= 14; });
  return pick(rng, pool.length ? pool : CODE_SNIPPETS).text.replace(/\t/g, "  ");
}

export const jumpHunt = (ctx: GameCtx): (() => void) => huntGame(ctx, false);
export const searchRescue = (ctx: GameCtx): (() => void) => huntGame(ctx, true);

function huntGame(ctx: GameCtx, search: boolean): () => void {
  const rng = mulberry32(Date.now() % 1e9);
  const name = search ? "Search & Rescue" : "Jump Hunt";
  const makeText = () => (search ? longText(rng) : snippetText(rng));
  const allowed = search ? SEARCH_START : MOTION_START;
  const total = ctx.difficulty === "easy" ? 90 : ctx.difficulty === "hard" ? 45 : 60;
  const [minPar, maxPar] = ctx.difficulty === "easy" ? [2, 4] : ctx.difficulty === "hard" ? [3, 7] : [2, 6];
  let st = createState(makeText(), { ...defaultOptions("lazyvim"), profile: "lazyvim" }, [0, 0], "hunt.ts");
  let snapshot = st.lines.join("\n");
  let target: Target | null = null;
  let keys: string[] = [];
  let left = total, score = 0, jumps = 0, onPar = 0, effSum = 0, over = false, started = false, sinceSwap = 0;

  const hud = h("div", { class: "game-hud" });
  const info = h("div", { class: "jump-info", "aria-live": "polite" }, search
    ? "Get to the highlighted word. It's usually off screen: search for it with / or ? (then n / N). Your first key starts the clock."
    : "Move with motions to the highlighted character. Your first key starts the clock.");
  const ed = new Editor(st, {
    rows: search ? 14 : Math.max(6, st.lines.length), keyOverlay: settings().keyOverlay, allowArrows: false, relativeNumber: true, label: `${name} buffer`,
    marks: () => (target ? [{ line: target.cell[0], col: target.cell[1], cls: "jump-target" }] : []),
    beforeKey: (t) => {
      if (over || loop.paused()) return false;
      if (ed.state.mode === "normal" && !ed.state.keybuf.length && !ed.state.commandType && !allowed.has(t)) { ed.flash(search ? "Motions and search only (no edits)" : "Motions only in Jump Hunt (no edits, no search)"); sound("error"); return false; }
      started = true;
    },
    onKey: (t) => onKey(t),
  });
  const prompt = h("div", { class: "task-prompt", style: "margin:0.6rem 0.6rem 0" });
  const holder = h("div", { style: "padding:0.6rem" }, ed.el);
  const area = h("div", { class: "game-area" }, hud, search ? prompt : null, holder, info);

  const newTarget = () => {
    if (sinceSwap >= 6) {
      sinceSwap = 0;
      st = createState(makeText(), { ...defaultOptions("lazyvim"), profile: "lazyvim" }, [0, 0], "hunt.ts");
      snapshot = st.lines.join("\n");
      ed.setState(st);
    }
    target = search ? pickSearchTarget(ed.state, rng) : pickTarget(ed.state, rng, minPar, maxPar);
    keys = [];
    if (!target) { sinceSwap = 99; newTarget(); return; }
    if (target && search) {
      const word = /^\w+/.exec(ed.state.lines[target.cell[0]]!.slice(target.cell[1]))?.[0] ?? "";
      prompt.textContent = `Rescue "${word}" on line ${target.cell[0] + 1}`;
    }
    ed.render();
  };

  const onKey = (t: string) => {
    if (ed.state.lines.join("\n") !== snapshot) { // safety net: something edited the text
      const fresh = createState(snapshot, ed.state.options, [ed.state.cursor.line, 0], "hunt.ts");
      ed.setState(fresh); ed.flash("No edits here");
    }
    if (t !== "<Esc>") keys.push(t);
    if (!target || ed.state.keybuf.length || ed.state.commandType) return;
    const c = ed.state.cursor;
    if (c.line === target.cell[0] && c.col === target.cell[1]) {
      const used = countKeystrokes(keys);
      const eff = Math.min(1, target.par / Math.max(1, used));
      const pts = Math.round(100 * eff) + (used <= target.par ? 25 : 0);
      score += pts; jumps++; effSum += eff; sinceSwap++;
      if (used <= target.par) { onPar++; sound("combo"); } else sound("hit");
      info.replaceChildren(
        h("span", null, used <= target.par ? `On par! ${used} keys, +${pts}. ` : `${used} keys (par ${target.par}), +${pts}. `),
        ...(target.route ? [h("span", { class: "dim" }, "A par route: "), keycaps(target.route)] : []));
      newTarget();
    }
  };

  const update = (dt: number) => {
    if (over || !started) return;
    left -= dt;
    if (left <= 0) { left = 0; finish(); }
  };
  const render = () => {
    hud.replaceChildren(h("span", null, `${Math.ceil(left)} s`), h("span", null, `score ${score}`), h("span", null, `${jumps} ${search ? "rescued" : "jumps"}`),
      h("span", null, target ? `par ${target.par} · ${countKeystrokes(keys)} keys` : ""), pause.el);
  };
  const finish = () => {
    over = true;
    loop.stop();
    ctx.end(score, jumps ? (effSum / jumps) * 100 : 0, h("p", null, `${jumps} ${search ? "rescued" : "jumps"}, ${onPar} on par, in ${total} s. Accuracy is your average key efficiency against par.`));
  };

  const loop = gameLoop(update, render);
  const pause = pausable(area, loop, () => ed.focus());
  newTarget();
  ctx.root.replaceChildren(area);
  setTimeout(() => ed.focus(), 20);
  return pause.cleanup;
}

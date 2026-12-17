// One game: difficulty picker, the run, then results with high score and recent runs.

import type { Page } from "../router";
import { h, mount, button } from "../ui/dom";
import { store } from "../app";
import { recordGame, type Difficulty, type GameCtx } from "../games/common";
import { GAMES } from "./games";
import { onHotkey } from "../hotkeys";

type Start = (ctx: GameCtx) => () => void;
const LOADERS: Record<string, () => Promise<Start>> = {
  shooter: () => import("../games/shooter").then((m) => m.typingShooter),
  "shooter-vim": () => import("../games/shooter").then((m) => m.vimShooter),
  overflow: () => import("../games/overflow").then((m) => m.overflowGame),
  ghost: () => import("../games/ghost").then((m) => (ctx: GameCtx) => m.ghostRace(ctx)),
  daily: () => import("../games/daily").then((m) => m.daily),
  snake: () => import("../games/snake").then((m) => m.snakeGame),
  jumphunt: () => import("../games/jumphunt").then((m) => m.jumpHunt),
  objdrop: () => import("../games/objdrop").then((m) => m.objDrop),
  registers: () => import("../games/registers").then((m) => m.registerJuggler),
  dotgolf: () => import("../games/dotgolf").then((m) => m.dotGolf),
  search: () => import("../games/jumphunt").then((m) => m.searchRescue),
  bughunt: () => import("../games/bughunt").then((m) => m.bugHunt),
};

let difficulty: Difficulty = "normal";

const page: Page = {
  mount({ root, params }) {
    const id = params[0] ?? "";
    const meta = GAMES.find((g) => g[0] === id);
    const load = LOADERS[id];
    if (!meta || !load) { mount(root, h("h1", null, "Unknown game"), h("a", { href: "#/games" }, "Back to games")); return; }
    let cleanup = () => {};
    let offReset = () => {};
    const stage = h("div");
    const intro = () => {
      cleanup(); cleanup = () => {};
      const best = store.data.stats.games[id]?.best;
      const usesDiff = id !== "daily" && id !== "ghost";
      mount(root, h("div", { class: "row spread" }, h("h1", null, meta[1]), h("a", { class: "btn small ghost", href: "#/games" }, "All games")),
        h("div", { class: "card stack" }, h("p", null, meta[2]),
          usesDiff ? h("div", { class: "seg", role: "group", "aria-label": "Difficulty" }, ...(["easy", "normal", "hard"] as Difficulty[]).map((d) =>
            h("button", { class: d === difficulty ? "on" : "", type: "button", "aria-pressed": String(d === difficulty), onclick: () => { difficulty = d; intro(); } }, d))) : null,
          best ? h("p", { class: "dim" }, `High score: ${best}`) : null,
          h("p", { class: "dim" }, "Alt+M or the Pause button pauses. Switching tabs pauses too."),
          h("div", null, button("Start", play, "btn primary"))));
      (root.querySelector(".btn.primary") as HTMLElement | null)?.focus();
    };
    const play = async () => {
      const start = await load();
      cleanup(); cleanup = () => {};
      const t0 = performance.now();
      let ended = false;
      mount(root, h("div", { class: "row spread" }, h("h1", null, meta[1]), h("span", { class: "dim" }, id === "daily" || id === "ghost" ? "" : difficulty)), stage);
      const ctx: GameCtx = {
        root: stage, difficulty,
        end: (score, acc, extra) => {
          if (ended) return;
          ended = true;
          const key = id === "daily" || id === "ghost" ? id : `${id}:${difficulty}`;
          const best = recordGame(key, score, acc, performance.now() - t0);
          if (key !== id) store.update("stats", (s) => { const g = (s.games[id] ??= { best: 0, runs: [] }); g.best = Math.max(g.best, score); });
          const runs = store.data.stats.games[key]?.runs.slice(-5).reverse() ?? [];
          cleanup(); cleanup = () => {};
          mount(root, h("h1", null, `${meta[1]}: game over`), h("div", { class: "card stack", "aria-live": "polite" },
            h("div", { class: "row", style: "gap:2.5rem" },
              h("div", null, h("div", { class: "big" }, String(score)), h("div", { class: "dim" }, best ? "new high score!" : "score")),
              h("div", null, h("div", { class: "big" }, `${Math.round(acc)}%`), h("div", { class: "dim" }, "accuracy"))),
            extra ?? null,
            runs.length > 1 ? h("div", null, h("div", { class: "dim" }, "Recent runs"), h("div", { class: "row" }, ...runs.map((r) => h("span", { class: "pill mono" }, `${r.score} · ${r.acc}%`)))) : null,
            h("div", { class: "row" }, button("Play again", play, "btn primary"), button("Options", intro, "btn"), h("a", { class: "btn ghost", href: "#/games" }, "All games"))));
          (root.querySelector(".btn.primary") as HTMLElement | null)?.focus();
        },
      };
      cleanup = start(ctx);
    };
    offReset = onHotkey("reset", () => { void play(); });
    intro();
    return () => { cleanup(); offReset(); };
  },
};
export default page;

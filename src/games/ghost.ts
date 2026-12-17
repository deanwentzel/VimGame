// Ghost race (spec §12.3): race your previous best run on the same passage. The ghost is the
// recorded keystroke timeline [ms, position]; beating it replaces it.

import { h, button } from "../ui/dom";
import { store, settings } from "../app";
import { TypingBox } from "../typing/box";
import { results } from "../typing/engine";
import { recordTyping, sessionFrom } from "../typing/stats";
import { uid } from "../rng";
import { generateText } from "../pages/typing";
import type { Ghost } from "../types";
import type { GameCtx } from "./common";

export const RACE_COUNT = 5;

export function ghostKey(n: number): string { return `typing:${settings().textSource}:${n}`; }

/** Ghost position at time t (ms since start). */
export function ghostPos(g: Ghost | undefined, t: number): number {
  if (!g) return 0;
  let pos = 0;
  for (const [ms, p] of g.events) { if (ms > t) break; pos = Number(p); }
  return pos;
}

export function ghostRace(ctx: GameCtx, raceNo = 0): () => void {
  let stop = () => {};
  const choose = () => {
    stop();
    ctx.root.replaceChildren(h("div", { class: "card stack" },
      h("p", null, `Pick a passage. Each one keeps its own ghost: your best run on it. Text source: ${settings().textSource} (change it in the typing test).`),
      h("div", { class: "row" }, ...Array.from({ length: RACE_COUNT }, (_, i) => {
        const g = store.data.ghosts.find((x) => x.key === ghostKey(i));
        return button(`Passage ${i + 1}${g ? ` · ghost ${Math.round(g.score)} wpm` : ""}`, () => race(i), i === raceNo ? "btn primary" : "btn");
      }))));
  };
  const race = (n: number) => {
    const key = ghostKey(n);
    const text = generateText(9001 + n * 101, 260).slice(0, 260).replace(/\s+\S*$/, "");
    const ghost = store.data.ghosts.find((g) => g.key === key);
    const track = h("div", { class: "race" });
    const you = h("div", { class: "lane" }, h("span", { class: "who" }, "you"), h("div", { class: "fall-bar" }, h("div")));
    const gl = h("div", { class: "lane ghostlane" }, h("span", { class: "who" }, "ghost"), h("div", { class: "fall-bar" }, h("div")));
    track.append(you, ghost ? gl : h("p", { class: "dim" }, "No ghost yet: this run becomes the ghost."));
    const events: [number, string][] = [];
    let raf = 0;
    const box = new TypingBox(text, { stopOnError: false, suddenDeath: false, allowBackspace: true, autoPairs: settings().typingAutoPairs, autoIndent: true }, {
      lines: 4, caret: settings().caretStyle,
      onStart: () => { const tick = () => { paint(); raf = requestAnimationFrame(tick); }; raf = requestAnimationFrame(tick); },
      onKey: (st) => { if (st.startedAt !== null) events.push([Math.round(performance.now() - st.startedAt), String(st.pos)]); },
      onFinish: (st) => {
        cancelAnimationFrame(raf); paint();
        const r = results(st);
        store.update("stats", (s) => recordTyping(s, st, sessionFrom(r, { id: uid(), createdAt: Date.now(), kind: "typing", source: settings().textSource, mode: "words", length: text.split(" ").length } as Parameters<typeof sessionFrom>[1])));
        const ms = (st.endedAt ?? performance.now()) - (st.startedAt ?? 0);
        const ghostMs = ghost?.events[ghost.events.length - 1]?.[0] ?? Infinity;
        const won = ms < ghostMs && r.accuracy >= 90;
        if (won) store.update("ghosts", (gs) => {
          const i = gs.findIndex((g) => g.key === key);
          const ng: Ghost = { id: uid(), key, createdAt: Date.now(), score: r.netWpm, events };
          if (i >= 0) gs[i] = ng; else gs.push(ng);
        });
        ctx.end(Math.round(r.netWpm * (r.accuracy / 100) * 10), r.accuracy, h("div", null,
          h("p", { class: won ? "good" : "bad" }, won ? (ghost ? `You beat the ghost by ${((ghostMs - ms) / 1000).toFixed(1)} s. It's your new ghost.` : "Ghost recorded. Race it next time.") : ms < ghostMs ? "Faster than the ghost, but accuracy under 90% doesn't count." : `The ghost won by ${((ms - ghostMs) / 1000).toFixed(1)} s.`),
          h("p", null, `${Math.round(r.netWpm)} wpm · ${Math.round(r.accuracy)}% accuracy`)));
      },
      onEscape: () => race(n),
    });
    const paint = () => {
      const st = box.st;
      const t = st.startedAt !== null ? performance.now() - st.startedAt : 0;
      (you.querySelector(".fall-bar > div") as HTMLElement).style.width = `${(st.pos / text.length) * 100}%`;
      if (ghost) (gl.querySelector(".fall-bar > div") as HTMLElement).style.width = `${(ghostPos(ghost, t) / text.length) * 100}%`;
    };
    ctx.root.replaceChildren(h("div", { class: "stack" }, track, box.el, h("div", { class: "row" }, button("Other passage", choose, "btn small"), h("span", { class: "dim" }, "Esc restarts"))));
    box.focus();
    stop = () => cancelAnimationFrame(raf);
  };
  choose();
  return () => stop();
}

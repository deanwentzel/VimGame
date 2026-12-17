// Shared runner for "golf" games made of task rounds (Register Juggler, Dot Golf, Search & Rescue):
// each round is a Task scored by keys against par, with the par route shown afterwards.

import { h, keycaps, button } from "../ui/dom";
import type { GameCtx } from "./common";
import { TaskPlayer } from "../pages/taskplayer";
import { sound } from "../ui/sound";
import type { Task, VimState } from "../types";

export interface RoundsOpts {
  rounds: number;
  make: (round: number) => Task;
  help: Node;
  /** Optional live side panel (refreshed several times a second). */
  side?: (st: VimState) => Node;
  /** Optional time limit per round in seconds (counts as skipped when it runs out). */
  seconds?: number;
}

export function runRounds(ctx: GameCtx, o: RoundsOpts): () => void {
  let round = 0, score = 0, effSum = 0, onPar = 0, skipped = 0, deadline = 0;
  let player: TaskPlayer | null = null;
  const hud = h("div", { class: "game-hud" });
  const holder = h("div", { class: "stack" });
  const side = h("div");
  const area = h("div", { class: "game-area" }, hud, h("div", { class: o.side ? "reg-layout" : "", style: o.side ? "" : "padding:0.6rem" }, holder, o.side ? side : null),
    h("div", { style: "margin:0.4rem 0.6rem" }, o.help));
  const clock = h("span");

  const paintHud = () => hud.replaceChildren(h("span", null, `round ${Math.min(round + 1, o.rounds)}/${o.rounds}`), h("span", null, `score ${score}`), clock,
    button("Skip round", () => player?.skip(), "btn small ghost"));
  const next = () => {
    if (round >= o.rounds) { finish(); return; }
    const task = o.make(round);
    player = new TaskPlayer(task, {
      label: task.prompt,
      onDone: (r) => {
        deadline = 0; clock.textContent = "";
        const eff = r.failed ? 0 : Math.min(1, task.par / Math.max(1, r.keystrokes));
        const par = !r.failed && r.keystrokes <= task.par;
        if (r.failed) { skipped++; sound("error"); } else sound(par ? "combo" : "success");
        if (par) onPar++;
        const pts = Math.round(200 * eff) + (par ? 50 : 0);
        score += pts; effSum += eff; round++;
        holder.replaceChildren(h("div", { class: "card stack" },
          h("strong", null, r.failed ? "Skipped." : `${r.keystrokes} keys (par ${task.par}): +${pts}${r.keystrokes < task.par ? " · under par!" : ""}`),
          h("div", null, h("span", { class: "dim" }, "Par route: "), keycaps(task.solutions[0]!)),
          r.failed ? null : h("div", null, h("span", { class: "dim" }, "Yours: "), keycaps(r.route)),
          button(round >= o.rounds ? "See results" : "Next round", next, "btn primary")));
        (holder.querySelector(".btn.primary") as HTMLElement | null)?.focus();
        paintHud();
      },
    });
    holder.replaceChildren(player.el);
    deadline = o.seconds ? performance.now() + o.seconds * 1000 : 0;
    paintHud();
    player.focus();
  };
  const tick = () => {
    if (!player || !holder.contains(player.el)) return;
    if (o.side) side.replaceChildren(o.side(player.editor.state));
    if (deadline) {
      const left = Math.max(0, (deadline - performance.now()) / 1000);
      clock.textContent = `${Math.ceil(left)} s`;
      if (left <= 0) player.skip();
    }
  };
  const finish = () => {
    clearInterval(timer);
    ctx.end(score, (effSum / o.rounds) * 100, h("p", null, `${o.rounds - skipped} of ${o.rounds} rounds solved, ${onPar} at or under par. Accuracy is your average key efficiency against par.`));
  };
  const timer = window.setInterval(tick, 150);
  ctx.root.replaceChildren(area);
  next();
  return () => clearInterval(timer);
}

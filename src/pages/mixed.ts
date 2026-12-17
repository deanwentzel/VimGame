// Mixed mode (spec §8.4): type a line, then fix a change request in it with Vim, then the next.

import type { Page } from "../router";
import type { Task } from "../types";
import { h, mount, button, fmtMs } from "../ui/dom";
import { TASKS } from "../data/tasks/index";
import { store, settings } from "../app";
import { isLessonUnlocked } from "../progress";
import { TypingBox } from "../typing/box";
import { results } from "../typing/engine";
import { mulberry32, shuffle, uid, todayKey } from "../rng";
import { efficiency } from "../scoring";
import { TaskPlayer, type TaskOutcome } from "./taskplayer";
import { recordSrs } from "./vimtest";

export function mixedPool(): Task[] {
  const ok = (t: Task) => !t.start.text.includes("\n") && t.start.text.length >= 8 && !t.goalCursor && !t.goalEvents && !t.startModified && /^t[3-6]-/.test(t.lessonId);
  const unlocked = TASKS.filter((t) => ok(t) && isLessonUnlocked(t.lessonId));
  return unlocked.length >= 5 ? unlocked : TASKS.filter((t) => ok(t) && /^t3-/.test(t.lessonId));
}

const page: Page = {
  mount({ root }) {
    const ROUNDS = 5;
    let cleanup = () => {};
    function start(): void {
      cleanup();
      const tasks = shuffle(mulberry32(Date.now() % 1e9), mixedPool()).slice(0, ROUNDS);
      const rounds: { wpm: number; acc: number; out: TaskOutcome }[] = [];
      const t0 = performance.now();
      const hud = h("div", { class: "row spread" });
      const area = h("div", { class: "card stack" });
      mount(root, h("h1", null, "Mixed mode"), hud, area);
      let r = 0;
      const typePhase = () => {
        if (r >= tasks.length) { finish(); return; }
        const task = tasks[r]!;
        hud.replaceChildren(h("span", null, `Round ${r + 1} / ${tasks.length}`), h("span", { class: "pill accent" }, "1. Type the line"));
        const box = new TypingBox(task.start.text, { stopOnError: false, suddenDeath: false, allowBackspace: true, autoPairs: settings().typingAutoPairs, autoIndent: true }, {
          lines: 2,
          onFinish: (st) => {
            const res = results(st);
            setTimeout(() => editPhase(task, res.netWpm, res.accuracy), 250);
          },
        });
        area.replaceChildren(h("p", { class: "dim" }, "Type this line exactly. Then you'll fix it with Vim."), box.el);
        box.focus();
      };
      const editPhase = (task: Task, wpm: number, acc: number) => {
        hud.replaceChildren(h("span", null, `Round ${r + 1} / ${tasks.length}`), h("span", { class: "pill accent" }, "2. Fix it with Vim"));
        const p = new TaskPlayer(task, { onDone: (out) => { rounds.push({ wpm, acc, out }); r++; typePhase(); } });
        area.replaceChildren(p.el, h("div", null, button("Skip", () => p.skip(), "btn small")));
        p.focus();
      };
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        const ms = performance.now() - t0;
        const avgWpm = rounds.reduce((a, x) => a + x.wpm, 0) / Math.max(1, rounds.length);
        const avgAcc = rounds.reduce((a, x) => a + x.acc, 0) / Math.max(1, rounds.length);
        const eff = rounds.reduce((a, x) => a + (x.out.failed ? 0 : efficiency(x.out.task.par, x.out.keystrokes)), 0) / Math.max(1, rounds.length);
        const score = Math.round(avgWpm * (avgAcc / 100) * 10 + eff * 500);
        recordSrs(rounds.map((x) => x.out));
        store.update("stats", (s) => {
          s.vim.push({ id: uid(), createdAt: Date.now(), kind: "mixed", variant: "mixed", score, tasks: rounds.length, keystrokes: rounds.reduce((a, x) => a + x.out.keystrokes, 0), par: rounds.reduce((a, x) => a + x.out.task.par, 0), durationMs: Math.round(ms), accuracy: Math.round(avgAcc) });
          const d = (s.days[todayKey()] ??= { minutes: 0, sessions: 0, bestWpm: 0 });
          d.sessions++; // time is tracked by activity.ts
        });
        mount(root, h("h1", null, "Mixed mode: results"), h("div", { class: "card stack" },
          h("div", { class: "row", style: "gap:2.5rem" },
            h("div", null, h("div", { class: "big" }, String(score)), h("div", { class: "dim" }, "score")),
            h("div", null, h("div", { class: "big" }, `${Math.round(avgAcc)}%`), h("div", { class: "dim" }, "typing accuracy")),
            h("div", null, h("div", { class: "big" }, String(Math.round(avgWpm))), h("div", { class: "dim" }, "typing WPM")),
            h("div", null, h("div", { class: "big" }, `${Math.round(eff * 100)}%`), h("div", { class: "dim" }, "edit efficiency")),
            h("div", null, h("div", { class: "big" }, fmtMs(ms)), h("div", { class: "dim" }, "time"))),
          h("div", { class: "row" }, button("Play again", start, "btn primary"), h("a", { class: "btn", href: "#/practice" }, "Practice menu"))));
      };
      typePhase();
      cleanup = () => { done = true; };
    }
    mount(root, h("h1", null, "Mixed mode"), h("div", { class: "card stack" },
      h("p", null, `${ROUNDS} rounds. Each round: type a line of code, then fix a change request in it with Vim commands. It trains switching between typing and editing.`),
      button("Start", start, "btn primary")));
    return () => cleanup();
  },
};
export default page;

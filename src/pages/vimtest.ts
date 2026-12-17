// Vim tests (spec §8.2): 10 tasks from unlocked lessons; Timed (3 min) or Golf (fewest keys).

import type { Page } from "../router";
import type { Task } from "../types";
import { h, mount, button, select, fmtMs, keycaps, modal } from "../ui/dom";
import { TASKS } from "../data/tasks/index";
import { TRACKS } from "../data/lessons";
import { store } from "../app";
import { unlockedLessonIds, taskCommands } from "../progress";
import { mulberry32, shuffle, uid, todayKey } from "../rng";
import { efficiency } from "../scoring";
import { review } from "../srs";
import { expectedMs } from "../scoring";
import { TaskPlayer, type TaskOutcome } from "./taskplayer";
import { DemoPlayer } from "../vim/demo";
import { taskState } from "../tasks/runner";
import { onHotkey } from "../hotkeys";

export function pickTasks(n: number, seed: number, lessonFilter?: (lessonId: string) => boolean): Task[] {
  const unlocked = new Set(unlockedLessonIds());
  const pool = TASKS.filter((t) => unlocked.has(t.lessonId) && (!lessonFilter || lessonFilter(t.lessonId)) && !t.goalEvents);
  return shuffle(mulberry32(seed), [...pool]).slice(0, n);
}

export function recordSrs(outs: TaskOutcome[]): void {
  store.update("srs", (s) => {
    for (const o of outs) for (const id of taskCommands(o.task)) s[id] = review(s[id], !o.failed && o.keystrokes <= o.task.par * 3, o.ms, expectedMs(o.task.par));
  });
}

export function breakdown(outs: TaskOutcome[]): HTMLElement {
  return h("table", { class: "tbl" },
    h("thead", null, h("tr", null, h("th", null, "Task"), h("th", null, "Keys"), h("th", null, "Par"), h("th", null, "Time"), h("th", null, "Best route"), h("th", null, ""))),
    h("tbody", null, ...outs.map((o) => {
      const replay = h("button", { class: "btn small", type: "button" }, "▶");
      replay.addEventListener("click", () => {
        const player = new DemoPlayer(() => taskState(o.task, { autopairs: true }), o.task.solutions[0]!, { autoplay: true, ms: 400 });
        modal(o.task.prompt, player.el, { onClose: () => player.destroy() });
      });
      return h("tr", null, h("td", null, o.task.prompt), h("td", { class: o.failed ? "bad" : o.keystrokes <= o.task.par ? "good" : "" }, o.failed ? "✗" : String(o.keystrokes)), h("td", null, String(o.task.par)), h("td", null, fmtMs(o.ms)), h("td", null, keycaps(o.task.solutions[0]!)), h("td", null, replay));
    })));
}

const page: Page = {
  mount({ root }) {
    let cleanup = () => {};
    let variant: "timed" | "golf" = "timed";
    let track = "";
    function setup(): void {
      cleanup();
      mount(root, h("h1", null, "Vim test"),
        h("div", { class: "card stack" },
          h("p", null, "10 edit tasks drawn from the lessons you've unlocked."),
          h("div", { class: "row" },
            h("div", { class: "seg", role: "group" },
              h("button", { class: variant === "timed" ? "on" : "", type: "button", onclick: () => { variant = "timed"; setup(); } }, "Timed (3 min)"),
              h("button", { class: variant === "golf" ? "on" : "", type: "button", onclick: () => { variant = "golf"; setup(); } }, "Golf (fewest keys)")),
            select(track, [["", "All unlocked tracks"], ...TRACKS.filter((t) => !t.workspace).map((t) => [t.id, `Track ${t.number}: ${t.title}`] as [string, string])], (v) => { track = v; }, "Track")),
          h("p", { class: "dim" }, variant === "timed" ? "Solve as many as you can in 3 minutes. Each task scores by keystrokes vs par." : "No time limit. Your score is how close you get to par on every task."),
          button("Start", run, "btn primary")));
    }

    function run(): void {
      const tasks = pickTasks(10, Date.now() % 1e9, track ? (id) => id.startsWith(track + "-") : undefined);
      if (!tasks.length) { mount(root, h("p", null, "No tasks available yet. Unlock some lessons first.")); return; }
      const outs: TaskOutcome[] = [];
      const t0 = performance.now();
      const limit = 180000;
      let i = 0;
      const hud = h("div", { class: "row spread" });
      const area = h("div", { class: "card" });
      const skipBtn = button("Skip task", () => player?.skip(), "btn small");
      mount(root, h("h1", null, variant === "timed" ? "Vim test: timed" : "Vim test: golf"), hud, area, h("div", { class: "row", style: "margin-top:0.8rem" }, skipBtn, button("Quit", setup, "btn small ghost")));
      let player: TaskPlayer | null = null;
      let timer = 0;
      const renderHud = () => {
        const left = Math.max(0, limit - (performance.now() - t0));
        hud.replaceChildren(h("span", null, `Task ${Math.min(i + 1, tasks.length)} / ${tasks.length}`), variant === "timed" ? h("span", { class: "big", style: "font-size:1.6rem" }, fmtMs(left)) : h("span", { class: "dim" }, `${outs.reduce((a, o) => a + o.keystrokes, 0)} keys so far`));
        if (variant === "timed" && left <= 0) finish();
      };
      const next = () => {
        if (i >= tasks.length) { finish(); return; }
        player = new TaskPlayer(tasks[i]!, { onDone: (o) => { outs.push(o); i++; next(); } });
        area.replaceChildren(player.el);
        player.focus();
        renderHud();
      };
      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        clearInterval(timer);
        const solved = outs.filter((o) => !o.failed);
        const eff = solved.length ? solved.reduce((a, o) => a + efficiency(o.task.par, o.keystrokes), 0) / outs.length : 0;
        const ms = performance.now() - t0;
        const score = Math.round(variant === "timed" ? solved.reduce((a, o) => a + 100 * efficiency(o.task.par, o.keystrokes), 0) : eff * 1000);
        const keys = outs.reduce((a, o) => a + o.keystrokes, 0);
        const par = outs.reduce((a, o) => a + o.task.par, 0);
        recordSrs(outs);
        store.update("stats", (s) => {
          s.vim.push({ id: uid(), createdAt: Date.now(), kind: "vim-test", variant, score, tasks: outs.length, keystrokes: keys, par, durationMs: Math.round(ms), accuracy: outs.length ? Math.round((solved.length / outs.length) * 100) : 0 });
          if (s.vim.length > 500) s.vim.splice(0, s.vim.length - 500);
          const d = (s.days[todayKey()] ??= { minutes: 0, sessions: 0, bestWpm: 0 });
          d.sessions++; // time is tracked by activity.ts
        });
        mount(root, h("h1", null, "Results"),
          h("div", { class: "card stack" },
            h("div", { class: "row", style: "gap:2.5rem" },
              h("div", null, h("div", { class: "big" }, String(score)), h("div", { class: "dim" }, "score")),
              h("div", null, h("div", { class: "big" }, `${solved.length}/${outs.length}`), h("div", { class: "dim" }, "solved")),
              h("div", null, h("div", { class: "big" }, `${Math.round(eff * 100)}%`), h("div", { class: "dim" }, "efficiency")),
              h("div", null, h("div", { class: "big" }, fmtMs(ms)), h("div", { class: "dim" }, "time"))),
            outs.length ? breakdown(outs) : null,
            h("div", { class: "row" }, button("Again", run, "btn primary"), button("Change settings", setup, "btn"))));
      };
      timer = window.setInterval(renderHud, 500);
      next();
      const off = onHotkey("reset", () => { if (player) { const t = player.task; player = new TaskPlayer(t, { onDone: (o) => { outs.push(o); i++; next(); } }); area.replaceChildren(player.el); player.focus(); } });
      cleanup = () => { clearInterval(timer); off(); };
    }
    setup();
    return () => cleanup();
  },
};

export default page;

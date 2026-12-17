// Drill mode (spec §8.3): repeat micro-tasks for one command or a lesson's commands, strict
// checking, 20 reps, instant feedback. Also the "5-minute warm-up" from the most due commands.

import type { Page } from "../router";
import type { Task } from "../types";
import { h, mount, button, keycaps, fmtMs } from "../ui/dom";
import { TASKS } from "../data/tasks/index";
import { ALL_LESSONS, lessonById } from "../data/lessons";
import { commandById } from "../data/commands";
import { store } from "../app";
import { taskCommands, isLessonUnlocked } from "../progress";
import { dueList } from "../srs";
import { mulberry32, shuffle, uid, todayKey } from "../rng";
import { TaskPlayer, type TaskOutcome } from "./taskplayer";
import { recordSrs } from "./vimtest";
import { sound } from "../ui/sound";

/** Tasks that practise a command (no save/quit tasks). */
export function tasksForCommand(id: string): Task[] {
  return TASKS.filter((t) => !t.goalEvents && taskCommands(t).includes(id));
}

const page: Page = {
  mount({ root, query }) {
    let cleanup = () => {};
    const cmd = query.get("cmd");
    const lesson = query.get("lesson");
    const warm = query.get("warmup") === "1";

    function picker(): void {
      cleanup();
      const due = dueList(store.data.srs);
      mount(root, h("h1", null, "Drills"),
        h("div", { class: "card stack", style: "margin-bottom:1rem" },
          h("div", { class: "row spread" }, h("div", null, h("h3", null, "5-minute warm-up"), h("p", { class: "dim", style: "margin:0" }, due.length ? `${due.length} commands are due for review.` : "Mixes commands from the lessons you've done.")),
            h("a", { class: "btn primary", href: "#/practice/drill?warmup=1" }, "Start warm-up"))),
        h("p", { class: "dim" }, "Or pick a command. Drills check the exact keys: type one of the intended solutions."),
        ...ALL_LESSONS.filter((l) => !l.trackId.startsWith("t7")).map((l) => {
          const ids = l.commandIds.filter((id) => tasksForCommand(id).length);
          if (!ids.length) return null;
          const unlocked = isLessonUnlocked(l.id);
          return h("div", { class: "card", style: "margin-bottom:0.6rem" + (unlocked ? "" : ";opacity:0.6") },
            h("div", { class: "row spread" }, h("strong", null, l.title), h("a", { class: "btn small", href: `#/practice/drill?lesson=${l.id}` }, "Drill the whole lesson")),
            h("div", { class: "row", style: "margin-top:0.4rem" }, ...ids.map((id) => h("a", { class: "btn small", href: `#/practice/drill?cmd=${encodeURIComponent(id)}`, title: commandById(id)?.name ?? id }, keycaps(commandById(id)?.keys ?? id)))));
        }));
    }

    function run(title: string, pool: Task[], reps: number, timeLimitMs?: number): void {
      cleanup();
      if (!pool.length) { mount(root, h("p", null, "No drill tasks for this yet. ", h("a", { href: "#/practice/drill" }, "Pick another command"))); return; }
      const rng = mulberry32(Date.now() % 1e9);
      let queue: Task[] = [];
      const outs: TaskOutcome[] = [];
      const t0 = performance.now();
      const hud = h("div", { class: "row spread" });
      const area = h("div", { class: "card" });
      const fb = h("div", { style: "min-height:2.5rem;margin-top:0.6rem", "aria-live": "polite" });
      mount(root, h("h1", null, title), hud, area, fb, h("div", { class: "row", style: "margin-top:0.6rem" }, button("Stop", () => finish(), "btn small"), h("a", { class: "btn small ghost", href: "#/practice/drill" }, "Other drills")));
      let timer = 0;
      let player: TaskPlayer | null = null;
      const renderHud = () => {
        const ok = outs.filter((o) => !o.failed).length;
        mount(hud, h("span", null, timeLimitMs ? `${outs.length} done` : `Rep ${Math.min(outs.length + 1, reps)} / ${reps}`), h("span", { class: "good" }, `✓ ${ok}`), h("span", { class: "bad" }, `✗ ${outs.length - ok}`),
          timeLimitMs ? h("span", { class: "mono" }, fmtMs(Math.max(0, timeLimitMs - (performance.now() - t0)))) : null);
        if (timeLimitMs && performance.now() - t0 >= timeLimitMs) finish();
      };
      const next = () => {
        if (!timeLimitMs && outs.length >= reps) { finish(); return; }
        if (!queue.length) queue = shuffle(rng, [...pool]);
        const task = queue.pop()!;
        player = new TaskPlayer(task, {
          strict: true,
          onDone: (o) => {
            outs.push(o);
            if (o.failed) { sound("error"); fb.replaceChildren(h("span", { class: "bad" }, "✗ Expected "), keycaps(task.solutions[0]!)); setTimeout(next, 1300); }
            else { sound("success"); fb.replaceChildren(h("span", { class: "good" }, "✓ " + (o.keystrokes <= task.par ? "Perfect" : "Done"))); setTimeout(next, 450); }
            renderHud();
          },
        });
        area.replaceChildren(player.el);
        player.focus();
        renderHud();
      };
      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        clearInterval(timer);
        player?.skip();
        const ok = outs.filter((o) => !o.failed).length;
        recordSrs(outs);
        const ms = performance.now() - t0;
        store.update("stats", (s) => {
          s.vim.push({ id: uid(), createdAt: Date.now(), kind: "drill", variant: title, score: ok * 50, tasks: outs.length, keystrokes: outs.reduce((a, o) => a + o.keystrokes, 0), par: outs.reduce((a, o) => a + o.task.par, 0), durationMs: Math.round(ms), accuracy: outs.length ? Math.round((ok / outs.length) * 100) : 0 });
          const d = (s.days[todayKey()] ??= { minutes: 0, sessions: 0, bestWpm: 0 });
          d.sessions++; // time is tracked by activity.ts
          for (const o of outs) for (const id of taskCommands(o.task)) {
            const c = (s.commandStats[id] ??= { attempts: 0, success: 0, msSum: 0 });
            c.attempts++; if (!o.failed) c.success++; c.msSum += o.ms;
          }
        });
        mount(root, h("h1", null, "Drill complete"), h("div", { class: "card stack" },
          h("div", { class: "row", style: "gap:2.5rem" }, h("div", null, h("div", { class: "big" }, `${ok}/${outs.length}`), h("div", { class: "dim" }, "correct")), h("div", null, h("div", { class: "big" }, fmtMs(ms)), h("div", { class: "dim" }, "time"))),
          h("div", { class: "row" }, button("Again", () => run(title, pool, reps, timeLimitMs), "btn primary"), h("a", { class: "btn", href: "#/practice/drill" }, "Other drills"))));
      };
      timer = window.setInterval(renderHud, 500);
      next();
      cleanup = () => { clearInterval(timer); finished = true; };
    }

    if (cmd) {
      const c = commandById(cmd);
      run(`Drill: ${c ? c.keys + " — " + c.name : cmd}`, tasksForCommand(cmd), 20);
    } else if (lesson) {
      const l = lessonById(lesson);
      run(`Drill: ${l?.title ?? lesson}`, TASKS.filter((t) => t.lessonId === lesson && !t.goalEvents), 20);
    } else if (warm) {
      const due = dueList(store.data.srs);
      let pool = due.flatMap((id) => tasksForCommand(id));
      if (pool.length < 5) pool = TASKS.filter((t) => isLessonUnlocked(t.lessonId) && !t.goalEvents && !t.lessonId.startsWith("t1"));
      if (!pool.length) pool = TASKS.filter((t) => t.lessonId.startsWith("t2") || t.lessonId.startsWith("t3"));
      run("5-minute warm-up", pool, 999, 5 * 60000);
    } else picker();
    return () => cleanup();
  },
};

export default page;

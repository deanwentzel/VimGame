// Weak spots / review (spec §8.6, §11): due and weak commands as tasks, mixed with short typing
// bursts built from the weakest letter pairs and symbols.

import type { Page } from "../router";
import type { Task } from "../types";
import { h, mount, button, keycaps } from "../ui/dom";
import { TASKS } from "../data/tasks/index";
import { commandById } from "../data/commands";
import { store } from "../app";
import { isLessonUnlocked } from "../progress";
import { dueList } from "../srs";
import { weakBigrams, weakKeys } from "../typing/stats";
import { weakPairText, symbolDrill } from "../typing/textgen";
import { TypingBox } from "../typing/box";
import { results } from "../typing/engine";
import { recordTyping, sessionFrom } from "../typing/stats";
import { mulberry32, shuffle, uid } from "../rng";
import { TaskPlayer, type TaskOutcome } from "./taskplayer";
import { recordSrs } from "./vimtest";
import { tasksForCommand } from "./drill";

export function weakCommandIds(): string[] {
  const s = store.data;
  const due = dueList(s.srs);
  const weak = Object.entries(s.stats.commandStats).filter(([, c]) => c.attempts >= 2 && c.success / c.attempts < 0.7).map(([id]) => id);
  const week = Date.now() - 7 * 86400000;
  const lookups = new Map<string, number>();
  for (const l of s.stats.lookups) if (l.at > week) lookups.set(l.cmd, (lookups.get(l.cmd) ?? 0) + 1);
  const looked = [...lookups].filter(([, n]) => n >= 3).map(([id]) => id);
  return [...new Set([...due, ...weak, ...looked])];
}

const page: Page = {
  mount({ root }) {
    let cleanup = () => {};
    const ids = weakCommandIds();
    const bigrams = weakBigrams(store.data.stats, 6).map((b) => b.bg);
    const keys = weakKeys(store.data.stats, 8).map((k) => k.key);
    function start(): void {
      const rng = mulberry32(Date.now() % 1e9);
      let pool: Task[] = shuffle(rng, ids.flatMap((id) => tasksForCommand(id)));
      if (pool.length < 6) pool = pool.concat(shuffle(rng, TASKS.filter((t) => isLessonUnlocked(t.lessonId) && !t.goalEvents)));
      const steps: ({ kind: "task"; task: Task } | { kind: "type"; text: string })[] = [];
      const tasks = [...new Map(pool.map((t) => [t.id, t])).values()].slice(0, 8);
      tasks.forEach((t, i) => {
        steps.push({ kind: "task", task: t });
        if (i % 3 === 2) steps.push({ kind: "type", text: i % 2 ? symbolDrill(rng, 10, store.data.stats) : weakPairText(rng, 14, store.data.stats) });
      });
      const outs: TaskOutcome[] = [];
      const hud = h("div", { class: "row spread" });
      const area = h("div", { class: "card stack" });
      mount(root, h("h1", null, "Weak spots"), hud, area);
      let i = 0;
      let stopped = false;
      const next = () => {
        if (stopped) return;
        hud.replaceChildren(h("span", null, `Step ${Math.min(i + 1, steps.length)} / ${steps.length}`));
        const step = steps[i++];
        if (!step) { finish(); return; }
        if (step.kind === "task") {
          const p = new TaskPlayer(step.task, { onDone: (o) => { outs.push(o); next(); } });
          area.replaceChildren(p.el, h("div", null, button("Skip", () => p.skip(), "btn small")));
          p.focus();
        } else {
          const box = new TypingBox(step.text, { stopOnError: false, suddenDeath: false, allowBackspace: true, autoPairs: false, autoIndent: true }, {
            lines: 3,
            onFinish: (st) => {
              const r = results(st);
              store.update("stats", (s) => recordTyping(s, st, sessionFrom(r, { id: uid(), createdAt: Date.now(), kind: "typing", source: "weak", mode: "words", length: step.text.split(" ").length } as Parameters<typeof sessionFrom>[1])));
              setTimeout(next, 300);
            },
          });
          area.replaceChildren(h("p", { class: "dim" }, "Typing burst: your weakest pairs and symbols."), box.el);
          box.focus();
        }
      };
      const finish = () => {
        recordSrs(outs);
        const ok = outs.filter((o) => !o.failed).length;
        mount(root, h("h1", null, "Weak spots: done"), h("div", { class: "card stack" }, h("p", null, `${ok} of ${outs.length} tasks solved.`), h("div", { class: "row" }, button("Another session", start, "btn primary"), h("a", { class: "btn", href: "#/" }, "Home"))));
      };
      next();
      cleanup = () => { stopped = true; };
    }
    mount(root, h("h1", null, "Weak spots"), h("div", { class: "card stack" },
      ids.length ? h("div", null, h("p", null, "Commands due or weak:"), h("div", { class: "row" }, ...ids.slice(0, 16).map((id) => keycaps(commandById(id)?.keys ?? id)))) : h("p", { class: "dim" }, "No weak commands yet: this session uses tasks from your unlocked lessons."),
      bigrams.length ? h("p", null, "Weakest letter pairs: ", h("span", { class: "mono" }, bigrams.join(" "))) : null,
      keys.length ? h("p", null, "Weakest keys: ", h("span", { class: "mono" }, keys.join(" "))) : null,
      button("Start session", start, "btn primary")));
    return () => cleanup();
  },
};
export default page;

// "Which command?" practice: see a before and after, pick the keys that do it (1–4 or click).
// Answers feed the spaced-repetition reviews like drills do.

import type { Page } from "../router";
import type { Task } from "../types";
import { h, mount, button, keycaps, fmtMs, isTextInput } from "../ui/dom";
import { TASKS } from "../data/tasks/index";
import { lessonById } from "../data/lessons";
import { store } from "../app";
import { isLessonUnlocked } from "../progress";
import { mulberry32, uid, todayKey } from "../rng";
import { makeQuiz, type Question } from "../quiz";
import { recordSrs } from "./vimtest";
import type { TaskOutcome } from "./taskplayer";
import { sound } from "../ui/sound";

const ROUND = 10;

/** The start text with the cursor drawn on it. */
export function beforeView(task: Task): HTMLElement {
  const lines = task.start.text.split("\n");
  const [cl, cc] = task.start.cursor;
  return h("div", { class: "goal" }, ...lines.flatMap((line, i) => {
    const parts: (Node | string)[] = [];
    if (i === cl) {
      parts.push(line.slice(0, cc), h("span", { class: "gcur" }, line[cc] ?? " "), line.slice(cc + 1));
    } else parts.push(line);
    if (i < lines.length - 1) parts.push("\n");
    return parts;
  }));
}

const page: Page = {
  mount({ root }) {
    let onKey: ((e: KeyboardEvent) => void) | null = null;
    const setKeys = (f: ((e: KeyboardEvent) => void) | null) => {
      if (onKey) window.removeEventListener("keydown", onKey);
      onKey = f;
      if (f) window.addEventListener("keydown", f);
    };

    function start(): void {
      const pool = TASKS.filter((t) => isLessonUnlocked(t.lessonId));
      const qs = makeQuiz(pool, ROUND, mulberry32(Date.now() % 1e9));
      if (!qs.length) { mount(root, h("h1", null, "Which command?"), h("p", null, "Finish a few lessons first: the quiz asks about commands you've learned.")); return; }
      const outs: TaskOutcome[] = [];
      const t0 = performance.now();
      let qi = 0;
      let shown = 0;
      let answered = false;

      const ask = () => {
        if (qi >= qs.length) { finish(); return; }
        const q: Question = qs[qi]!;
        answered = false;
        shown = performance.now();
        const fb = h("div", { style: "min-height:2.5rem;margin-top:0.8rem", "aria-live": "polite" });
        const btns = q.options.map((o, i) => button("", () => pick(i), "btn quiz-opt"));
        btns.forEach((b, i) => b.replaceChildren(h("span", { class: "dim" }, `${i + 1}  `), keycaps(q.options[i]!)));
        const pick = (i: number) => {
          if (answered) { next(); return; }
          answered = true;
          const ok = i === q.answer;
          outs.push({ task: q.task, keystrokes: q.task.par, ms: performance.now() - shown, route: q.options[i]!, failed: !ok });
          btns.forEach((b, j) => { b.disabled = j !== i && j !== q.answer; if (j === q.answer) b.classList.add("primary"); });
          sound(ok ? "success" : "error");
          const lesson = lessonById(q.task.lessonId);
          fb.replaceChildren(ok ? h("span", { class: "good" }, "✓ Right. ") : h("span", { class: "bad" }, "✗ It was option " + (q.answer + 1) + ". "),
            h("span", { class: "dim" }, lesson ? `From “${lesson.title}”. ` : ""), button("Next (Enter)", next, "btn small"));
        };
        const next = () => { qi++; ask(); };
        setKeys((e) => {
          if (isTextInput(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
          const n = Number(e.key);
          if (n >= 1 && n <= 4 && !answered) { e.preventDefault(); pick(n - 1); }
          else if (answered && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); next(); }
        });
        mount(root, h("h1", null, "Which command?"),
          h("div", { class: "row spread" }, h("span", null, `Question ${qi + 1} / ${qs.length}`), h("span", { class: "good" }, `✓ ${outs.filter((o) => !o.failed).length}`)),
          h("div", { class: "card stack" },
            h("p", { style: "margin:0" }, q.task.prompt),
            h("div", { class: "row", style: "align-items:stretch" }, beforeView(q.task), h("span", { style: "align-self:center" }, "→"), h("div", { class: "goal" }, q.task.goal.text)),
            h("div", { class: "stack" }, ...btns), fb));
      };

      const finish = () => {
        setKeys(null);
        const ok = outs.filter((o) => !o.failed).length;
        const ms = performance.now() - t0;
        recordSrs(outs);
        store.update("stats", (s) => {
          s.vim.push({ id: uid(), createdAt: Date.now(), kind: "quiz", variant: "Which command?", score: ok * 50, tasks: outs.length, keystrokes: 0, par: 0, durationMs: Math.round(ms), accuracy: outs.length ? Math.round((ok / outs.length) * 100) : 0 });
          const d = (s.days[todayKey()] ??= { minutes: 0, sessions: 0, bestWpm: 0 });
          d.sessions++; // time is tracked by activity.ts
        });
        const missed = outs.filter((o) => o.failed);
        mount(root, h("h1", null, "Quiz complete"), h("div", { class: "card stack" },
          h("div", { class: "row", style: "gap:2.5rem" }, h("div", null, h("div", { class: "big" }, `${ok}/${outs.length}`), h("div", { class: "dim" }, "right")), h("div", null, h("div", { class: "big" }, fmtMs(ms)), h("div", { class: "dim" }, "time"))),
          missed.length ? h("div", null, h("h3", null, "To review"), ...missed.map((o) => h("div", { class: "row", style: "margin:0.3rem 0" }, keycaps(o.task.solutions[0]!), h("span", { class: "dim" }, o.task.prompt)))) : h("p", { class: "good" }, "No mistakes."),
          h("div", { class: "row" }, button("Again", start, "btn primary"), h("a", { class: "btn", href: "#/practice" }, "Practice"))));
      };
      ask();
    }

    start();
    return () => setKeys(null);
  },
};

export default page;

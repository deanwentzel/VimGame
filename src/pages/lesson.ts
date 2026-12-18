// Lesson page (spec §7.2): explanation, demo, practice tasks with hints, solution, feedback.

import type { Page } from "../router";
import type { Lesson, Task, VimEvent, WsTask } from "../types";
import { h, mount, keycaps, richText, button, starsText, toast, put } from "../ui/dom";
import { trackById, lessonById, ALL_LESSONS } from "../data/lessons";
import { commandById } from "../data/commands";
import { tasksForLesson, wsTasksForLesson } from "../data/tasks/index";
import { store, settings } from "../app";
import { Editor } from "../vim/render";
import { highlightLines, langForFile } from "../vim/highlight";
import { DemoPlayer } from "../vim/demo";
import { createState } from "../vim/engine";
import { defaultOptions } from "../vim/profile";
import { tokenize } from "../vim/keys";
import { countKeystrokes } from "../vim/keycount";
import { taskState, checkGoal } from "../tasks/runner";
import { wsTaskState } from "../tasks/wsrunner";
import { WorkspaceView } from "../lazyvim/render";
import { checkWsGoal } from "../lazyvim/workspace";
import { isLessonUnlocked, recordAttempt } from "../progress";
import { onHotkey } from "../hotkeys";
import { go } from "../router";
import { sound } from "../ui/sound";

type AnyTask = Task | WsTask;
const isWs = (t: AnyTask): t is WsTask => "workspace" in t;

export function vimOverrides() {
  const s = settings();
  return { relativenumber: s.relativeNumber, escMapping: s.escMapping, smartEnter: s.smartEnter } as const;
}

/** Goal preview: the goal text (syntax-coloured like the editor) with the changed region, or the
 *  goal cursor, marked. */
export function goalView(task: Task): HTMLElement {
  const start = task.start.text, goal = task.goal.text;
  const el = h("div", { class: "goal", "aria-label": "Goal" });
  const lines = goal.split("\n");
  const lang = settings().syntaxHighlight ? langForFile(task.filename ?? "practice.txt", lines) : null;
  const syn = lang ? highlightLines(lines, lang) : null;
  // extra classes per index of `goal`, and where a zero-width marker goes
  const extra: string[] = new Array(goal.length).fill("");
  let cursorAt = -1, removedAt = -1;
  if (task.goalCursor && start === goal) {
    const [line, col] = task.goalCursor;
    let off = 0;
    for (let i = 0; i < line; i++) off += lines[i]!.length + 1;
    if (col < (lines[line]?.length ?? 0)) extra[off + col] = "gcur"; else cursorAt = off + (lines[line]?.length ?? 0);
  } else {
    let p = 0;
    while (p < start.length && p < goal.length && start[p] === goal[p]) p++;
    let s = 0;
    while (s < start.length - p && s < goal.length - p && start[start.length - 1 - s] === goal[goal.length - 1 - s]) s++;
    for (let i = p; i < goal.length - s; i++) extra[i] = "add";
    if (p === goal.length - s && start.length > goal.length) removedAt = p;
  }
  let off = 0;
  lines.forEach((line, li) => {
    let run = "", runCls = "";
    const flush = () => { if (run) el.append(runCls ? h("span", { class: runCls }, run) : run); run = ""; };
    for (let c = 0; c <= line.length; c++) {
      const at = off + c;
      if (at === removedAt) { flush(); el.append(h("span", { class: "add", title: "text removed here" }, "")); }
      if (at === cursorAt) { flush(); el.append(h("span", { class: "gcur" }, " ")); }
      if (c === line.length) break;
      const cls = `${syn?.[li]?.[c] ?? ""} ${extra[at] ?? ""}`.trim();
      if (cls !== runCls) { flush(); runCls = cls; }
      run += line[c];
    }
    flush();
    if (li < lines.length - 1) el.append("\n");
    off += line.length + 1;
  });
  if (!goal) el.append(h("span", { class: "dim" }, "(empty buffer)"));
  return el;
}

function wsGoalText(t: WsTask): string {
  return t.prompt;
}

const page: Page = {
  mount({ root, params }) {
    const [trackId, lessonId] = params as [string, string];
    const track = trackById(trackId);
    const lesson = lessonById(lessonId);
    if (!track || !lesson) { mount(root, h("h1", null, "Lesson not found"), h("p", null, h("a", { href: "#/lessons" }, "Back to lessons"))); return; }
    if (!isLessonUnlocked(lesson.id)) {
      mount(root, h("h1", null, "This lesson is locked"), h("div", { class: "card" }, h("p", null, "Complete the previous lesson first, or turn on \"Unlock everything\" in Settings."), h("a", { class: "btn", href: "#/lessons" }, "Back to lessons")));
      return;
    }
    const tasks: AnyTask[] = track.workspace ? wsTasksForLesson(lesson.id) : tasksForLesson(lesson.id);
    store.update("progress", (p) => { p.lastLesson = lesson.id; });
    return runLesson(root, lesson, track.number, track.title, tasks);
  },
};

function runLesson(root: HTMLElement, lesson: Lesson, trackNo: number, trackTitle: string, tasks: AnyTask[]): () => void {
  const cleanups: (() => void)[] = [];
  const idx = ALL_LESSONS.findIndex((l) => l.id === lesson.id);
  const prev = ALL_LESSONS[idx - 1], next = ALL_LESSONS[idx + 1];
  const progressText = h("span", { class: "dim" });
  const header = h("div", { class: "row spread", style: "margin-bottom:1rem" },
    h("div", null, h("a", { href: "#/lessons", class: "dim" }, `← Track ${trackNo}: ${trackTitle}`), h("h1", { style: "margin:0.3rem 0 0" }, lesson.title)),
    h("div", { class: "row" }, progressText,
      prev ? h("a", { class: "btn small", href: `#/lessons/${prev.trackId}/${prev.id}` }, "← Prev") : null,
      next ? h("a", { class: "btn small", href: `#/lessons/${next.trackId}/${next.id}` }, "Next →") : null));

  // explain panel
  const cmds = lesson.commandIds.map((id) => commandById(id)).filter((c) => !!c);
  const explain = h("section", { class: "card explain", "aria-label": "Explanation" },
    h("ul", { style: "padding-left:1.2rem;margin:0 0 0.8rem" }, ...lesson.explain.map((s) => h("li", null, richText(s)))),
    h("div", { class: "stack", style: "--gap:0.35rem" }, ...cmds.map((c) => h("div", { class: "row" }, keycaps(c.keys.replace(/^[a-z]:/, "")), h("span", null, c.name), c.lazyvimNote ? h("span", { class: "pill accent", title: c.lazyvimNote }, "LazyVim") : null))),
    lesson.example ? h("div", { style: "margin-top:0.8rem" }, h("div", { class: "dim" }, "Example: ", keycaps(lesson.example.keys)),
      h("div", { class: "row", style: "align-items:stretch" }, h("div", { class: "goal" }, lesson.example.before), h("span", { style: "align-self:center" }, "→"), h("div", { class: "goal" }, lesson.example.after))) : null);

  // demo
  let demoArea: HTMLElement | null = null;
  if (lesson.demo) {
    const d = lesson.demo;
    const player = new DemoPlayer(() => createState(d.text, { ...defaultOptions("lazyvim"), ...vimOverrides() }, d.cursor, "demo.txt"), d.keys, { rows: Math.max(4, d.text.split("\n").length + 1) });
    demoArea = h("section", { class: "card", "aria-label": "Demo" }, h("h3", { style: "margin:0 0 0.5rem" }, "Demo"), player.el);
    cleanups.push(() => player.destroy());
  }

  // tasks
  const taskArea = h("section", { class: "stack", "aria-label": "Practice tasks" });
  const side = h("aside", { class: "stack" });
  mount(root, header, h("div", { class: "lesson-layout" }, h("div", { class: "stack" }, explain, demoArea, taskArea), side));

  let current = 0;
  let solvedThisSession = new Set<string>();
  const lp = () => store.data.progress.lessons[lesson.id];

  function renderSide(): void {
    const l = lp();
    side.replaceChildren(
      h("div", { class: "card" }, h("h3", null, "Tasks"),
        h("div", { class: "task-list" }, ...tasks.map((t, i) => {
          const passed = l?.tasks[t.id]?.passed;
          return h("button", { class: `task-dot${passed ? " passed" : ""}${i === current ? " cur" : ""}`, title: t.prompt, "aria-label": `Task ${i + 1}${passed ? " (passed)" : ""}`, onclick: () => showTask(i) }, String(i + 1));
        })),
        l ? h("p", { class: "dim", style: "margin:0.6rem 0 0" }, `${Object.values(l.tasks).filter((x) => x.passed).length} of ${tasks.length} passed`, l.completed ? h("span", { class: "good" }, " · complete ✓") : null) : null),
      h("div", { class: "card dim", style: "font-size:0.88rem" },
        h("p", null, "Click the editor (or Tab to it) and type. Arrow keys are off: use Vim motions."),
        h("p", null, h("kbd", null, "Alt"), "+", h("kbd", null, "R"), " resets the task. ", h("kbd", null, "Alt"), "+", h("kbd", null, "C"), " opens the cheat sheet."),
        h("p", { style: "margin:0" }, "Pass: reach the goal within 3× par without showing the solution.")));
    progressText.textContent = `Task ${Math.min(current + 1, tasks.length)} / ${tasks.length}`;
  }

  let taskCleanup = () => {};
  function showTask(i: number): void {
    taskCleanup();
    current = i;
    renderSide();
    if (i >= tasks.length) { showSummary(); return; }
    const task = tasks[i]!;
    taskCleanup = isWs(task) ? runWsTask(task) : runVimTask(task);
  }

  function feedbackBox(task: AnyTask, keys: number, hintsUsed: number, revealed: boolean, ms: number, route: string): HTMLElement {
    const res = recordAttempt(task, keys, ms, hintsUsed, revealed, route, tasks.length);
    solvedThisSession.add(task.id);
    renderSide();
    if (res.passed) sound("success"); else sound("error");
    if (res.lessonCompleted) toast(`Lesson complete: ${lesson.title}`, "good", 3500);
    const box = h("div", { class: `feedback ${res.passed ? "good" : "bad"}`, role: "status", "aria-live": "polite" });
    const nextBtn = button(i18nNext(), () => showTask(current + 1), "btn primary");
    put(box, 
      h("div", { class: "row spread" },
        h("strong", null, res.passed ? (revealed ? "Solved with the solution shown" : "Solved!") : "Solved, but not passed"),
        res.passed ? h("span", { class: "stars", "aria-label": `${res.stars} stars` }, starsText(res.stars)) : null),
      h("p", { style: "margin:0.4rem 0" }, `${keys} keystrokes · par ${task.par}`,
        keys > task.par ? h("span", null, " · a shorter route: ", keycaps(task.solutions[0]!), ` (${task.par} keys)`) : keys < task.par ? h("span", { class: "good" }, " · you beat par!") : null),
      !res.passed && !revealed ? h("p", { class: "dim", style: "margin:0 0 0.4rem" }, `To pass, reach the goal in ${task.par * 3} keystrokes or fewer.`) : null,
      h("div", { class: "row" }, nextBtn, button("Try again", () => showTask(current), "btn")));
    setTimeout(() => nextBtn.focus(), 30);
    return box;
  }

  function i18nNext(): string { return current + 1 >= tasks.length ? "Finish lesson" : "Next task →"; }

  function hintsBox(task: AnyTask, onHint: (n: number) => void, onReveal: () => void): HTMLElement {
    let shown = 0;
    const list = h("div", { class: "stack", style: "--gap:0.3rem" });
    const hintBtn = button("Hint", () => {
      const full = settings().hintMode === "full";
      shown = full ? task.hints.length : Math.min(task.hints.length, shown + 1);
      list.replaceChildren(...task.hints.slice(0, shown).map((t, i) => h("div", { class: "dim" }, i === task.hints.length - 1 ? keycaps(t) : richText(t))));
      onHint(shown);
      if (shown >= task.hints.length) hintBtn.disabled = true;
    }, "btn small");
    return h("div", null, h("div", { class: "row" }, hintBtn, button("Show solution", onReveal, "btn small"), button("Reset (Alt+R)", () => showTask(current), "btn small")), list);
  }

  function runVimTask(task: Task): () => void {
    const tokens: string[] = [];
    const events: VimEvent[] = [];
    let hints = 0, revealed = false, startedAt = 0, done = false;
    let cancelPlay = () => {};
    const counter = h("span", { class: "counter" });
    const updateCounter = () => { counter.textContent = `${countKeystrokes(tokens)} keys · par ${task.par}`; };
    const fb = h("div");
    const editor = new Editor(taskState(task, { autopairs: settings().autopairs, overrides: vimOverrides() }), {
      allowArrows: settings().allowArrows, keyOverlay: settings().keyOverlay, relativeNumber: settings().relativeNumber,
      label: `Task editor: ${task.prompt}`,
      beforeKey: () => !done,
      onKey: (tok, ev) => {
        if (!startedAt) startedAt = performance.now();
        tokens.push(tok);
        events.push(...ev);
        updateCounter();
        if (checkGoal(task, editor.state, events).done) {
          done = true;
          fb.replaceChildren(feedbackBox(task, countKeystrokes(tokens), hints, revealed, performance.now() - startedAt, tokens.join("")));
        }
      },
    });
    updateCounter();
    const reveal = () => {
      revealed = true;
      tokens.length = 0;
      events.length = 0;
      editor.setState(taskState(task, { autopairs: settings().autopairs, overrides: vimOverrides() }));
      startedAt = performance.now();
      cancelPlay = editor.play(task.solutions[0]!, 450);
    };
    const body = h("div", { class: "card stack" },
      h("div", { class: "task-head" }, h("div", { class: "task-prompt" }, richText(task.prompt)), counter),
      h("div", null, h("div", { class: "dim", style: "font-size:0.85rem;margin-bottom:0.2rem" }, task.goalCursor && task.start.text === task.goal.text ? "Goal: put the cursor here" : "Goal"), goalView(task)),
      editor.el,
      hintsBox(task, (n) => { hints = n; }, reveal), fb);
    taskArea.replaceChildren(body);
    setTimeout(() => editor.focus(), 30);
    const off = onHotkey("reset", () => showTask(current));
    return () => { off(); cancelPlay(); };
  }

  function runWsTask(task: WsTask): () => void {
    const tokens: string[] = [];
    let hints = 0, revealed = false, startedAt = 0, done = false;
    let cancel = () => {};
    const counter = h("span", { class: "counter" });
    const updateCounter = () => { counter.textContent = `${countKeystrokes(tokens)} keys · par ${task.par}`; };
    const fb = h("div");
    const view = new WorkspaceView(wsTaskState(task, undefined), {
      allowArrows: settings().allowArrows,
      onKey: (tok) => {
        if (done) return;
        if (!startedAt) startedAt = performance.now();
        tokens.push(tok);
        updateCounter();
        if (checkWsGoal(view.ws, task.goal)) {
          done = true;
          fb.replaceChildren(feedbackBox(task, countKeystrokes(tokens), hints, revealed, performance.now() - startedAt, tokens.join("")));
        }
      },
    });
    updateCounter();
    const reveal = () => {
      revealed = true;
      tokens.length = 0;
      view.setWorkspace(wsTaskState(task));
      startedAt = performance.now();
      const toks = tokenize(task.solutions[0]!);
      let k = 0;
      let timer = 0;
      const step = () => { if (k < toks.length && !done) { view.key(toks[k++]!); timer = window.setTimeout(step, 450); } };
      timer = window.setTimeout(step, 450);
      cancel = () => clearTimeout(timer);
    };
    const body = h("div", { class: "card stack" },
      h("div", { class: "task-head" }, h("div", { class: "task-prompt" }, richText(wsGoalText(task))), counter),
      view.el, hintsBox(task, (n) => { hints = n; }, reveal), fb,
      h("p", { class: "dim", style: "font-size:0.85rem;margin:0" }, "Space is the leader key: press it and wait to see what comes next."));
    taskArea.replaceChildren(body);
    setTimeout(() => view.focus(), 30);
    const off = onHotkey("reset", () => showTask(current));
    return () => { off(); cancel(); };
  }

  function showSummary(): void {
    const l = lp();
    const passed = tasks.filter((t) => l?.tasks[t.id]?.passed);
    const missing = tasks.map((t, i) => [t, i] as const).filter(([t]) => !l?.tasks[t.id]?.passed);
    taskArea.replaceChildren(h("div", { class: "card stack" },
      h("h2", null, l?.completed ? "Lesson complete 🎉" : "Lesson summary"),
      h("p", null, `${passed.length} of ${tasks.length} tasks passed.`, l?.completed ? h("span", { class: "stars" }, " " + starsText(l.stars)) : ` You need ${Math.ceil(tasks.length * 0.9)} to complete the lesson.`),
      missing.length ? h("div", null, h("p", { class: "dim" }, "Retry:"), h("div", { class: "row" }, ...missing.map(([t, i]) => button(`Task ${i + 1}`, () => showTask(i), "btn small", { title: t.prompt })))) : null,
      h("div", { class: "row" },
        next ? button(`Next lesson: ${next.title} →`, () => go(`/lessons/${next.trackId}/${next.id}`), "btn primary") : h("a", { class: "btn primary", href: "#/practice" }, "Go practise"),
        button("Replay lesson", () => { solvedThisSession = new Set(); showTask(0); }, "btn"))));
  }

  // start at the first task not passed yet
  const firstOpen = tasks.findIndex((t) => !lp()?.tasks[t.id]?.passed);
  showTask(firstOpen < 0 ? 0 : firstOpen);
  return () => { taskCleanup(); for (const c of cleanups) c(); };
}

export default page;

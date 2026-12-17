// A single vim task in an editor, used by tests, drills, weak spots, mixed mode and games.

import type { Task, VimEvent } from "../types";
import { h, richText, keycaps } from "../ui/dom";
import { Editor } from "../vim/render";
import { taskState, checkGoal } from "../tasks/runner";
import { countKeystrokes } from "../vim/keycount";
import { tokenize, untokenize } from "../vim/keys";
import { settings } from "../app";
import { goalView, vimOverrides } from "./lesson";

export interface TaskOutcome { task: Task; keystrokes: number; ms: number; route: string; failed: boolean }

export interface TaskPlayerOpts {
  strict?: boolean;              // drills: the key sequence must be one of the solutions
  showGoal?: boolean;
  onDone: (o: TaskOutcome) => void;
  label?: string;
}

export class TaskPlayer {
  readonly el: HTMLElement;
  readonly editor: Editor;
  private tokens: string[] = [];
  private events: VimEvent[] = [];
  private startedAt = 0;
  private done = false;
  private counter = h("span", { class: "counter" });

  constructor(readonly task: Task, private opts: TaskPlayerOpts) {
    this.editor = new Editor(taskState(task, { autopairs: settings().autopairs, overrides: vimOverrides() }), {
      allowArrows: settings().allowArrows, keyOverlay: settings().keyOverlay, relativeNumber: settings().relativeNumber,
      label: opts.label ?? `Task editor: ${task.prompt}`,
      beforeKey: () => !this.done,
      onKey: (tok, ev) => this.onKey(tok, ev),
    });
    this.updateCounter();
    this.el = h("div", { class: "stack" },
      h("div", { class: "task-head" }, h("div", { class: "task-prompt" }, richText(task.prompt)), this.counter),
      opts.showGoal === false ? null : goalView(task),
      this.editor.el);
  }

  focus(): void { setTimeout(() => this.editor.focus(), 20); }

  private updateCounter(): void { this.counter.textContent = `${countKeystrokes(this.tokens)} keys · par ${this.task.par}`; }

  private onKey(tok: string, ev: VimEvent[]): void {
    if (!this.startedAt) this.startedAt = performance.now();
    this.tokens.push(tok);
    this.events.push(...ev);
    this.updateCounter();
    if (this.opts.strict) {
      const typed = this.tokens;
      const ok = this.task.solutions.some((s) => { const t = tokenize(s); return typed.every((k, i) => t[i] === k); });
      if (!ok) { this.finish(true); return; }
      if (this.task.solutions.some((s) => tokenize(s).length === typed.length && checkGoal(this.task, this.editor.state, this.events).done)) this.finish(false);
      return;
    }
    if (checkGoal(this.task, this.editor.state, this.events).done) this.finish(false);
  }

  private finish(failed: boolean): void {
    this.done = true;
    this.opts.onDone({ task: this.task, keystrokes: countKeystrokes(this.tokens), ms: performance.now() - (this.startedAt || performance.now()), route: untokenize(this.tokens), failed });
  }

  /** Give up: counts as failed. */
  skip(): void { if (!this.done) this.finish(true); }
}

export function solutionLine(task: Task): HTMLElement {
  return h("span", null, keycaps(task.solutions[0]!), h("span", { class: "dim" }, ` (${task.par} keys)`));
}

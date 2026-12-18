// Typing box component: renders a TypingState and feeds key presses to the typing engine.
// Updates only the spans around the caret on each key, so long passages stay fast.

import { h } from "../ui/dom";
import { createTypingState, typeChar, backspace, finish, ghostTargets, type TypingOptions, type TypingState } from "./engine";

export interface TypingBoxOpts {
  caret?: "line" | "block" | "underline";
  lines?: number;               // visible lines
  onKey?: (st: TypingState, ok: boolean) => void;
  onFinish?: (st: TypingState) => void;
  onStart?: (st: TypingState) => void;
  onEscape?: () => void;
  label?: string;
  /** Syntax class per character of the target (code tests). Shown on correctly typed characters. */
  syntax?: string[];
}

export class TypingBox {
  readonly el: HTMLElement;
  readonly area: HTMLElement;
  st: TypingState;
  private spans: HTMLElement[] = [];
  private ghostEl: HTMLElement;
  private lastPos = 0;
  private ghosted = new Set<number>();
  private idleTimer = 0;
  private syntax: string[];

  constructor(target: string, options: TypingOptions, private opts: TypingBoxOpts = {}) {
    this.st = createTypingState(target, options);
    this.syntax = opts.syntax ?? [];
    this.ghostEl = h("span", { class: "ghost", "aria-hidden": "true" });
    this.area = h("div", {
      class: `typing-area caret-${opts.caret ?? "line"}`, tabindex: 0, role: "textbox",
      "aria-label": opts.label ?? "Typing test. Start typing to begin.", "aria-readonly": "false",
      style: `--lines:${opts.lines ?? 4}`,
    });
    this.el = h("div", { class: "typing-wrap" }, this.area, h("div", { class: "typing-blur-msg" }, "Click here or press Tab to focus"));
    this.area.addEventListener("keydown", (e) => this.onKeyDown(e));
    this.area.addEventListener("mousedown", (e) => { e.preventDefault(); this.area.focus(); });
    this.build();
  }

  focus(): void { this.area.focus({ preventScroll: true }); }

  private build(): void {
    this.spans = this.st.chars.map((c) => charSpan(c.ch));
    this.area.replaceChildren(...this.spans.flatMap(withBreak), h("span", { class: "end" }, " "));
    for (let i = 0; i < this.spans.length; i++) this.paint(i);
    this.lastPos = this.st.pos;
    this.placeCaret();
  }

  private paint(i: number): void {
    const s = this.spans[i];
    const c = this.st.chars[i];
    if (!s || !c) return;
    let cls = c.ch === "\n" ? "nl" : "";
    if (c.typed !== null) cls += c.correct ? (c.everWrong ? " fixed ok" : " ok") : " no";
    if (c.auto) cls += " ok";
    if (i === this.st.pos && !this.st.finished) cls += " caret";
    if (this.ghosted.has(i)) cls += " ghosted";
    if (this.syntax[i]) cls += " " + this.syntax[i];
    s.className = cls.trim();
    if (c.typed !== null && !c.correct && c.ch !== "\n" && c.ch !== " ") s.textContent = c.ch;
  }

  private placeCaret(): void {
    const pos = this.st.pos;
    // Ghost closers: mark the closer already in the target (text never shifts). A ghost with no
    // closer on this line (it would be dropped by Enter) is shown at the end of the line.
    const targets = this.st.finished ? [] : ghostTargets(this.st);
    const next = new Set(targets.filter((t) => t >= 0));
    const old = this.ghosted;
    this.ghosted = next;
    for (const i of old) if (!next.has(i)) this.paint(i);
    for (const i of next) if (!old.has(i)) this.paint(i);
    const loose = this.st.ghosts.filter((_, k) => targets[this.st.ghosts.length - 1 - k] === -1);
    this.ghostEl.textContent = loose.map((g) => g.ch).reverse().join("");
    if (this.ghostEl.textContent) {
      let nl = pos;
      while (nl < this.st.chars.length && this.st.chars[nl]!.ch !== "\n") nl++;
      this.area.insertBefore(this.ghostEl, this.spans[nl] ?? this.area.lastChild);
    } else this.ghostEl.remove();
    const s = this.spans[pos];
    if (s && typeof s.offsetTop === "number") {
      const lh = s.offsetHeight || 24;
      const target = Math.max(0, s.offsetTop - this.area.offsetTop - lh);
      if (Math.abs(this.area.scrollTop - target) > lh / 2) this.area.scrollTop = target;
    }
  }

  private refresh(from: number, to: number): void {
    for (let i = Math.max(0, from - 1); i <= Math.min(this.spans.length - 1, to + 1); i++) this.paint(i);
    this.placeCaret();
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (e.isComposing || e.metaKey || (e.altKey && !e.ctrlKey)) return;
    if (this.st.finished) return;
    const now = performance.now();
    let handled = true;
    let ok = false;
    const before = this.st.pos;
    const wasStarted = this.st.startedAt !== null;
    if (e.key === "Escape") { this.opts.onEscape?.(); e.preventDefault(); return; }
    if (e.key === "Backspace") {
      backspace(this.st, now, e.ctrlKey);
    } else if (e.key === "Enter") {
      ok = typeChar(this.st, "\n", now) && this.st.chars[before]?.ch === "\n";
    } else if (e.key === "Tab") {
      if (this.st.chars[this.st.pos]?.ch === "\t") ok = typeChar(this.st, "\t", now); else handled = false;
    } else if (e.key.length === 1 && !e.ctrlKey) {
      typeChar(this.st, e.key, now);
      ok = this.st.chars[before]?.correct ?? false;
    } else handled = false;
    if (!handled) return;
    e.preventDefault();
    this.area.classList.add("typing");
    clearTimeout(this.idleTimer);
    this.idleTimer = window.setTimeout(() => this.area.classList.remove("typing"), 800);
    if (!wasStarted && this.st.startedAt !== null) this.opts.onStart?.(this.st);
    if (this.st.pos > this.spans.length) this.st.pos = this.spans.length;
    this.refresh(Math.min(before, this.lastPos, this.st.pos), Math.max(before, this.lastPos, this.st.pos));
    this.lastPos = this.st.pos;
    this.opts.onKey?.(this.st, ok);
    if (this.st.finished) { if (this.st.endedAt === null) finish(this.st, now); this.paint(this.st.pos - 1); this.opts.onFinish?.(this.st); }
  }

  /** End the test now (timed mode). */
  stop(): void {
    if (!this.st.finished) finish(this.st, performance.now());
    this.paint(this.st.pos);
    this.ghostEl.remove();
  }

  /** Append more text (timed tests that run out). */
  extend(more: string, syntax?: string[]): void {
    const base = this.st.chars.length;
    if (syntax) { this.syntax.length = base; syntax.forEach((cls, k) => { this.syntax[base + k] = cls; }); }
    for (const ch of more) this.st.chars.push({ ch, typed: null, correct: false, auto: false, everWrong: false });
    this.st.target += more;
    const end = this.area.lastChild;
    for (let i = base; i < this.st.chars.length; i++) {
      const c = this.st.chars[i]!;
      const s = charSpan(c.ch);
      this.spans.push(s);
      for (const n of withBreak(s)) this.area.insertBefore(n, end);
    }
  }
}

/** A newline is shown as "↵" at the end of its own line; the real line break follows the span,
 *  so the caret on a newline stays on the line you are finishing. */
function charSpan(ch: string): HTMLElement {
  return ch === "\n" ? h("span", { class: "nl" }, "↵") : h("span", null, ch);
}
function withBreak(s: HTMLElement): Node[] {
  return s.className.includes("nl") ? [s, document.createTextNode("\n")] : [s];
}

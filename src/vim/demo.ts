// Demo player: a read-only editor that plays a key sequence with Play/Pause, single-step,
// restart and speed controls. The key strip shows which keys have played and which is next.

import type { VimState } from "../types";
import { h, button } from "../ui/dom";
import { Editor } from "./render";
import { tokenize } from "./keys";
import { reducedMotion } from "../app";

const SPEEDS: [number, string][] = [[0.5, "0.5×"], [1, "1×"], [1.5, "1.5×"]];
let speed = 1; // remembered for the session

function capLabel(t: string): string {
  if (t === " ") return "Space";
  if (t === "<CR>") return "Enter";
  if (t.startsWith("<") && t.length > 1) return t.slice(1, -1);
  return t;
}

export interface DemoOpts { rows?: number; autoplay?: boolean; ms?: number }

export class DemoPlayer {
  readonly el: HTMLElement;
  private ed!: Editor;
  private toks: string[];
  private i = 0;
  private timer = 0;
  private playing = false;
  private holder = h("div");
  private caps: HTMLElement[];
  private playBtn: HTMLButtonElement;
  private status = h("span", { class: "dim demo-status", "aria-live": "polite" });
  private fill = h("div", { class: "demo-fill" });
  private bar: HTMLElement;
  private time = h("span", { class: "dim mono demo-time" });

  constructor(private make: () => VimState, keys: string, private opts: DemoOpts = {}) {
    this.toks = tokenize(keys);
    this.caps = this.toks.map((t, k) => {
      const c = h("kbd", { title: "Jump to after this key" }, capLabel(t));
      c.addEventListener("click", () => this.seek(k + 1));
      return c;
    });
    this.bar = h("div", { class: "demo-bar", role: "slider", tabindex: 0, "aria-label": "Demo position", "aria-valuemin": "0", "aria-valuemax": String(this.toks.length) }, this.fill);
    this.bar.addEventListener("click", (e) => {
      const r = this.bar.getBoundingClientRect();
      const frac = r.width ? Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) : 0;
      this.seek(Math.round(frac * this.toks.length));
    });
    this.bar.addEventListener("keydown", (e) => {
      const to = e.key === "ArrowLeft" ? this.i - 1 : e.key === "ArrowRight" ? this.i + 1 : e.key === "Home" ? 0 : e.key === "End" ? this.toks.length : null;
      if (to === null) return;
      e.preventDefault();
      this.seek(to);
    });
    this.playBtn = button("▶ Play", () => this.toggle(), "btn small primary", { "aria-label": "Play demo" });
    const speedSel = h("div", { class: "seg", role: "group", "aria-label": "Speed" }, ...SPEEDS.map(([v, l]) => {
      const b = h("button", { type: "button", class: v === speed ? "on" : "", "aria-pressed": String(v === speed) }, l);
      b.addEventListener("click", () => {
        speed = v;
        for (const x of speedSel.children) { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", String(x === b)); }
        this.render();
      });
      return b;
    }));
    this.el = h("div", { class: "demo stack", style: "--gap:0.5rem" },
      h("div", { class: "row" }, this.playBtn,
        button("⏭ Next key", () => { this.pause(); this.step(); }, "btn small", { title: "Play one key" }),
        button("↺ Restart", () => { this.reset(); this.render(); }, "btn small"),
        speedSel, this.status),
      h("div", { class: "row demo-progress" }, this.bar, this.time),
      h("div", { class: "keys demo-keys", "aria-label": "Demo keys" }, ...this.caps),
      this.holder);
    this.reset();
    this.render();
    if (opts.autoplay) this.play();
  }

  private reset(): void {
    clearTimeout(this.timer);
    this.playing = false;
    this.i = 0;
    this.ed = new Editor(this.make(), { interactive: false, keyOverlay: true, rows: this.opts.rows });
    this.holder.replaceChildren(this.ed.el);
  }

  private delay(): number { return (this.opts.ms ?? (reducedMotion() ? 650 : 420)) / speed; }

  private step(): void {
    if (this.i >= this.toks.length) return;
    this.ed.key(this.toks[this.i++]!);
    this.render();
  }

  private tick = (): void => {
    if (!this.playing) return;
    this.step();
    if (this.i >= this.toks.length) { this.playing = false; this.render(); return; }
    this.timer = window.setTimeout(this.tick, this.delay());
  };

  play(): void {
    if (this.i >= this.toks.length) this.reset();
    this.playing = true;
    this.render();
    this.timer = window.setTimeout(this.tick, this.i === 0 ? 350 : this.delay());
  }

  pause(): void {
    clearTimeout(this.timer);
    this.playing = false;
    this.render();
  }

  /** Jump to the state after `n` keys (replayed instantly). Keeps playing if it was playing. */
  seek(n: number): void {
    const was = this.playing;
    this.reset();
    const target = Math.max(0, Math.min(this.toks.length, n));
    while (this.i < target) this.ed.key(this.toks[this.i++]!);
    if (was && this.i < this.toks.length) this.play(); else this.render();
  }

  toggle(): void { if (this.playing) this.pause(); else this.play(); }

  private render(): void {
    const done = this.i >= this.toks.length;
    this.caps.forEach((c, k) => { c.className = k < this.i ? "done" : k === this.i && !done ? "next" : ""; });
    this.playBtn.textContent = this.playing ? "❚❚ Pause" : done ? "↺ Play again" : this.i ? "▶ Resume" : "▶ Play";
    this.playBtn.setAttribute("aria-label", this.playing ? "Pause demo" : "Play demo");
    const n = this.toks.length;
    const per = this.delay();
    const fmt = (ms: number) => { const sec = Math.round(ms / 1000); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`; };
    this.fill.style.width = `${n ? (this.i / n) * 100 : 0}%`;
    this.time.textContent = `${fmt(this.i * per)} / ${fmt(n * per)}`;
    this.bar.setAttribute("aria-valuenow", String(this.i));
    this.bar.setAttribute("aria-valuetext", `key ${this.i} of ${n}`);
    this.status.textContent = done ? "Done" : this.playing ? "" : this.i ? `Paused at key ${this.i + 1} of ${this.toks.length}` : "";
  }

  destroy(): void { clearTimeout(this.timer); this.playing = false; }
}

// A grid of character cells for the hjkl games. Only cells that changed are touched each frame.

import { h } from "../ui/dom";

export class Board {
  readonly el: HTMLElement;
  private cells: HTMLElement[] = [];
  private prev: string[] = [];

  constructor(readonly w: number, readonly hgt: number, label: string) {
    this.el = h("div", { class: "grid-board", role: "img", "aria-label": label, style: `--cols:${w};--rows:${hgt}` });
    for (let i = 0; i < w * hgt; i++) {
      const c = h("span", { class: "gc" });
      this.cells.push(c);
      this.prev.push("");
      this.el.appendChild(c);
    }
  }

  /** Set a cell's class (after "gc") and text. */
  set(x: number, y: number, cls: string, text = ""): void {
    const i = y * this.w + x;
    const key = cls + "\u0000" + text;
    if (this.prev[i] === key) return;
    this.prev[i] = key;
    const c = this.cells[i]!;
    c.className = cls ? `gc ${cls}` : "gc";
    c.textContent = text;
  }
}

/** Small "h ← j ↓ k ↑ l →" key legend. */
export function hjklLegend(extra?: string): HTMLElement {
  return h("p", { class: "dim grid-legend" },
    ...(["h ←", "j ↓", "k ↑", "l →"].map((t) => h("span", null, h("kbd", null, t[0]!), t.slice(1)))),
    extra ? h("span", null, extra) : null);
}

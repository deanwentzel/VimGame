// Renders the fake LazyVim workspace (spec §9.2): bufferline, explorer, windows, status line,
// command line, pickers, prompts and a which-key popup.

import type { VimEvent, VimState } from "../types";
import { h } from "../ui/dom";
import { eventToToken } from "../vim/keys";
import { isBlockedKey } from "../vim/keycount";
import { modeName } from "../vim/render";
import { visualSelection } from "../vim/engine";
import { highlightLines, langForFile, type Tok } from "../vim/highlight";
import { settings } from "../app";
import { fileIcon, ICONS, GROUP_ICONS, type Icon } from "./icons";
import {
  type Workspace, wsKey, explorerRows, currentBuffer, bufferById, windowRects, whichKey, basename,
} from "./workspace";

export interface WsViewOpts {
  allowArrows?: boolean;
  onKey?: (token: string, events: VimEvent[]) => void;
  onQuit?: () => void;
}

/** An icon span, or null when Nerd Font icons are off. */
function icon(i: Icon | undefined): HTMLElement | null {
  if (!i || !settings().nerdIcons) return null;
  return h("i", { class: "ni", style: `color:${i.color}`, "aria-hidden": "true" }, i.glyph);
}

function modeClass(st: VimState): string {
  const m = st.mode;
  return m === "insert" ? "m-insert" : m.startsWith("visual") ? "m-visual" : m === "replace" ? "m-replace" : m === "command" ? "m-command" : "";
}

export class WorkspaceView {
  readonly el: HTMLElement;
  private whichTimer = 0;
  private showWhich = false;
  private notice = "";
  /** Text rows that fit in the window area. The box grows with the browser window (CSS), so this is
   *  measured after layout and on every resize; 22 until the first measurement. */
  private rows = 22;

  constructor(public ws: Workspace, private opts: WsViewOpts = {}) {
    this.el = h("div", { class: "ws", tabindex: 0, role: "application", "aria-label": "LazyVim workspace. Press keys to use it." });
    this.el.addEventListener("keydown", (e) => this.onKeyDown(e));
    this.el.addEventListener("mousedown", (e) => { e.preventDefault(); this.el.focus(); });
    this.render();
    if (typeof ResizeObserver !== "undefined") new ResizeObserver(() => { if (this.measure()) this.render(); }).observe(this.el);
  }

  /** Re-measure how many rows fit; true when that changed. */
  private measure(): boolean {
    const wins = this.el.querySelector<HTMLElement>(".ws-wins");
    const lineH = parseFloat(getComputedStyle(this.el).fontSize) * 1.45;
    if (!wins || !wins.clientHeight || !lineH) return false;
    const rows = Math.max(8, Math.floor(wins.clientHeight / lineH));
    if (rows === this.rows) return false;
    this.rows = rows;
    return true;
  }

  setWorkspace(ws: Workspace): void { this.ws = ws; this.showWhich = false; this.render(); }
  focus(): void { this.el.focus({ preventScroll: true }); }

  private onKeyDown(e: KeyboardEvent): void {
    if (e.isComposing || (e.altKey && !e.ctrlKey)) return;
    const token = eventToToken(e);
    if (!token) return;
    e.preventDefault();
    e.stopPropagation();
    const inText = this.ws.focus === "picker" || this.ws.focus === "prompt" || currentBuffer(this.ws).state.mode === "insert";
    if (!inText && isBlockedKey(token, !!this.opts.allowArrows) && !(this.ws.focus === "picker")) { this.notice = "Try a vim motion instead"; this.render(); return; }
    this.key(token);
  }

  key(token: string): VimEvent[] {
    this.notice = "";
    const events = wsKey(this.ws, token);
    clearTimeout(this.whichTimer);
    this.showWhich = false;
    if (this.ws.pending.length && this.ws.pending[0] === " ") this.whichTimer = window.setTimeout(() => { this.showWhich = true; this.render(); }, 300);
    this.render();
    this.opts.onKey?.(token, events);
    if (this.ws.quit) this.opts.onQuit?.();
    return events;
  }

  render(): void {
    const ws = this.ws;
    // bufferline
    const tabs = ws.buffers.filter((b) => b.path || b.id === ws.current).map((b) =>
      h("span", { class: `ws-tab${b.id === ws.current ? " cur" : ""}` }, b.path ? icon(fileIcon(b.path)) : null, (b.path ? basename(b.path) : "[No Name]") + (b.state.modified ? " " + ICONS.modified : "")));
    const bufline = h("div", { class: "ws-bufline" }, ...tabs);
    // explorer
    let explorer: HTMLElement | null = null;
    if (ws.explorer.open) {
      const e = ws.explorer;
      const rows = explorerRows(ws);
      const ci = Math.max(0, rows.findIndex((r) => r.path === e.cursor));
      const maxRows = this.rows - 1; // minus the title row
      const start = Math.max(0, Math.min(ci - Math.floor(maxRows / 2), rows.length - maxRows));
      explorer = h("div", { class: `ws-explorer${ws.focus === "explorer" ? " focused" : ""}` },
        h("div", { class: "ex-title" }, e.filtering || e.filter ? `/ ${e.filter}${e.filtering ? "▏" : ""}` : `  ${ws.name}${e.root ? "/" + e.root : ""}`),
        ...rows.slice(start, start + maxRows).map((r) => h("div", {
          class: `ex-row${r.dir ? " dir" : ""}${r.path === e.cursor ? " cur" : ""}${r.hidden || r.ignored ? " dim" : ""}${e.selected.has(r.path) ? " selmark" : ""}`,
        }, "  ".repeat(r.depth), settings().nerdIcons ? icon(r.dir ? (r.open ? ICONS.dirOpen : ICONS.dir) : fileIcon(r.name)) : (r.dir ? (r.open ? "▾ " : "▸ ") : "  "), (settings().nerdIcons ? " " : "") + r.name + (r.dir ? "/" : ""))));
    }
    // windows
    const wins = h("div", { class: "ws-wins" });
    const rects = ws.zoomed ? [{ win: ws.currentWin, x: 0, y: 0, w: 1, h: 1 }] : windowRects(ws.layout);
    for (const r of rects) {
      const win = ws.windows.find((w) => w.id === r.win)!;
      const buf = bufferById(ws, win.bufId);
      if (!buf) continue;
      const isCur = win.id === ws.currentWin;
      const st = buf.state;
      const cursor = isCur ? st.cursor : win.cursor;
      const box = h("div", { class: `ws-win${isCur ? " cur" : ""}`, style: `left:${r.x * 100}%;top:${r.y * 100}%;width:${r.w * 100}%;height:${r.h * 100}%` });
      const visible = Math.max(3, Math.floor(r.h * this.rows) - 1);
      const top = Math.max(0, Math.min(cursor.line - Math.floor(visible / 2), st.lines.length - visible));
      const lang = settings().syntaxHighlight ? langForFile(buf.path || st.filename, st.lines) : null;
      const syn = lang ? highlightLines(st.lines.slice(0, top + visible), lang) : null;
      for (let i = top; i < Math.min(st.lines.length, top + visible); i++) box.appendChild(this.line(st, i, cursor, isCur && ws.focus === "window", syn?.[i]));
      box.appendChild(h("div", { class: "wbar" }, (buf.path || "[No Name]") + (st.modified ? " [+]" : "")));
      wins.appendChild(box);
    }
    const main = h("div", { class: "ws-main", style: explorer ? "" : "grid-template-columns: 1fr" }, explorer, wins);
    // status + command line
    const cb = currentBuffer(ws);
    const st = cb.state;
    const where = ws.focus === "explorer" ? "EXPLORER" : ws.focus === "picker" ? "PICKER" : ws.focus === "prompt" ? "INPUT" : modeName(st);
    const nerd = settings().nerdIcons;
    const mc = ws.focus === "window" ? modeClass(st) : "";
    const status = h("div", { class: "ws-status" },
      h("span", { class: `ed-mode ${mc}` }, where),
      nerd ? h("span", { class: `sep ${mc}`, "aria-hidden": "true" }, ICONS.sepRight) : null,
      h("span", null, nerd ? ICONS.branch + " main" : "main"),
      h("span", null, cb.path ? icon(fileIcon(cb.path)) : null, cb.path || "[No Name]"),
      h("span", { class: "ed-pending", style: "margin-left:auto" }, ws.pending.map((k) => (k === " " ? "<Space>" : k)).join("") + st.keybuf.join("")),
      nerd ? h("span", { class: "sep loc", "aria-hidden": "true" }, ICONS.sepLeft) : null,
      h("span", { class: nerd ? "loc-sec" : "dim" }, `${st.cursor.line + 1}:${st.cursor.col + 1}`));
    const cmdText = st.commandType ? st.commandType + st.commandLine + "▏" : (this.notice || ws.message || st.message);
    const cmd = h("div", { class: `ws-cmd${(ws.messageIsError || st.messageIsError) && !st.commandType ? " err" : ""}` }, cmdText);
    const children: (HTMLElement | null)[] = [bufline, main, status, cmd];
    // floating picker / prompt
    if (ws.picker) {
      const p = ws.picker;
      const max = 12;
      const start = Math.max(0, Math.min(p.cursor - 5, p.items.length - max));
      children.push(h("div", { class: "ws-float", role: "dialog", "aria-label": p.title },
        h("div", { class: "pk-title" }, `${p.title}  ${p.items.length ? `${p.cursor + 1}/${p.items.length}` : "0"}`),
        h("div", { class: "pk-input" }, "> " + p.query + "▏"),
        ...p.items.slice(start, start + max).map((it, i) => h("div", { class: `pk-item${start + i === p.cursor ? " cur" : ""}` }, icon(fileIcon(it.path)), it.label, it.detail ? h("span", { class: "pk-detail" }, "  " + it.detail) : null)),
        p.items.length ? null : h("div", { class: "pk-item dim" }, p.kind === "grep" && !p.query ? "Type to search in files" : "No results")));
    }
    if (ws.prompt) {
      children.push(h("div", { class: "ws-float", role: "dialog", "aria-label": ws.prompt.label },
        h("div", { class: "pk-title" }, ws.prompt.label),
        ws.prompt.kind === "delete" ? h("div", { class: "pk-input" }, "y = yes, any other key = no") : h("div", { class: "pk-input" }, "> " + ws.prompt.text + "▏")));
    }
    if (this.showWhich && ws.pending.length) {
      const items = whichKey(ws);
      children.push(h("div", { class: "ws-which", "aria-live": "polite" }, ...items.map((it) => h("div", null, h("span", { class: "wk-key" }, it.key), " → ", icon(GROUP_ICONS[it.desc]), it.desc))));
    }
    if (ws.quit) children.push(h("div", { class: "ws-quit" }, h("div", { class: "big" }, "Neovim exited"), h("div", { class: "dim" }, "Reset to start again.")));
    this.el.replaceChildren(...children.filter((c): c is HTMLElement => !!c));
  }

  private line(st: VimState, i: number, cursor: { line: number; col: number }, active: boolean, toks?: Tok[]): HTMLElement {
    const text = st.lines[i]!;
    const el = h("div", { class: "wl" }, h("span", { class: "gut" }, i === cursor.line ? String(i + 1) : String(Math.abs(i - cursor.line))));
    const sel = active ? visualSelection(st) : null;
    const n = Math.max(text.length, i === cursor.line ? cursor.col + 1 : 0, 1);
    // characters with the same classes are merged into one span (or one text node when plain)
    let run = "", runCls = "";
    const flush = () => { if (run) el.appendChild(runCls ? h("span", { class: runCls }, run) : document.createTextNode(run)); run = ""; };
    for (let c = 0; c < n; c++) {
      const ch = c < text.length ? text[c]! : " ";
      let cls: string = toks?.[c] ?? "";
      if (sel) {
        const inSel = sel.type === "line" ? i >= sel.l1 && i <= sel.l2
          : sel.type === "block" ? i >= sel.l1 && i <= sel.l2 && c >= sel.c1 && c <= sel.c2
            : (i > sel.a.line || (i === sel.a.line && c >= sel.a.col)) && (i < sel.b.line || (i === sel.b.line && c < sel.b.col));
        if (inSel && c < text.length) cls += " sel";
      }
      if (i === cursor.line && c === cursor.col) cls += active ? (st.mode === "insert" ? " cur bar" : " cur") : " sel";
      cls = cls.trim();
      if (cls !== runCls) { flush(); runCls = cls; }
      run += ch;
    }
    flush();
    return el;
  }
}

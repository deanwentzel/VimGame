// Editor component: draws a VimState (lines, cursor, selection, search matches, status line,
// command line) and turns key presses into engine keys (spec §6.6).

import type { VimEvent, VimState } from "../types";
import { handleKey, modeLabel, visualSelection } from "./engine";
import { eventToToken, tokenize } from "./keys";
import { isBlockedKey } from "./keycount";
import { buildRegex, matchesInLine } from "./search";
import { h } from "../ui/dom";
import { settings } from "../app";
import { highlightLines, langForFile } from "./highlight";

export interface EditorOpts {
  rows?: number;                 // visible lines (default: fit content, 4..18)
  interactive?: boolean;         // false = display only (demos)
  allowArrows?: boolean;
  relativeNumber?: boolean;
  keyOverlay?: boolean;
  label?: string;
  /** Called with each accepted key. Return false to stop it reaching the engine. */
  beforeKey?: (token: string) => boolean | void;
  onKey?: (token: string, events: VimEvent[]) => void;
  /** Custom key handler (the LazyVim workspace routes keys itself). */
  feed?: (token: string) => VimEvent[];
  showStatus?: boolean;
  /** Extra highlighted cells (games: targets). `cls` is added to the character's class. */
  marks?: () => { line: number; col: number; cls: string }[];
}

const MODE_CLASS: Record<string, string> = {
  normal: "m-normal", insert: "m-insert", visual: "m-visual", "visual-line": "m-visual", "visual-block": "m-visual",
  replace: "m-replace", command: "m-command", "operator-pending": "m-normal",
};

export class Editor {
  readonly el: HTMLElement;
  private body: HTMLElement;
  private status: HTMLElement;
  private cmd: HTMLElement;
  private overlay: HTMLElement;
  private live: HTMLElement;
  private keys: string[] = [];
  private repeatCount = 0;
  private notice = "";
  private noticeTimer = 0;

  constructor(public state: VimState, private opts: EditorOpts = {}) {
    this.body = h("div", { class: "ed-lines" });
    this.status = h("div", { class: "ed-status" });
    this.cmd = h("div", { class: "ed-cmd" });
    this.overlay = h("div", { class: "ed-keys", "aria-hidden": "true" });
    this.live = h("div", { class: "sr-only", "aria-live": "polite" });
    const interactive = opts.interactive !== false;
    this.el = h("div", {
      class: `editor${interactive ? "" : " readonly"}`,
      tabindex: interactive ? 0 : -1,
      role: interactive ? "textbox" : "img",
      "aria-label": opts.label ?? (interactive ? "Vim editor. Press keys to edit." : "Editor demo"),
      "aria-multiline": "true",
    }, this.body, opts.showStatus === false ? null : this.status, opts.showStatus === false ? null : this.cmd, opts.keyOverlay ? this.overlay : null, this.live);
    if (interactive) {
      this.el.addEventListener("keydown", (e) => this.onKeyDown(e));
      this.el.addEventListener("mousedown", (e) => { e.preventDefault(); this.el.focus(); });
    }
    this.render();
  }

  setState(state: VimState): void {
    this.state = state;
    this.keys = [];
    this.render();
  }

  focus(): void { this.el.focus({ preventScroll: true }); }

  flash(text: string): void {
    this.notice = text;
    clearTimeout(this.noticeTimer);
    this.noticeTimer = window.setTimeout(() => { this.notice = ""; this.render(); }, 1800);
    this.render();
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (e.isComposing) return;
    // app hotkeys (Alt+letter) are handled globally
    if (e.altKey && !e.ctrlKey) return;
    const token = eventToToken(e);
    if (!token) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.repeat) {
      if (++this.repeatCount > 4 && this.state.mode !== "insert") { this.flash("Holding a key down doesn't count. Try a count or a bigger motion."); return; }
    } else this.repeatCount = 0;
    if (isBlockedKey(token, !!this.opts.allowArrows)) { this.flash("Try a vim motion instead (h j k l, w, b, …)"); return; }
    this.key(token);
  }

  /** Feed one token as if typed. */
  key(token: string): VimEvent[] {
    if (this.opts.beforeKey && this.opts.beforeKey(token) === false) return [];
    const events = this.opts.feed ? this.opts.feed(token) : handleKey(this.state, token);
    this.keys.push(token);
    if (this.keys.length > 14) this.keys.shift();
    this.render();
    this.opts.onKey?.(token, events);
    return events;
  }

  /** Play a key string with a delay (demos). Returns a cancel function. */
  play(keys: string, ms = 350, onDone?: () => void): () => void {
    const toks = tokenize(keys);
    let i = 0;
    let timer = 0;
    const step = () => {
      if (i >= toks.length) { onDone?.(); return; }
      this.key(toks[i++]!);
      timer = window.setTimeout(step, ms);
    };
    timer = window.setTimeout(step, ms);
    return () => clearTimeout(timer);
  }

  render(): void {
    const st = this.state;
    // Interactive editors get at least 8 rows (empty rows show "~" as in Vim), so the editor is a
    // proper workspace and its height doesn't jump between short and long tasks.
    const minRows = this.opts.interactive === false ? 4 : 8;
    const rows = this.opts.rows ?? Math.max(minRows, Math.min(18, st.lines.length + 1));
    if (st.viewHeight !== rows) st.viewHeight = rows;
    const top = Math.max(0, Math.min(st.topLine, Math.max(0, st.lines.length - 1)));
    const sel = visualSelection(st);
    let searchRe: RegExp | null = null;
    if (st.searchHighlight && st.lastSearch?.pattern) {
      try { searchRe = buildRegex(st, st.lastSearch.pattern).re; } catch { searchRe = null; }
    }
    const curLine = st.cursor.line;
    // syntax colours: worked out from the top of the buffer so block comments carry over
    const lang = settings().syntaxHighlight ? langForFile(st.filename, st.lines) : null;
    const syn = lang ? highlightLines(st.lines.slice(0, top + rows), lang) : null;
    const rel = this.opts.relativeNumber ?? true;
    const frag = document.createDocumentFragment();
    const width = String(st.lines.length).length;
    const mode = st.mode;
    const cursorCls = mode === "insert" || (mode === "command") ? "cur bar" : mode === "replace" ? "cur under" : "cur";
    for (let i = top; i < Math.min(st.lines.length, top + rows); i++) {
      const text = st.lines[i]!;
      const num = i === curLine || !rel ? String(i + 1) : String(Math.abs(i - curLine));
      const lineEl = h("div", { class: `ed-line${i === curLine ? " cl" : ""}` }, h("span", { class: "gut" }, num.padStart(width, " ")));
      const n = Math.max(text.length, i === curLine ? st.cursor.col + 1 : 0, 1);
      const classes: string[] = new Array(n).fill("");
      const toks = syn?.[i];
      if (toks) for (let c = 0; c < text.length; c++) if (toks[c]) classes[c] = toks[c]!;
      if (searchRe) for (const m of matchesInLine(searchRe, text)) for (let c = m.start; c < Math.max(m.end, m.start + 1) && c < n; c++) classes[c] += " hl";
      if (sel) {
        for (let c = 0; c < n; c++) {
          let inSel = false;
          if (sel.type === "line") inSel = i >= sel.l1 && i <= sel.l2;
          else if (sel.type === "block") inSel = i >= sel.l1 && i <= sel.l2 && c >= sel.c1 && (sel.toEol ? c < Math.max(text.length, 1) : c <= sel.c2);
          else {
            const after = i > sel.a.line || (i === sel.a.line && c >= sel.a.col);
            const before = i < sel.b.line || (i === sel.b.line && c < sel.b.col);
            inSel = after && before;
          }
          if (inSel && (c < text.length || (c === 0 && text.length === 0))) classes[c] += " sel";
        }
      }
      if (this.opts.marks) for (const m of this.opts.marks()) if (m.line === i && m.col < n) classes[m.col] += ` ${m.cls}`;
      const showCursor = i === curLine && mode !== "command";
      if (showCursor) classes[st.cursor.col] += ` ${cursorCls}`;
      let run = "", cls = classes[0]!;
      const flush = (c: string) => { if (run) lineEl.appendChild(c.trim() ? h("span", { class: c.trim() }, run) : document.createTextNode(run)); run = ""; };
      for (let c = 0; c < n; c++) {
        const ch = c < text.length ? text[c]! : " ";
        if (classes[c] !== cls) { flush(cls); cls = classes[c]!; }
        run += ch;
      }
      flush(cls);
      frag.appendChild(lineEl);
    }
    for (let i = st.lines.length; i < top + rows; i++) frag.appendChild(h("div", { class: "ed-line tilde" }, h("span", { class: "gut" }, "~")));
    this.body.replaceChildren(frag);
    this.el.dataset["mode"] = mode;
    this.el.style.setProperty("--rows", String(rows));
    if (this.opts.showStatus !== false) {
      const label = modeLabel(st).replace(/^-- | --$/g, "") || "NORMAL";
      const pend = st.keybuf.join("");
      this.status.replaceChildren(
        h("span", { class: `ed-mode ${MODE_CLASS[mode] ?? ""}` }, label === "" ? "NORMAL" : label),
        h("span", { class: "ed-file" }, st.filename + (st.modified ? " [+]" : "")),
        h("span", { class: "ed-pending" }, (st.recording ? `recording @${st.recording.toLowerCase()} ` : "") + pend),
        h("span", { class: "ed-pos" }, `${st.cursor.line + 1}:${st.cursor.col + 1}`),
      );
      if (st.commandType) {
        this.cmd.className = "ed-cmd";
        this.cmd.replaceChildren(h("span", null, st.commandType + st.commandLine), h("span", { class: "cmd-caret" }, " "));
      } else {
        const text = this.notice || st.message;
        this.cmd.className = `ed-cmd${(st.messageIsError && !this.notice) ? " err" : ""}${this.notice ? " notice" : ""}`;
        this.cmd.textContent = text;
      }
    }
    if (this.opts.keyOverlay) this.overlay.replaceChildren(...this.keys.map((k) => h("kbd", null, k === " " ? "␣" : k)));
    this.live.textContent = `${modeLabel(st) || "normal"} line ${curLine + 1}: ${st.lines[curLine] ?? ""}`;
  }
}

export function modeName(st: VimState): string {
  return modeLabel(st).replace(/^-- | --$/g, "") || "NORMAL";
}

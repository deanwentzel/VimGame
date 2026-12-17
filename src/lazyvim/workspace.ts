// Fake LazyVim workspace (spec §9): file system, snacks explorer, buffers, windows, pickers and
// leader mappings around the vim engine. Pure model with no DOM; the UI renders `Workspace`.

import type { FsDir, FsNode, VimEvent, VimOptions, VimState, WsGoal, WsSetup } from "../types";
import { createState, handleKey, bufferText } from "../vim/engine";
import { defaultOptions } from "../vim/profile";
import { tokenize } from "../vim/keys";
import { DEFAULT_MAPPINGS, GROUPS, type WsAction, type WsMapping } from "./keymap";
import { fuzzyFilter } from "./fuzzy";

export interface Buffer { id: number; path: string; state: VimState; lastUsed: number }
export interface Win { id: number; bufId: number; cursor: { line: number; col: number }; topLine: number }
export type Layout = { type: "leaf"; win: number } | { type: "split"; dir: "h" | "v"; children: Layout[] };
// dir "h" = horizontal split (windows stacked top/bottom), "v" = vertical split (side by side)

export interface Prompt {
  kind: "add" | "rename" | "copy" | "move" | "delete";
  label: string;
  text: string;
  target: string;          // path the action applies to (file or dir)
  paths?: string[];        // multi-selection
}

export interface PickerItem { label: string; path: string; line?: number; detail?: string }
export interface Picker { kind: "files" | "grep" | "buffers" | "recent"; title: string; query: string; cursor: number; items: PickerItem[] }

export interface Explorer {
  open: boolean; root: string; cursor: string; expanded: Set<string>; showHidden: boolean; showIgnored: boolean;
  selected: Set<string>; yanked: string[]; filter: string; filtering: boolean;
}

export type Focus = "explorer" | "window" | "picker" | "prompt";

export interface Workspace {
  name: string;
  fs: FsDir;
  buffers: Buffer[];
  current: number;              // current buffer id (of the current window)
  alt: number | null;
  windows: Win[];
  layout: Layout;
  currentWin: number;
  zoomed: boolean;
  focus: Focus;
  explorer: Explorer;
  picker: Picker | null;
  prompt: Prompt | null;
  promptReturn: Focus;
  recent: string[];
  message: string;
  messageIsError: boolean;
  pending: string[];            // mapping prefix being typed (e.g. ["<Space>", "b"])
  explorerPending: string;
  quit: boolean;
  mappings: WsMapping[];
  vimOpts: Partial<VimOptions>;
  clock: number;
  nextId: number;
  ignored: Set<string>;
}

// ───────────────────────── file system helpers ─────────────────────────

export const dirname = (p: string) => (p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : "");
export const basename = (p: string) => p.slice(p.lastIndexOf("/") + 1);
const join = (d: string, n: string) => (d ? `${d}/${n}` : n);

export function getNode(fs: FsDir, path: string): FsNode | null {
  if (!path) return fs;
  let n: FsNode = fs;
  for (const part of path.split("/")) {
    if (n.type !== "dir") return null;
    const c: FsNode | undefined = n.children[part];
    if (!c) return null;
    n = c;
  }
  return n;
}

function setNode(fs: FsDir, path: string, node: FsNode): boolean {
  const parent = getNode(fs, dirname(path));
  if (!parent || parent.type !== "dir") return false;
  parent.children[basename(path)] = node;
  return true;
}

function removeNode(fs: FsDir, path: string): boolean {
  const parent = getNode(fs, dirname(path));
  if (!parent || parent.type !== "dir" || !parent.children[basename(path)]) return false;
  delete parent.children[basename(path)];
  return true;
}

function mkdirp(fs: FsDir, path: string): FsDir | null {
  let d: FsDir = fs;
  if (!path) return d;
  for (const part of path.split("/")) {
    const c = d.children[part];
    if (!c) { const nd: FsDir = { type: "dir", children: {} }; d.children[part] = nd; d = nd; }
    else if (c.type === "dir") d = c;
    else return null;
  }
  return d;
}

export function allFiles(fs: FsDir, prefix = ""): string[] {
  const out: string[] = [];
  for (const name of Object.keys(fs.children).sort()) {
    const n = fs.children[name]!;
    const p = join(prefix, name);
    if (n.type === "dir") out.push(...allFiles(n, p));
    else out.push(p);
  }
  return out;
}

function parseIgnore(fs: FsDir): Set<string> {
  const gi = getNode(fs, ".gitignore");
  const s = new Set<string>();
  if (gi?.type === "file") for (const l of gi.content.split("\n")) if (l.trim() && !l.startsWith("#")) s.add(l.trim().replace(/\/$/, ""));
  return s;
}

const isHidden = (p: string) => p.split("/").some((x) => x.startsWith("."));

export function fileContent(ws: Workspace, path: string): string | null {
  const b = ws.buffers.find((x) => x.path === path);
  if (b) return bufferText(b.state);
  const n = getNode(ws.fs, path);
  return n?.type === "file" ? n.content.replace(/\n$/, "") : null;
}

// ───────────────────────── creation ─────────────────────────

export function createWorkspace(name: string, fs: FsDir, setup: WsSetup = {}, vimOpts: Partial<VimOptions> = {}, mappings: WsMapping[] = DEFAULT_MAPPINGS): Workspace {
  const ws: Workspace = {
    name, fs: structuredClone(fs), buffers: [], current: 0, alt: null, windows: [], layout: { type: "leaf", win: 1 },
    currentWin: 1, zoomed: false, focus: "window",
    explorer: { open: false, root: "", cursor: "", expanded: new Set(), showHidden: false, showIgnored: false, selected: new Set(), yanked: [], filter: "", filtering: false },
    picker: null, prompt: null, promptReturn: "window", recent: [], message: "", messageIsError: false, pending: [], explorerPending: "",
    quit: false, mappings, vimOpts: { ...defaultOptions("lazyvim"), ...vimOpts, profile: "lazyvim" }, clock: 0, nextId: 1, ignored: new Set(),
  };
  ws.ignored = parseIgnore(ws.fs);
  for (const [p, c] of Object.entries(setup.edits ?? {})) setNode(ws.fs, p, { type: "file", content: c });
  const first = setup.open?.length ? setup.open : ["README.md"].filter((p) => getNode(ws.fs, p));
  const buf = first.length ? openBufferRaw(ws, first[0]!) : newEmptyBuffer(ws);
  ws.windows = [{ id: 1, bufId: buf.id, cursor: { line: 0, col: 0 }, topLine: 0 }];
  ws.current = buf.id;
  for (const p of first.slice(1)) switchToPath(ws, p);
  if (setup.current && !setup.layout) switchToPath(ws, setup.current);
  for (const p of setup.modified ?? []) {
    const b = ws.buffers.find((x) => x.path === p);
    if (b) { b.state.savedLines = [...b.state.savedLines, "(old)"]; b.state.modified = true; }
  }
  if (setup.layout) {
    const after = setup.current;
    split(ws, setup.layout === "hsplit" ? "h" : "v");
    if (after) switchToPath(ws, after);
  }
  for (const e of setup.expanded ?? []) ws.explorer.expanded.add(e);
  if (setup.explorer) {
    ws.explorer.open = true;
    revealInExplorer(ws, setup.explorerCursor ?? currentBuffer(ws).path);
    if (setup.explorerCursor) ws.explorer.cursor = setup.explorerCursor;
  }
  ws.focus = setup.focus === "explorer" && ws.explorer.open ? "explorer" : "window";
  ws.message = "";
  return ws;
}

function newEmptyBuffer(ws: Workspace): Buffer {
  const b: Buffer = { id: ws.nextId++, path: "", state: createState("", ws.vimOpts, [0, 0], "[No Name]"), lastUsed: ++ws.clock };
  ws.buffers.push(b);
  return b;
}

function openBufferRaw(ws: Workspace, path: string): Buffer {
  const existing = ws.buffers.find((b) => b.path === path);
  if (existing) return existing;
  const n = getNode(ws.fs, path);
  const text = n?.type === "file" ? n.content.replace(/\n$/, "") : "";
  const b: Buffer = { id: ws.nextId++, path, state: createState(text, ws.vimOpts, [0, 0], path), lastUsed: ++ws.clock };
  ws.buffers.push(b);
  ws.recent = [path, ...ws.recent.filter((x) => x !== path)].slice(0, 30);
  return b;
}

export const currentBuffer = (ws: Workspace): Buffer => ws.buffers.find((b) => b.id === ws.current)!;
export const currentWin = (ws: Workspace): Win => ws.windows.find((w) => w.id === ws.currentWin)!;
export const bufferById = (ws: Workspace, id: number) => ws.buffers.find((b) => b.id === id);

/** Show buffer `id` in the current window. */
function showBuffer(ws: Workspace, id: number): void {
  if (id === ws.current) return;
  const w = currentWin(ws);
  const cur = currentBuffer(ws);
  w.cursor = { ...cur.state.cursor };
  ws.alt = ws.current;
  ws.current = id;
  w.bufId = id;
  const b = currentBuffer(ws);
  b.lastUsed = ++ws.clock;
  if (b.path) ws.recent = [b.path, ...ws.recent.filter((x) => x !== b.path)].slice(0, 30);
  // drop an untouched empty buffer when leaving it (like Neovim's unlisted [No Name])
  if (!cur.path && !cur.state.modified && bufferText(cur.state) === "" && !ws.windows.some((x) => x.bufId === cur.id)) {
    ws.buffers = ws.buffers.filter((x) => x.id !== cur.id);
    if (ws.alt === cur.id) ws.alt = null;
  }
}

export function switchToPath(ws: Workspace, path: string, line?: number): void {
  const n = getNode(ws.fs, path);
  if (!n || n.type !== "file") { msg(ws, `File not found: ${path}`, true); return; }
  const b = openBufferRaw(ws, path);
  showBuffer(ws, b.id);
  if (line !== undefined) {
    const st = b.state;
    st.cursor = { line: Math.min(line, st.lines.length - 1), col: 0 };
  }
}

function msg(ws: Workspace, text: string, error = false): void {
  ws.message = text;
  ws.messageIsError = error;
}

// ───────────────────────── windows ─────────────────────────

function findParent(l: Layout, win: number, parent: Layout | null = null): { parent: Layout | null; node: Layout } | null {
  if (l.type === "leaf") return l.win === win ? { parent, node: l } : null;
  for (const c of l.children) { const r = findParent(c, win, l); if (r) return r; }
  return null;
}

function split(ws: Workspace, dir: "h" | "v"): void {
  const w = currentWin(ws);
  w.cursor = { ...currentBuffer(ws).state.cursor };
  const nw: Win = { id: ws.nextId++, bufId: w.bufId, cursor: { ...w.cursor }, topLine: w.topLine };
  ws.windows.push(nw);
  const f = findParent(ws.layout, w.id)!;
  const leaf: Layout = { type: "leaf", win: nw.id };
  if (f.parent && f.parent.type === "split" && f.parent.dir === dir) {
    const i = f.parent.children.indexOf(f.node);
    f.parent.children.splice(dir === "v" ? i + 1 : i + 1, 0, leaf);
  } else {
    const replacement: Layout = { type: "split", dir, children: [{ type: "leaf", win: w.id }, leaf] };
    if (!f.parent) ws.layout = replacement;
    else if (f.parent.type === "split") f.parent.children[f.parent.children.indexOf(f.node)] = replacement;
  }
  // Neovim: :split/:vsplit put the new window below/right (splitbelow/splitright are set in LazyVim) and focus it
  focusWin(ws, nw.id);
}

function closeWin(ws: Workspace, id: number): boolean {
  if (ws.windows.length <= 1) { msg(ws, "E444: Cannot close last window", true); return false; }
  const f = findParent(ws.layout, id)!;
  const p = f.parent as Extract<Layout, { type: "split" }>;
  p.children.splice(p.children.indexOf(f.node), 1);
  if (p.children.length === 1) {
    const only = p.children[0]!;
    const g = findParentNode(ws.layout, p);
    if (!g) ws.layout = only;
    else if (g.type === "split") g.children[g.children.indexOf(p)] = only;
  }
  ws.windows = ws.windows.filter((w) => w.id !== id);
  if (ws.currentWin === id) focusWin(ws, leaves(ws.layout)[0]!, true);
  return true;
}

function findParentNode(l: Layout, target: Layout): Layout | null {
  if (l.type === "leaf") return null;
  for (const c of l.children) { if (c === target) return l; const r = findParentNode(c, target); if (r) return r; }
  return null;
}

export function leaves(l: Layout): number[] {
  return l.type === "leaf" ? [l.win] : l.children.flatMap(leaves);
}

function focusWin(ws: Workspace, id: number, closing = false): void {
  if (!closing && ws.windows.some((w) => w.id === ws.currentWin)) currentWin(ws).cursor = { ...currentBuffer(ws).state.cursor };
  const w = ws.windows.find((x) => x.id === id)!;
  ws.currentWin = id;
  if (ws.current !== w.bufId) { ws.alt = ws.current; ws.current = w.bufId; }
  const b = currentBuffer(ws);
  b.state.cursor = { line: Math.min(w.cursor.line, b.state.lines.length - 1), col: w.cursor.col };
  b.lastUsed = ++ws.clock;
  ws.focus = "window";
}

export interface Rect { win: number; x: number; y: number; w: number; h: number }

/** Window rectangles in a unit square (used for focus movement and rendering). */
export function windowRects(l: Layout, x = 0, y = 0, w = 1, h = 1): Rect[] {
  if (l.type === "leaf") return [{ win: l.win, x, y, w, h }];
  const n = l.children.length;
  return l.children.flatMap((c, i) => l.dir === "v" ? windowRects(c, x + (w * i) / n, y, w / n, h) : windowRects(c, x, y + (h * i) / n, w, h / n));
}

function moveFocus(ws: Workspace, d: "left" | "right" | "up" | "down"): void {
  if (ws.focus === "explorer") {
    if (d === "right") {
      const rs = windowRects(ws.layout).sort((a, b) => a.x - b.x || a.y - b.y);
      focusWin(ws, rs[0]!.win);
    }
    return;
  }
  const rs = windowRects(ws.layout);
  const me = rs.find((r) => r.win === ws.currentWin)!;
  const cx = me.x + me.w / 2, cy = me.y + me.h / 2;
  const eps = 1e-9;
  const cands = rs.filter((r) => {
    if (r.win === me.win) return false;
    if (d === "left") return r.x + r.w <= me.x + eps && r.y < me.y + me.h && r.y + r.h > me.y;
    if (d === "right") return r.x >= me.x + me.w - eps && r.y < me.y + me.h && r.y + r.h > me.y;
    if (d === "up") return r.y + r.h <= me.y + eps && r.x < me.x + me.w && r.x + r.w > me.x;
    return r.y >= me.y + me.h - eps && r.x < me.x + me.w && r.x + r.w > me.x;
  });
  if (!cands.length) {
    if (d === "left" && ws.explorer.open) { currentWin(ws).cursor = { ...currentBuffer(ws).state.cursor }; ws.focus = "explorer"; }
    return;
  }
  const dist = (r: Rect) => Math.abs(r.x + r.w / 2 - cx) + Math.abs(r.y + r.h / 2 - cy);
  focusWin(ws, cands.sort((a, b) => dist(a) - dist(b))[0]!.win);
}

// ───────────────────────── buffers ─────────────────────────

function cycleBuffer(ws: Workspace, delta: number): void {
  const list = ws.buffers.filter((b) => b.path || b.id === ws.current);
  if (list.length < 2) return;
  const i = list.findIndex((b) => b.id === ws.current);
  showBuffer(ws, list[(i + delta + list.length) % list.length]!.id);
}

function deleteBuffer(ws: Workspace, id: number, force = false): boolean {
  const b = bufferById(ws, id);
  if (!b) return false;
  if (b.state.modified && !force) { msg(ws, `E89: No write since last change for buffer ${b.id} (add ! to override)`, true); return false; }
  // windows showing it switch to the alternate/most recent other buffer (snacks bufdelete keeps the layout)
  const others = ws.buffers.filter((x) => x.id !== id).sort((a, c) => c.lastUsed - a.lastUsed);
  let repl = (ws.alt !== null && ws.alt !== id ? bufferById(ws, ws.alt) : undefined) ?? others[0];
  ws.buffers = ws.buffers.filter((x) => x.id !== id);
  if (!repl) repl = newEmptyBuffer(ws);
  for (const w of ws.windows) if (w.bufId === id) { w.bufId = repl.id; w.cursor = { ...repl.state.cursor }; }
  if (ws.current === id) { ws.current = repl.id; repl.lastUsed = ++ws.clock; }
  if (ws.alt === id || ws.alt === ws.current) {
    const next = ws.buffers.filter((x) => x.id !== ws.current && x.path).sort((a, c) => c.lastUsed - a.lastUsed)[0];
    ws.alt = next?.id ?? null;
  }
  return true;
}

// ───────────────────────── explorer ─────────────────────────

export interface ExplorerRow { path: string; name: string; depth: number; dir: boolean; open: boolean; hidden: boolean; ignored: boolean }

export function explorerRows(ws: Workspace): ExplorerRow[] {
  const e = ws.explorer;
  const rows: ExplorerRow[] = [];
  const root = getNode(ws.fs, e.root);
  if (!root || root.type !== "dir") return rows;
  const f = e.filter.toLowerCase();
  const walk = (d: FsDir, prefix: string, depth: number) => {
    const names = Object.keys(d.children).sort((a, b) => {
      const da = d.children[a]!.type === "dir", db = d.children[b]!.type === "dir";
      return da === db ? a.localeCompare(b) : da ? -1 : 1;
    });
    for (const name of names) {
      const p = join(prefix, name);
      const n = d.children[name]!;
      const hidden = name.startsWith(".");
      const ignored = ws.ignored.has(name) || ws.ignored.has(p);
      if (hidden && !e.showHidden) continue;
      if (ignored && !e.showIgnored) continue;
      const dir = n.type === "dir";
      const open = dir && (e.expanded.has(p) || (!!f && subtreeMatches(n, f)));
      if (!f || name.toLowerCase().includes(f) || (dir && subtreeMatches(n as FsDir, f)))
        rows.push({ path: p, name, depth, dir, open, hidden, ignored });
      if (dir && open) walk(n as FsDir, p, depth + 1);
    }
  };
  walk(root, e.root, 0);
  return rows;
}

function subtreeMatches(d: FsNode, f: string): boolean {
  if (d.type !== "dir") return false;
  return Object.entries(d.children).some(([n, c]) => n.toLowerCase().includes(f) || subtreeMatches(c, f));
}

function revealInExplorer(ws: Workspace, path: string): void {
  if (!path) { const r = explorerRows(ws); ws.explorer.cursor = r[0]?.path ?? ""; return; }
  let d = dirname(path);
  while (d && d !== ws.explorer.root) { ws.explorer.expanded.add(d); d = dirname(d); }
  if (isHidden(path)) ws.explorer.showHidden = ws.explorer.showHidden || false;
  ws.explorer.cursor = explorerRows(ws).some((r) => r.path === path) ? path : explorerRows(ws)[0]?.path ?? "";
}

function toggleExplorer(ws: Workspace): void {
  const e = ws.explorer;
  if (e.open && ws.focus === "explorer") { e.open = false; ws.focus = "window"; return; }
  if (e.open) { currentWin(ws).cursor = { ...currentBuffer(ws).state.cursor }; ws.focus = "explorer"; return; }
  e.open = true;
  revealInExplorer(ws, currentBuffer(ws).path);
  currentWin(ws).cursor = { ...currentBuffer(ws).state.cursor };
  ws.focus = "explorer";
}

function explorerTargetDir(ws: Workspace): string {
  const n = getNode(ws.fs, ws.explorer.cursor);
  if (!ws.explorer.cursor) return ws.explorer.root;
  return n?.type === "dir" ? ws.explorer.cursor : dirname(ws.explorer.cursor);
}

function uniqueCopyName(ws: Workspace, dir: string, name: string): string {
  if (!getNode(ws.fs, join(dir, name))) return name;
  const dot = name.lastIndexOf(".");
  const stem = dot > 0 ? name.slice(0, dot) : name, ext = dot > 0 ? name.slice(dot) : "";
  for (let i = 1; ; i++) { const n = `${stem}_${i}${ext}`; if (!getNode(ws.fs, join(dir, n))) return n; }
}

function renamePath(ws: Workspace, from: string, to: string): boolean {
  if (from === to) return true;
  const n = getNode(ws.fs, from);
  if (!n) return false;
  if (getNode(ws.fs, to)) { msg(ws, `${to} already exists`, true); return false; }
  if (!mkdirp(ws.fs, dirname(to))) return false;
  removeNode(ws.fs, from);
  setNode(ws.fs, to, n);
  for (const b of ws.buffers) {
    if (b.path === from || b.path.startsWith(from + "/")) {
      b.path = to + b.path.slice(from.length);
      b.state.filename = b.path;
    }
  }
  ws.recent = ws.recent.map((p) => (p === from || p.startsWith(from + "/") ? to + p.slice(from.length) : p));
  ws.explorer.expanded = new Set([...ws.explorer.expanded].map((p) => (p === from || p.startsWith(from + "/") ? to + p.slice(from.length) : p)));
  return true;
}

function deletePath(ws: Workspace, path: string): void {
  removeNode(ws.fs, path);
  for (const b of [...ws.buffers]) if (b.path === path || b.path.startsWith(path + "/")) deleteBuffer(ws, b.id, true);
  ws.recent = ws.recent.filter((p) => p !== path && !p.startsWith(path + "/"));
}

function copyPath(ws: Workspace, from: string, to: string): boolean {
  const n = getNode(ws.fs, from);
  if (!n || getNode(ws.fs, to)) return false;
  if (!mkdirp(ws.fs, dirname(to))) return false;
  return setNode(ws.fs, to, structuredClone(n));
}

function openPrompt(ws: Workspace, p: Prompt): void {
  ws.prompt = p;
  ws.promptReturn = ws.focus;
  ws.focus = "prompt";
}

function explorerKey(ws: Workspace, key: string): void {
  const e = ws.explorer;
  const rows = explorerRows(ws);
  let i = rows.findIndex((r) => r.path === e.cursor);
  if (i < 0) i = 0;
  const row = rows[i];
  if (e.filtering) {
    if (key === "<Esc>") { e.filtering = false; e.filter = ""; }
    else if (key === "<CR>") e.filtering = false;
    else if (key === "<BS>") e.filter = e.filter.slice(0, -1);
    else if (key === "<C-u>") e.filter = "";
    else if ([...key].length === 1) e.filter += key;
    const r = explorerRows(ws);
    if (!r.some((x) => x.path === e.cursor)) e.cursor = r.find((x) => !x.dir)?.path ?? r[0]?.path ?? "";
    return;
  }
  if (ws.explorerPending === "g") {
    ws.explorerPending = "";
    if (key === "g") { e.cursor = rows[0]?.path ?? ""; return; }
  }
  if (/^[1-9]$/.test(key) || (/^[0-9]$/.test(key) && /^\d+$/.test(ws.explorerPending))) { ws.explorerPending += key; return; }
  const count = /^\d+$/.test(ws.explorerPending) ? Math.min(999, parseInt(ws.explorerPending, 10)) : 1;
  if (/^\d+$/.test(ws.explorerPending)) ws.explorerPending = "";
  switch (key) {
    case "j": case "<Down>": e.cursor = rows[Math.min(rows.length - 1, i + count)]?.path ?? e.cursor; return;
    case "k": case "<Up>": e.cursor = rows[Math.max(0, i - count)]?.path ?? e.cursor; return;
    case "g": ws.explorerPending = "g"; return;
    case "G": e.cursor = rows[rows.length - 1]?.path ?? ""; return;
    case "<CR>": case "l": {
      if (!row) return;
      if (row.dir) { if (e.expanded.has(row.path)) { if (key === "<CR>") e.expanded.delete(row.path); } else e.expanded.add(row.path); return; }
      focusWin(ws, ws.currentWin);
      switchToPath(ws, row.path);
      ws.focus = "window";
      return;
    }
    case "h": {
      if (!row) return;
      if (row.dir && e.expanded.has(row.path)) { e.expanded.delete(row.path); return; }
      const parent = dirname(row.path);
      if (parent !== e.root && parent) { e.expanded.delete(parent); e.cursor = parent; }
      return;
    }
    case "<BS>": {
      if (!e.root) { msg(ws, "Already at the project root"); return; }
      const old = e.root;
      e.root = dirname(e.root);
      e.expanded.add(old);
      e.cursor = old;
      return;
    }
    case ".": if (row?.dir) { e.root = row.path; e.expanded.add(row.path); e.cursor = explorerRows(ws)[0]?.path ?? ""; } return;
    case "Z": e.expanded.clear(); if (row && dirname(row.path) !== e.root) e.cursor = row.path.split("/").slice(0, e.root ? e.root.split("/").length + 1 : 1).join("/"); return;
    case "<Tab>": if (row) { if (e.selected.has(row.path)) e.selected.delete(row.path); else e.selected.add(row.path); if (rows[i + 1]) e.cursor = rows[i + 1]!.path; } return;
    case "H": e.showHidden = !e.showHidden; return;
    case "I": e.showIgnored = !e.showIgnored; return;
    case "u": msg(ws, "Explorer refreshed"); return;
    case "P": msg(ws, "Preview is not simulated"); return;
    case "q": case "<Esc>": if (key === "<Esc>" && e.selected.size) { e.selected.clear(); return; } e.open = false; focusWin(ws, ws.currentWin); return;
    case "/": case "i": e.filtering = true; e.filter = ""; return;
    case "<C-l>": moveFocus(ws, "right"); return;
    case "<C-h>": case "<C-j>": case "<C-k>": return;
    case "a": openPrompt(ws, { kind: "add", label: "Add a new file or directory (directories end with a \"/\")", text: "", target: explorerTargetDir(ws) }); return;
    case "d": {
      const paths = e.selected.size ? [...e.selected] : row ? [row.path] : [];
      if (!paths.length) return;
      openPrompt(ws, { kind: "delete", label: paths.length === 1 ? `Delete ${paths[0]}? (y/n)` : `Delete ${paths.length} files? (y/n)`, text: "", target: paths[0]!, paths });
      return;
    }
    case "r": if (row) openPrompt(ws, { kind: "rename", label: "New name", text: row.name, target: row.path }); return;
    case "c": {
      if (e.selected.size) { const dir = explorerTargetDir(ws); for (const p of e.selected) copyPath(ws, p, join(dir, uniqueCopyName(ws, dir, basename(p)))); msg(ws, `Copied ${e.selected.size} file(s)`); e.selected.clear(); return; }
      if (row) openPrompt(ws, { kind: "copy", label: "Copy to", text: row.name, target: row.path });
      return;
    }
    case "m": {
      if (e.selected.size) { const dir = explorerTargetDir(ws); const n = e.selected.size; for (const p of e.selected) renamePath(ws, p, join(dir, basename(p))); msg(ws, `Moved ${n} file(s)`); e.selected.clear(); return; }
      if (row) openPrompt(ws, { kind: "move", label: "Move to", text: row.path, target: row.path });
      return;
    }
    case "y": {
      e.yanked = e.selected.size ? [...e.selected] : row ? [row.path] : [];
      e.selected.clear();
      msg(ws, `Yanked ${e.yanked.length} file(s)`);
      return;
    }
    case "p": {
      if (!e.yanked.length) { msg(ws, "Nothing to paste", true); return; }
      const dir = explorerTargetDir(ws);
      for (const p of e.yanked) if (getNode(ws.fs, p)) copyPath(ws, p, join(dir, uniqueCopyName(ws, dir, basename(p))));
      if (dir) e.expanded.add(dir);
      msg(ws, `Pasted ${e.yanked.length} file(s)`);
      return;
    }
  }
}

function promptKey(ws: Workspace, key: string): void {
  const p = ws.prompt!;
  const done = () => { ws.prompt = null; ws.focus = ws.promptReturn === "prompt" ? "explorer" : ws.promptReturn; };
  if (p.kind === "delete") {
    if (key === "y" || key === "Y") {
      for (const path of p.paths ?? [p.target]) deletePath(ws, path);
      ws.explorer.selected.clear();
      msg(ws, `Deleted ${(p.paths ?? [p.target]).length} file(s)`);
      const rows = explorerRows(ws);
      if (!rows.some((r) => r.path === ws.explorer.cursor)) ws.explorer.cursor = rows.find((r) => r.path > p.target)?.path ?? rows[rows.length - 1]?.path ?? "";
    }
    done();
    return;
  }
  switch (key) {
    case "<Esc>": case "<C-c>": done(); return;
    case "<BS>": p.text = p.text.slice(0, -1); return;
    case "<C-u>": p.text = ""; return;
    case "<C-w>": p.text = p.text.replace(/([^/\s._-]+|[/\s._-]+)$/, ""); return;
    case "<CR>": {
      const text = p.text.trim();
      done();
      if (!text) return;
      if (p.kind === "add") {
        const full = join(p.target, text);
        if (getNode(ws.fs, full.replace(/\/$/, ""))) { msg(ws, `${full} already exists`, true); return; }
        if (text.endsWith("/")) mkdirp(ws.fs, full.replace(/\/$/, ""));
        else { mkdirp(ws.fs, dirname(full)); setNode(ws.fs, full, { type: "file", content: "" }); }
        let d = dirname(full.replace(/\/$/, ""));
        while (d && d !== ws.explorer.root) { ws.explorer.expanded.add(d); d = dirname(d); }
        ws.explorer.cursor = full.replace(/\/$/, "");
        msg(ws, `Created ${full}`);
      } else if (p.kind === "rename") {
        const to = join(dirname(p.target), text);
        if (renamePath(ws, p.target, to)) { ws.explorer.cursor = to; msg(ws, `Renamed to ${to}`); }
      } else if (p.kind === "copy") {
        const to = text.includes("/") ? text : join(dirname(p.target), text);
        if (copyPath(ws, p.target, to)) { revealInExplorer(ws, to); msg(ws, `Copied to ${to}`); }
        else msg(ws, `Could not copy to ${to}`, true);
      } else if (p.kind === "move") {
        if (renamePath(ws, p.target, text)) { revealInExplorer(ws, text); msg(ws, `Moved to ${text}`); }
      }
      return;
    }
  }
  if ([...key].length === 1) p.text += key;
}

// ───────────────────────── pickers ─────────────────────────

function openPicker(ws: Workspace, kind: Picker["kind"]): void {
  currentWin(ws).cursor = { ...currentBuffer(ws).state.cursor };
  const titles = { files: "Files", grep: "Grep", buffers: "Buffers", recent: "Recent" };
  ws.picker = { kind, title: titles[kind], query: "", cursor: 0, items: [] };
  ws.focus = "picker";
  refreshPicker(ws);
}

function refreshPicker(ws: Workspace): void {
  const p = ws.picker!;
  let items: PickerItem[] = [];
  if (p.kind === "files") {
    const files = allFiles(ws.fs).filter((f) => !isHidden(f) && !f.split("/").some((x) => ws.ignored.has(x)));
    items = fuzzyFilter(p.query, files, (x) => x).map((f) => ({ label: f, path: f }));
  } else if (p.kind === "recent") {
    const files = ws.recent.filter((f) => getNode(ws.fs, f) && f !== currentBuffer(ws).path);
    items = fuzzyFilter(p.query, files, (x) => x).map((f) => ({ label: f, path: f }));
  } else if (p.kind === "buffers") {
    const bufs = ws.buffers.filter((b) => b.path).sort((a, b) => b.lastUsed - a.lastUsed);
    items = fuzzyFilter(p.query, bufs, (b) => b.path).map((b) => ({ label: b.path, path: b.path, detail: b.state.modified ? "[+]" : "" }));
  } else if (p.query) {
    const cs = /[A-Z]/.test(p.query);
    const q = cs ? p.query : p.query.toLowerCase();
    for (const f of allFiles(ws.fs).filter((x) => !isHidden(x))) {
      const text = fileContent(ws, f) ?? "";
      text.split("\n").forEach((line, i) => {
        if ((cs ? line : line.toLowerCase()).includes(q)) items.push({ label: `${f}:${i + 1}`, path: f, line: i, detail: line.trim() });
      });
    }
  }
  p.items = items;
  p.cursor = Math.min(p.cursor, Math.max(0, items.length - 1));
}

function pickerKey(ws: Workspace, key: string): void {
  const p = ws.picker!;
  const close = () => { ws.picker = null; focusWin(ws, ws.currentWin); };
  switch (key) {
    case "<Esc>": case "<C-c>": close(); return;
    case "<C-j>": case "<Down>": case "<C-n>": if (p.cursor < p.items.length - 1) p.cursor++; return;
    case "<C-k>": case "<Up>": case "<C-p>": if (p.cursor > 0) p.cursor--; return;
    case "<BS>": p.query = p.query.slice(0, -1); p.cursor = 0; refreshPicker(ws); return;
    case "<C-u>": p.query = ""; p.cursor = 0; refreshPicker(ws); return;
    case "<C-x>":
      if (p.kind === "buffers" && p.items[p.cursor]) {
        const b = ws.buffers.find((x) => x.path === p.items[p.cursor]!.path);
        if (b) deleteBuffer(ws, b.id);
        refreshPicker(ws);
      }
      return;
    case "<CR>": case "<C-s>": case "<C-v>": {
      const it = p.items[p.cursor];
      close();
      if (!it) return;
      if (key === "<C-s>") split(ws, "h");
      if (key === "<C-v>") split(ws, "v");
      switchToPath(ws, it.path, it.line);
      return;
    }
  }
  if ([...key].length === 1) { p.query += key; p.cursor = 0; refreshPicker(ws); }
}

// ───────────────────────── actions and key routing ─────────────────────────

function runAction(ws: Workspace, a: WsAction): void {
  switch (a) {
    case "explorer.toggle": case "explorer.toggleCwd": toggleExplorer(ws); return;
    case "win.left": moveFocus(ws, "left"); return;
    case "win.right": moveFocus(ws, "right"); return;
    case "win.up": moveFocus(ws, "up"); return;
    case "win.down": moveFocus(ws, "down"); return;
    case "buf.prev": cycleBuffer(ws, -1); return;
    case "buf.next": cycleBuffer(ws, 1); return;
    case "buf.alt":
      if (ws.alt !== null && bufferById(ws, ws.alt)) showBuffer(ws, ws.alt);
      else msg(ws, "E23: No alternate file", true);
      return;
    case "buf.picker": openPicker(ws, "buffers"); return;
    case "buf.delete": deleteBuffer(ws, ws.current); return;
    case "buf.deleteOthers": for (const b of [...ws.buffers]) if (b.id !== ws.current && !ws.windows.some((w) => w.bufId === b.id)) deleteBuffer(ws, b.id); ws.alt = null; return;
    case "find.files": case "find.filesCwd": openPicker(ws, "files"); return;
    case "find.grep": openPicker(ws, "grep"); return;
    case "find.recent": openPicker(ws, "recent"); return;
    case "file.new": { const b = newEmptyBuffer(ws); showBuffer(ws, b.id); return; }
    case "quit.all":
      if (ws.buffers.some((b) => b.state.modified)) { msg(ws, "E37: No write since last change", true); return; }
      ws.quit = true;
      return;
    case "win.splitBelow": split(ws, "h"); return;
    case "win.splitRight": split(ws, "v"); return;
    case "win.close": closeWin(ws, ws.currentWin); return;
    case "win.only": for (const w of [...ws.windows]) if (w.id !== ws.currentWin) closeWin(ws, w.id); return;
    case "win.next": { const l = leaves(ws.layout); focusWin(ws, l[(l.indexOf(ws.currentWin) + 1) % l.length]!); return; }
    case "win.maximize": ws.zoomed = !ws.zoomed; return;
    case "flash": msg(ws, "Flash jump (s) is not simulated. Use f, /, or a count with j/k."); return;
    case "noop.lsp": msg(ws, "LSP features are not simulated"); return;
  }
}

function normalizeMapKey(k: string): string[] {
  return tokenize(k.replace(/<S-h>/g, "H").replace(/<S-l>/g, "L"));
}

/** Next keys available after a prefix (for the which-key popup). */
export function whichKey(ws: Workspace, prefix: string[] = ws.pending): { key: string; desc: string }[] {
  const out = new Map<string, string>();
  const pre = prefix.join("\u0000");
  for (const m of ws.mappings) for (const k of m.keys) {
    const toks = normalizeMapKey(k);
    if (toks.length <= prefix.length || toks.slice(0, prefix.length).join("\u0000") !== pre) continue;
    const next = toks[prefix.length]!;
    if (toks.length === prefix.length + 1) out.set(next, m.desc);
    else if (!out.has(next)) out.set(next, (toks[0] === " " && GROUPS[`<Space>${toks.slice(1, prefix.length + 1).join("")}`]) || "+more");
  }
  return [...out].map(([key, desc]) => ({ key: key === " " ? "<Space>" : key, desc })).sort((a, b) => a.key.localeCompare(b.key));
}

const WS_EX = /^\s*(e|edit|bd|bdelete|bn|bnext|bp|bprevious|sp|split|vs|vsplit|new|vnew|on|only|q|quit|qa|qall|clo|close|ls|buffers)(!?)\s*(.*)$/;

/** Feed one key token to the workspace. Returns engine events from the current buffer. */
export function wsKey(ws: Workspace, key: string): VimEvent[] {
  if (ws.quit) return [];
  ws.message = "";
  if (ws.focus === "prompt") { promptKey(ws, key); return []; }
  if (ws.focus === "picker") { pickerKey(ws, key); return []; }
  if (ws.focus === "explorer") {
    if ((key === " " && !ws.explorer.filtering) || ws.pending.length) { matchMapping(ws, key, true); return []; }
    explorerKey(ws, key);
    return [];
  }
  const b = currentBuffer(ws);
  const st = b.state;
  // workspace ex commands
  if (key === "<CR>" && st.mode === "command" && st.commandType === ":") {
    const m = WS_EX.exec(st.commandLine);
    if (m) {
      handleKey(st, "<Esc>");
      exCommand(ws, m[1]!, m[2] === "!", m[3]!.trim());
      return [];
    }
  }
  const idle = st.mode === "normal" && st.keybuf.length === 0 && !st.insertOneShot;
  if ((idle || ws.pending.length) && st.mode === "normal") {
    const r = matchMapping(ws, key, false);
    if (r !== null) return r;
  }
  return engineKey(ws, key);
}

/** Try the key against the mappings. Returns events if consumed, null if the key should go on. */
function matchMapping(ws: Workspace, key: string, leaderOnly: boolean): VimEvent[] | null {
  const cand = [...ws.pending, key];
  const candS = cand.join("\u0000");
  let exact: WsMapping | null = null, prefix = false;
  for (const m of ws.mappings) for (const k of m.keys) {
    const toksA = normalizeMapKey(k);
    if (leaderOnly && toksA[0] !== " ") continue;
    const toks = toksA.join("\u0000");
    if (toks === candS) exact = m;
    else if (toks.startsWith(candS + "\u0000")) prefix = true;
  }
  if (prefix) { ws.pending = cand; return []; }
  if (exact) { ws.pending = []; runAction(ws, exact.action); return []; }
  if (ws.pending.length) {
    const was = ws.pending;
    ws.pending = [];
    if (was[0] === " " || leaderOnly) { msg(ws, `No mapping for ${["<Space>", ...was.slice(1), key].join("")}`); return []; }
    const ev: VimEvent[] = [];
    for (const k of [...was, key]) ev.push(...engineKey(ws, k));
    return ev;
  }
  return null;
}

function engineKey(ws: Workspace, key: string): VimEvent[] {
  const b = currentBuffer(ws);
  const events = handleKey(b.state, key);
  for (const e of events) {
    if (e.type === "write") {
      if (!b.path) { msg(ws, "E32: No file name", true); continue; }
      setNode(ws.fs, b.path, { type: "file", content: bufferText(b.state) + "\n" });
      if (e.all) for (const o of ws.buffers) if (o.path && o.state.modified) { setNode(ws.fs, o.path, { type: "file", content: bufferText(o.state) + "\n" }); o.state.savedLines = [...o.state.lines]; o.state.modified = false; }
    } else if (e.type === "quit") {
      if (e.all) { if (e.force || !ws.buffers.some((x) => x.state.modified)) ws.quit = true; }
      else if (ws.windows.length > 1) closeWin(ws, ws.currentWin);
      else if (e.force || !ws.buffers.some((x) => x.state.modified)) ws.quit = true;
      else msg(ws, "E37: No write since last change", true);
    } else if (e.type === "profile-key") {
      if (e.key === "H") cycleBuffer(ws, -1);
      else if (e.key === "L") cycleBuffer(ws, 1);
      else runAction(ws, "flash");
    } else if (e.type === "message") msg(ws, e.text, e.error);
  }
  return events;
}

function exCommand(ws: Workspace, cmd: string, bang: boolean, arg: string): void {
  switch (cmd) {
    case "e": case "edit":
      if (!arg) { msg(ws, "E32: No file name", true); return; }
      if (!getNode(ws.fs, arg)) { mkdirp(ws.fs, dirname(arg)); setNode(ws.fs, arg, { type: "file", content: "" }); }
      switchToPath(ws, arg);
      return;
    case "bd": case "bdelete": deleteBuffer(ws, ws.current, bang); return;
    case "bn": case "bnext": cycleBuffer(ws, 1); return;
    case "bp": case "bprevious": cycleBuffer(ws, -1); return;
    case "sp": case "split": case "new": split(ws, "h"); if (arg) switchToPath(ws, arg); return;
    case "vs": case "vsplit": case "vnew": split(ws, "v"); if (arg) switchToPath(ws, arg); return;
    case "on": case "only": runAction(ws, "win.only"); return;
    case "clo": case "close": closeWin(ws, ws.currentWin); return;
    case "ls": case "buffers": msg(ws, ws.buffers.map((b) => `${b.id}${b.id === ws.current ? " %a" : b.id === ws.alt ? " #" : "  "} "${b.path || "[No Name]"}"`).join("  ")); return;
    case "q": case "quit":
      if (ws.windows.length > 1) { closeWin(ws, ws.currentWin); return; }
      if (!bang && ws.buffers.some((b) => b.state.modified)) { msg(ws, "E37: No write since last change (add ! to override)", true); return; }
      ws.quit = true;
      return;
    case "qa": case "qall":
      if (!bang && ws.buffers.some((b) => b.state.modified)) { msg(ws, "E37: No write since last change (add ! to override)", true); return; }
      ws.quit = true;
      return;
  }
}

export function feedWs(ws: Workspace, keys: string): void {
  for (const k of tokenize(keys)) wsKey(ws, k);
}

// ───────────────────────── goals ─────────────────────────

export function layoutKind(ws: Workspace): "single" | "hsplit" | "vsplit" {
  return ws.layout.type === "leaf" ? "single" : ws.layout.dir === "h" ? "hsplit" : "vsplit";
}

export function checkWsGoal(ws: Workspace, g: WsGoal): boolean {
  const cur = currentBuffer(ws);
  const paths = ws.buffers.filter((b) => b.path).map((b) => b.path);
  if (ws.focus === "prompt" || cur.state.mode !== "normal" || ws.pending.length) return false;
  if (ws.focus === "picker" && g.focus !== "picker") return false;
  if (g.current !== undefined && cur.path !== g.current) return false;
  if (g.buffers && (g.buffers.length !== paths.length || !g.buffers.every((p) => paths.includes(p)))) return false;
  if (g.buffersInclude && !g.buffersInclude.every((p) => paths.includes(p))) return false;
  if (g.buffersExclude && g.buffersExclude.some((p) => paths.includes(p))) return false;
  if (g.exists && !g.exists.every((p) => getNode(ws.fs, p.replace(/\/$/, "")))) return false;
  if (g.missing && g.missing.some((p) => getNode(ws.fs, p.replace(/\/$/, "")))) return false;
  if (g.explorerOpen !== undefined && ws.explorer.open !== g.explorerOpen) return false;
  if (g.focus !== undefined && ws.focus !== g.focus) return false;
  if (g.layout !== undefined && layoutKind(ws) !== g.layout) return false;
  if (g.windowsShow) {
    const shown = ws.windows.map((w) => bufferById(ws, w.bufId)?.path ?? "");
    if (shown.length !== g.windowsShow.length || !g.windowsShow.every((p) => shown.includes(p))) return false;
  }
  if (g.content) for (const [p, c] of Object.entries(g.content)) if (fileContent(ws, p) !== c) return false;
  if (g.saved) for (const p of g.saved) {
    const b = ws.buffers.find((x) => x.path === p);
    if (b && b.state.modified) return false;
    const n = getNode(ws.fs, p);
    if (!n || n.type !== "file") return false;
    if (b && n.content.replace(/\n$/, "") !== bufferText(b.state)) return false;
  }
  if (g.explorerCursor !== undefined && (ws.focus !== "explorer" || ws.explorer.cursor !== g.explorerCursor)) return false;
  return true;
}

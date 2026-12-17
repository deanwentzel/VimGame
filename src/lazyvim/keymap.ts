// LazyVim workspace key mappings as data (spec §9.3). Checked against lazyvim.org/keymaps and the
// snacks.nvim explorer/picker docs (default install, no extras). Users can override `keys` in
// Settings; overrides are stored as { action: keys }.

export type WsAction =
  | "explorer.toggle" | "explorer.toggleCwd" | "win.left" | "win.down" | "win.up" | "win.right"
  | "buf.prev" | "buf.next" | "buf.alt" | "buf.picker" | "buf.delete" | "buf.deleteOthers"
  | "find.files" | "find.filesCwd" | "find.grep" | "find.recent" | "file.new" | "quit.all"
  | "win.splitBelow" | "win.splitRight" | "win.close" | "win.only" | "win.next" | "win.maximize"
  | "flash" | "noop.lsp";

export interface WsMapping { action: WsAction; keys: string[]; desc: string; group?: string }

/** Normal-mode mappings in editor windows. The first key string is the one taught in lessons. */
export const DEFAULT_MAPPINGS: WsMapping[] = [
  { action: "explorer.toggle", keys: ["<Space>e", "<Space>fe"], desc: "Explorer (root dir)" },
  { action: "explorer.toggleCwd", keys: ["<Space>E", "<Space>fE"], desc: "Explorer (cwd)" },
  { action: "win.left", keys: ["<C-h>", "<Space>wh"], desc: "Go to left window" },
  { action: "win.down", keys: ["<C-j>", "<Space>wj"], desc: "Go to lower window" },
  { action: "win.up", keys: ["<C-k>", "<Space>wk"], desc: "Go to upper window" },
  { action: "win.right", keys: ["<C-l>", "<Space>wl"], desc: "Go to right window" },
  { action: "buf.prev", keys: ["H", "[b"], desc: "Prev buffer" },
  { action: "buf.next", keys: ["L", "]b"], desc: "Next buffer" },
  { action: "buf.alt", keys: ["<Space>bb", "<Space>`"], desc: "Switch to other buffer" },
  { action: "buf.picker", keys: ["<Space>,", "<Space>fb"], desc: "Buffers" },
  { action: "buf.delete", keys: ["<Space>bd"], desc: "Delete buffer" },
  { action: "buf.deleteOthers", keys: ["<Space>bo"], desc: "Delete other buffers" },
  { action: "find.files", keys: ["<Space><Space>", "<Space>ff"], desc: "Find files (root dir)" },
  { action: "find.filesCwd", keys: ["<Space>fF"], desc: "Find files (cwd)" },
  { action: "find.grep", keys: ["<Space>/", "<Space>sg"], desc: "Grep (root dir)" },
  { action: "find.recent", keys: ["<Space>fr"], desc: "Recent" },
  { action: "file.new", keys: ["<Space>fn"], desc: "New file" },
  { action: "quit.all", keys: ["<Space>qq"], desc: "Quit all" },
  { action: "win.splitBelow", keys: ["<Space>-", "<Space>ws", "<Space>w-"], desc: "Split window below" },
  { action: "win.splitRight", keys: ["<Space>|", "<Space>wv", "<Space>w|"], desc: "Split window right" },
  { action: "win.close", keys: ["<Space>wd", "<Space>wq", "<Space>wc"], desc: "Delete window" },
  { action: "win.only", keys: ["<Space>wo"], desc: "Close other windows" },
  { action: "win.next", keys: ["<Space>ww"], desc: "Other window" },
  { action: "win.maximize", keys: ["<Space>wm"], desc: "Toggle zoom" },
  { action: "flash", keys: ["s", "S"], desc: "Flash (not simulated)" },
];

/** which-key group labels for prefixes. */
export const GROUPS: Record<string, string> = {
  "<Space>b": "+buffer", "<Space>f": "+file/find", "<Space>s": "+search", "<Space>w": "+windows",
  "<Space>q": "+quit/session", "<Space>c": "+code", "<Space>g": "+git", "<Space>u": "+ui", "<Space>x": "+diagnostics",
};

/** Explorer keys (snacks.nvim explorer), used for display and the key help. */
export const EXPLORER_KEYS: [string, string][] = [
  ["j / k", "move"], ["<CR> / l", "open file / toggle dir"], ["h", "close dir"], ["<BS>", "up one dir"],
  [".", "focus dir as root"], ["Z", "close all dirs"], ["<Tab>", "select"], ["a", "add (end with / for dir)"],
  ["d", "delete"], ["r", "rename"], ["c", "copy"], ["m", "move"], ["y", "yank"], ["p", "paste"],
  ["H", "toggle hidden"], ["I", "toggle ignored"], ["u", "refresh"], ["P", "preview"], ["/", "filter"],
  ["q / <Esc>", "close"], ["<C-l>", "go to the window on the right"],
];

/** Overrides map an action to its keys, separated by spaces (e.g. "<Space>e <Space>fe"). */
export function applyOverrides(base: WsMapping[], overrides: Record<string, string> | undefined): WsMapping[] {
  if (!overrides) return base;
  return base.map((m) => {
    const keys = (overrides[m.action] ?? "").split(/\s+/).filter(Boolean);
    return keys.length ? { ...m, keys } : m;
  });
}

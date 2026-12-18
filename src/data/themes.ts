// Themes (spec §17). Adding a theme = adding one object here. Every colour in the UI comes from
// these variables. Palettes follow the public colour values of each scheme.

import type { Theme } from "../types";

function t(id: string, name: string, dark: boolean, c: {
  bg: string; bgAlt: string; surface: string; text: string; dim: string; accent: string; accentText: string;
  ok: string; err: string; warn: string; cursor: string; sel: string; search: string; border: string;
  key: string; keyText: string; kw: string; str: string; com: string; num: string;
}, syn: {
  /** functions, types, operators, brackets, properties, HTML tags, attributes, variables, constants */
  fn: string; type: string; op: string; punc: string; prop: string; tag: string; attr: string; vari: string; cnst: string;
}): Theme {
  return {
    id, name, dark,
    vars: {
      "--bg": c.bg, "--bg-alt": c.bgAlt, "--surface": c.surface, "--text": c.text, "--text-dim": c.dim,
      "--accent": c.accent, "--accent-contrast": c.accentText, "--correct": c.ok, "--error": c.err, "--warning": c.warn,
      "--cursor": c.cursor, "--selection": c.sel, "--search-hl": c.search, "--border": c.border,
      "--keycap-bg": c.key, "--keycap-text": c.keyText,
      "--syn-keyword": c.kw, "--syn-string": c.str, "--syn-comment": c.com, "--syn-number": c.num,
      "--syn-function": syn.fn, "--syn-type": syn.type, "--syn-operator": syn.op, "--syn-punct": syn.punc,
      "--syn-property": syn.prop, "--syn-tag": syn.tag, "--syn-attr": syn.attr, "--syn-variable": syn.vari, "--syn-constant": syn.cnst,
    },
  };
}

export const THEMES: Theme[] = [
  t("dark", "Dark", true, { bg: "#16181d", bgAlt: "#1c1f26", surface: "#232731", text: "#d7dae0", dim: "#7d8590", accent: "#e2b714", accentText: "#16181d", ok: "#98c379", err: "#ef5f6b", warn: "#e5a33c", cursor: "#e2b714", sel: "#3a4252", search: "#6b5a14", border: "#323844", key: "#2b303b", keyText: "#d7dae0", kw: "#c678dd", str: "#98c379", com: "#6b7280", num: "#d19a66" }, { fn: "#61afef", type: "#e5c07b", op: "#56b6c2", punc: "#9da5b4", prop: "#e06c75", tag: "#e06c75", attr: "#d19a66", vari: "#e06c75", cnst: "#d19a66" }),
  t("light", "Light", false, { bg: "#f7f7f5", bgAlt: "#eeeeea", surface: "#ffffff", text: "#24292f", dim: "#6e7781", accent: "#0969da", accentText: "#ffffff", ok: "#1a7f37", err: "#cf222e", warn: "#9a6700", cursor: "#0969da", sel: "#cde3fb", search: "#fff1a8", border: "#d0d7de", key: "#ffffff", keyText: "#24292f", kw: "#8250df", str: "#0a3069", com: "#6e7781", num: "#953800" }, { fn: "#0550ae", type: "#953800", op: "#cf222e", punc: "#57606a", prop: "#0550ae", tag: "#116329", attr: "#0550ae", vari: "#953800", cnst: "#0550ae" }),
  // LazyVim's default colour scheme is tokyonight in its "moon" style (public palette values).
  t("lazyvim", "LazyVim (Tokyo Night Moon)", true, { bg: "#222436", bgAlt: "#1e2030", surface: "#2f334d", text: "#c8d3f5", dim: "#828bb8", accent: "#82aaff", accentText: "#1b1d2b", ok: "#c3e88d", err: "#ff757f", warn: "#ffc777", cursor: "#c8d3f5", sel: "#2d3f76", search: "#3e68d7", border: "#3b4261", key: "#2f334d", keyText: "#c8d3f5", kw: "#c099ff", str: "#c3e88d", com: "#636da6", num: "#ff966c" },
    { fn: "#82aaff", type: "#65bcff", op: "#89ddff", punc: "#828bb8", prop: "#4fd6be", tag: "#ff757f", attr: "#c099ff", vari: "#86e1fc", cnst: "#ff966c" }),
  t("gruvbox-dark", "Gruvbox Dark", true, { bg: "#282828", bgAlt: "#32302f", surface: "#3c3836", text: "#ebdbb2", dim: "#a89984", accent: "#fabd2f", accentText: "#282828", ok: "#b8bb26", err: "#fb4934", warn: "#fe8019", cursor: "#fabd2f", sel: "#504945", search: "#79740e", border: "#504945", key: "#3c3836", keyText: "#ebdbb2", kw: "#fb4934", str: "#b8bb26", com: "#928374", num: "#d3869b" }, { fn: "#8ec07c", type: "#fabd2f", op: "#fe8019", punc: "#a89984", prop: "#83a598", tag: "#fb4934", attr: "#fabd2f", vari: "#83a598", cnst: "#d3869b" }),
  t("tokyo-night", "Tokyo Night", true, { bg: "#1a1b26", bgAlt: "#16161e", surface: "#24283b", text: "#c0caf5", dim: "#737aa2", accent: "#7aa2f7", accentText: "#1a1b26", ok: "#9ece6a", err: "#f7768e", warn: "#e0af68", cursor: "#c0caf5", sel: "#33467c", search: "#3d59a1", border: "#292e42", key: "#292e42", keyText: "#c0caf5", kw: "#bb9af7", str: "#9ece6a", com: "#565f89", num: "#ff9e64" }, { fn: "#7aa2f7", type: "#2ac3de", op: "#89ddff", punc: "#a9b1d6", prop: "#73daca", tag: "#f7768e", attr: "#bb9af7", vari: "#7dcfff", cnst: "#ff9e64" }),
  t("catppuccin-mocha", "Catppuccin Mocha", true, { bg: "#1e1e2e", bgAlt: "#181825", surface: "#313244", text: "#cdd6f4", dim: "#a6adc8", accent: "#cba6f7", accentText: "#1e1e2e", ok: "#a6e3a1", err: "#f38ba8", warn: "#fab387", cursor: "#f5e0dc", sel: "#45475a", search: "#585b70", border: "#45475a", key: "#313244", keyText: "#cdd6f4", kw: "#cba6f7", str: "#a6e3a1", com: "#7f849c", num: "#fab387" }, { fn: "#89b4fa", type: "#f9e2af", op: "#89dceb", punc: "#9399b2", prop: "#b4befe", tag: "#89b4fa", attr: "#f9e2af", vari: "#f38ba8", cnst: "#fab387" }),
  t("solarized-dark", "Solarized Dark", true, { bg: "#002b36", bgAlt: "#073642", surface: "#073642", text: "#93a1a1", dim: "#657b83", accent: "#b58900", accentText: "#002b36", ok: "#859900", err: "#dc322f", warn: "#cb4b16", cursor: "#93a1a1", sel: "#274642", search: "#5b4a00", border: "#0f4654", key: "#073642", keyText: "#93a1a1", kw: "#859900", str: "#2aa198", com: "#586e75", num: "#d33682" }, { fn: "#268bd2", type: "#b58900", op: "#859900", punc: "#839496", prop: "#268bd2", tag: "#268bd2", attr: "#93a1a1", vari: "#268bd2", cnst: "#cb4b16" }),
  t("high-contrast", "High contrast", true, { bg: "#000000", bgAlt: "#000000", surface: "#0d0d0d", text: "#ffffff", dim: "#d0d0d0", accent: "#ffff00", accentText: "#000000", ok: "#00ff7f", err: "#ff4040", warn: "#ffa500", cursor: "#ffff00", sel: "#0050c8", search: "#806000", border: "#ffffff", key: "#000000", keyText: "#ffffff", kw: "#00ffff", str: "#7fff00", com: "#c0c0c0", num: "#ffa0ff" }, { fn: "#ffff66", type: "#ffa500", op: "#ffffff", punc: "#ffffff", prop: "#87cefa", tag: "#00ffff", attr: "#ffa0ff", vari: "#87cefa", cnst: "#ffa0ff" }),
];

export function themeById(id: string): Theme | undefined {
  return THEMES.find((x) => x.id === id);
}

/** Resolve "auto" against prefers-color-scheme. */
export function resolveTheme(id: string, prefersDark: boolean): Theme {
  if (id === "auto") return themeById(prefersDark ? "dark" : "light")!;
  return themeById(id) ?? THEMES[0]!;
}

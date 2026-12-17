// Nerd Font icons as default LazyVim shows them (mini.icons glyph style, lualine separators).
// Written as escapes on purpose. scripts/icons-font.mjs reads every \u{...} in this file to build
// the subset font, so a new icon here needs `node scripts/icons-font.mjs <path to font>` again.

export interface Icon { glyph: string; color: string }

const C = {
  azure: "#5fafd7", blue: "#61afef", yellow: "#e5c07b", orange: "#d19a66", red: "#e06c75",
  green: "#98c379", purple: "#c678dd", cyan: "#56b6c2", grey: "var(--text-dim)",
};

const BY_EXT: Record<string, Icon> = {
  lua: { glyph: "\u{F08B1}", color: C.azure },
  js: { glyph: "\u{F031E}", color: C.yellow }, mjs: { glyph: "\u{F031E}", color: C.yellow }, cjs: { glyph: "\u{F031E}", color: C.yellow },
  ts: { glyph: "\u{F06E6}", color: C.azure },
  json: { glyph: "\u{F0626}", color: C.yellow },
  md: { glyph: "\u{F0354}", color: C.grey },
  py: { glyph: "\u{F0320}", color: C.yellow },
  html: { glyph: "\u{F031D}", color: C.orange },
  css: { glyph: "\u{F031C}", color: C.azure },
  sh: { glyph: "\u{F018D}", color: C.green }, bash: { glyph: "\u{F018D}", color: C.green },
  java: { glyph: "\u{F0B37}", color: C.orange },
  cs: { glyph: "\u{F031B}", color: C.green },
  toml: { glyph: "\u{E6B2}", color: C.orange },
  txt: { glyph: "\u{F0219}", color: C.yellow },
  lock: { glyph: "\u{F033E}", color: C.grey },
};
const BY_NAME: Record<string, Icon> = {
  ".gitignore": { glyph: "\u{F02A2}", color: C.orange },
  ".env": { glyph: "\u{F0306}", color: C.yellow },
  "package.json": { glyph: "\u{E71E}", color: C.red },
  "init.lua": { glyph: "\u{E62B}", color: C.green },
  "README.md": { glyph: "\u{F00BA}", color: C.yellow },
};

export const ICONS = {
  file: { glyph: "\u{F0214}", color: C.grey },
  dir: { glyph: "\u{F024B}", color: C.azure },
  dirOpen: { glyph: "\u{F0770}", color: C.azure },
  branch: "\u{E0A0}",
  sepRight: "\u{E0B0}", sepLeft: "\u{E0B2}", subRight: "\u{E0B1}", subLeft: "\u{E0B3}",
  modified: "\u{25CF}",
  close: "\u{F0156}",
  search: "\u{F0349}",
  neovim: "\u{E6AE}",
};

/** Which-key group icons (LazyVim's which-key spec). */
export const GROUP_ICONS: Record<string, Icon> = {
  "+buffer": { glyph: "\u{F0BC5}", color: C.cyan }, "+file/find": { glyph: "\u{F0214}", color: C.cyan },
  "+search": { glyph: "\u{F0349}", color: C.green }, "+windows": { glyph: "\u{F05B3}", color: C.blue },
  "+quit/session": { glyph: "\u{F0615}", color: C.azure }, "+code": { glyph: "\u{F0169}", color: C.orange },
  "+git": { glyph: "\u{F02A2}", color: C.orange }, "+ui": { glyph: "\u{F0F6E}", color: C.cyan },
  "+diagnostics": { glyph: "\u{F05C6}", color: C.green },
};

export function fileIcon(name: string): Icon {
  const base = name.split("/").pop() ?? name;
  if (BY_NAME[base]) return BY_NAME[base];
  const dot = base.lastIndexOf(".");
  const ext = dot > 0 ? base.slice(dot + 1).toLowerCase() : "";
  return BY_EXT[ext] ?? ICONS.file;
}

/** Glyphs shown in the settings preview. */
export const PREVIEW: [string, Icon][] = [
  ["Lua", BY_EXT["lua"]!], ["JavaScript", BY_EXT["js"]!], ["TypeScript", BY_EXT["ts"]!], ["Python", BY_EXT["py"]!],
  ["Java", BY_EXT["java"]!], ["C#", BY_EXT["cs"]!], ["JSON", BY_EXT["json"]!], ["HTML", BY_EXT["html"]!], ["CSS", BY_EXT["css"]!],
  ["Markdown", BY_EXT["md"]!], ["Shell", BY_EXT["sh"]!], [".gitignore", BY_NAME[".gitignore"]!], ["package.json", BY_NAME["package.json"]!],
  ["folder", ICONS.dir], ["open folder", ICONS.dirOpen], ["git branch", { glyph: ICONS.branch, color: C.purple }], ["Neovim", { glyph: ICONS.neovim, color: C.green }],
];

// Sandbox (spec §8.5): free editor with presets, live keys, register viewer, undo history and
// command info for pending keys. No scoring.

import type { Page } from "../router";
import type { Profile } from "../types";
import { h, mount, button, select } from "../ui/dom";
import { Editor } from "../vim/render";
import { createState } from "../vim/engine";
import { defaultOptions } from "../vim/profile";
import { settings } from "../app";
import { COMMANDS } from "../data/commands";
import { vimOverrides } from "./lesson";

const LONG = Array.from({ length: 120 }, (_, i) => {
  const n = i + 1;
  if (n % 20 === 1) return "";
  if (n % 20 === 2) return `// section ${Math.ceil(n / 20)}`;
  return n % 3 === 0 ? `  const value${n} = compute(${n}, "item-${n}");` : n % 3 === 1 ? `function step${n}(input) {` : `  return input * ${n}; }`;
}).join("\n");

const PRESETS: Record<string, string> = {
  empty: "",
  js: `import { readFile } from "node:fs/promises";

export async function loadConfig(path) {
  const raw = await readFile(path, "utf8");
  const config = JSON.parse(raw);
  if (!config.name) {
    throw new Error("config.name is required");
  }
  return { debug: false, ...config };
}

const items = [1, 2, 3].map((n) => n * 2);
console.log(items);`,
  prose: `Vim is a modal editor. In Normal mode, every key is a command:
w moves forward a word, dd deletes a line, and . repeats the last change.

Insert mode is for typing text. Press Esc to go back to Normal mode.
Once the commands are in your fingers, editing feels like talking to the text.`,
  lua: `return {
  "folke/tokyonight.nvim",
  lazy = false,
  priority = 1000,
  opts = { style = "night" },
  config = function(_, opts)
    require("tokyonight").setup(opts)
    vim.cmd.colorscheme("tokyonight")
  end,
}`,
  long: LONG,
};

const page: Page = {
  mount({ root }) {
    let preset = "js";
    let profile: Profile = settings().profile;
    let customText: string | null = null;
    const regs = h("div", { class: "stack", style: "--gap:0.2rem;font-family:var(--mono);font-size:0.85rem" });
    const hist = h("div", { class: "stack", style: "--gap:0.2rem;font-size:0.85rem" });
    const info = h("div", { class: "dim", style: "min-height:1.5rem" });
    const holder = h("div");
    let ed: Editor;

    const make = () => {
      const text = customText ?? PRESETS[preset] ?? "";
      ed = new Editor(createState(text, { ...defaultOptions(profile), ...vimOverrides(), profile }, [0, 0], preset === "js" ? "config.js" : preset === "lua" ? "plugin.lua" : "sandbox.txt"), {
        rows: 20, keyOverlay: true, allowArrows: settings().allowArrows, relativeNumber: settings().relativeNumber,
        onKey: () => side(),
      });
      holder.replaceChildren(ed.el);
      side();
      setTimeout(() => ed.focus(), 20);
    };

    function side(): void {
      const st = ed.state;
      const names = Object.keys(st.registers).sort((a, b) => (a === "\"" ? -1 : b === "\"" ? 1 : a.localeCompare(b)));
      regs.replaceChildren(...(names.length ? names.map((r) => {
        const reg = st.registers[r]!;
        const text = reg.text.join("⏎");
        return h("div", { title: reg.text.join("\n") }, h("span", { class: "pill" }, `"${r}`), " ", h("span", { class: "dim" }, reg.type === "line" ? "line " : reg.type === "block" ? "block " : ""), text.length > 40 ? text.slice(0, 40) + "…" : text);
      }) : [h("span", { class: "dim" }, "Registers appear here when you yank or delete.")]));
      hist.replaceChildren(
        h("div", { class: "dim" }, `${st.undoStack.length} change${st.undoStack.length === 1 ? "" : "s"} to undo, ${st.redoStack.length} to redo`),
        ...st.undoStack.slice(-8).reverse().map((u, i) => h("div", { class: "mono", style: "white-space:nowrap;overflow:hidden;text-overflow:ellipsis" }, `${st.undoStack.length - i}. line ${u.cursor.line + 1}: ${u.lines[u.cursor.line] ?? ""}`)));
      const pend = st.keybuf.join("");
      const match = pend ? COMMANDS.find((c) => c.mode === "normal" && c.keys === pend) ?? COMMANDS.find((c) => c.mode === "normal" && c.keys.startsWith(pend)) : null;
      info.textContent = pend ? `${pend} … ${match ? match.name : ""}` : "";
    }

    const ta = h("textarea", { rows: 6, placeholder: "Paste your own text here…", "aria-label": "Your own text" });
    mount(root,
      h("div", { class: "row spread" }, h("h1", null, "Sandbox"),
        h("div", { class: "row no-print" },
          select(preset, [["js", "JavaScript file"], ["lua", "Lua (Neovim config)"], ["prose", "Prose"], ["long", "Long file (movement)"], ["empty", "Empty"]], (v) => { preset = v; customText = null; make(); }, "Preset"),
          select<Profile>(profile, [["lazyvim", "LazyVim"], ["neovim", "Plain Neovim"]], (v) => { profile = v; make(); }, "Profile"),
          button("Reset", make, "btn"))),
      h("div", { class: "lesson-layout" },
        h("div", { class: "stack" }, holder, info,
          h("details", null, h("summary", null, "Load my own text"), h("div", { class: "stack", style: "margin-top:0.5rem" }, ta, button("Load", () => { customText = ta.value; make(); }, "btn small")))),
        h("aside", { class: "stack" },
          h("div", { class: "card" }, h("h3", null, "Registers"), regs),
          h("div", { class: "card" }, h("h3", null, "Undo history"), hist))));
    make();
  },
};

export default page;

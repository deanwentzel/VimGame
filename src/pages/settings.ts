// Settings (spec §16): appearance, typing, vim, LazyVim key mappings, sound, effects, data.

import type { Page } from "../router";
import type { Settings } from "../types";
import { h, mount, button, select, toggle, toast, modal } from "../ui/dom";
import { store, settings, setSetting } from "../app";
import { THEMES } from "../data/themes";
import { DEFAULT_MAPPINGS } from "../lazyvim/keymap";
import { LANG_LABELS } from "../data/texts/code";
import { AREAS, type Area } from "../store";
import { todayKey } from "../rng";
import { PREVIEW } from "../lazyvim/icons";

function section(title: string, ...rows: (Node | null)[]): HTMLElement {
  const el = h("section", { class: "card stack", style: "margin-bottom:1rem" }, h("h2", null, title));
  for (const r of rows) if (r) el.appendChild(r);
  return el;
}

function field(label: string, control: Node, help?: string): HTMLElement {
  return h("div", { class: "row spread", style: "max-width:640px" }, h("div", null, h("div", null, label), help ? h("div", { class: "dim", style: "font-size:0.85rem" }, help) : null), control);
}

function num<K extends keyof Settings>(key: K, min: number, max: number, step = 1): HTMLInputElement {
  const input = h("input", { type: "number", min, max, step, value: String(settings()[key]), style: "width:6rem", "aria-label": String(key) });
  input.addEventListener("change", () => {
    const v = Math.min(max, Math.max(min, Number(input.value)));
    if (!Number.isNaN(v)) setSetting(key, v as Settings[K]);
  });
  return input;
}

function bool<K extends keyof Settings>(key: K, label: string, help?: string): HTMLElement {
  return h("div", null, toggle(label, !!settings()[key], (v) => setSetting(key, v as Settings[K]), help));
}

export function download(name: string, text: string): void {
  const a = h("a", { href: URL.createObjectURL(new Blob([text], { type: "application/json" })), download: name });
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

const page: Page = {
  mount({ root }) {
    const render = () => {
      const s = settings();
      const fonts: [string, string][] = [["default", "Default (system monospace)"], ["\"JetBrains Mono\", monospace", "JetBrains Mono (if installed)"], ["\"Fira Code\", monospace", "Fira Code (if installed)"], ["\"Cascadia Code\", monospace", "Cascadia Code (if installed)"], ["\"JetBrainsMono Nerd Font\", \"JetBrains Mono\", monospace", "JetBrainsMono Nerd Font (if installed)"], ["\"FiraCode Nerd Font\", \"Fira Code\", monospace", "FiraCode Nerd Font (if installed)"], ["Menlo, Consolas, monospace", "Menlo / Consolas"], ["\"Courier New\", monospace", "Courier New"]];

      // key mapping editor
      const keymapRows = DEFAULT_MAPPINGS.filter((m) => m.action !== "flash").map((m) => {
        const input = h("input", { type: "text", value: s.keymap[m.action] ?? m.keys.join(" "), style: "width:16rem;font-family:var(--mono)", "aria-label": `Keys for ${m.desc}` });
        input.addEventListener("change", () => store.update("settings", (x) => {
          const v = input.value.trim();
          if (!v || v === m.keys.join(" ")) delete x.keymap[m.action]; else x.keymap[m.action] = v;
        }));
        return h("tr", null, h("td", null, m.desc), h("td", null, input));
      });

      mount(root, h("h1", null, "Settings"),
        section("Appearance",
          field("Theme", select(s.theme, [["auto", "Auto (follow system)"], ...THEMES.map((t) => [t.id, t.name] as [string, string])], (v) => setSetting("theme", v), "Theme")),
          field("Font", select(s.fontFamily, fonts, (v) => setSetting("fontFamily", v), "Font")),
          field("Editor font size", num("editorFontSize", 11, 32)),
          field("Interface font size", num("uiFontSize", 12, 28)),
          field("Line height", num("lineHeight", 1.1, 2.2, 0.1)),
          bool("syntaxHighlight", "Syntax highlighting for code (editors, workspace and code typing tests)")),
        section("Nerd Font icons",
          h("p", { class: "dim", style: "margin:0" }, "A Nerd Font is a normal programming font with thousands of icons added. The letters look the same as the original font; the difference is the icons, which LazyVim uses in the file explorer, buffer tabs, status line, pickers and which-key. VimGame ships just the icons it needs (about 4 KB), so they work without installing anything."),
          h("div", { class: "nf-preview", "aria-label": "Nerd Font icon examples" }, ...PREVIEW.map(([label, i]) => h("div", null, h("i", { class: "ni", style: `color:${i.color}`, "aria-hidden": "true" }, i.glyph), h("span", null, label)))),
          bool("nerdIcons", "Show icons in the LazyVim workspace"),
          h("p", { class: "dim", style: "margin:0" }, "For real Neovim, install one from nerdfonts.com (JetBrainsMono Nerd Font is a popular pick) and select it in your terminal's font settings. If you have one installed, you can also pick it as the font above.")),
        section("Typing",
          field("Default text", select(s.textSource, [["code", "Programming text"], ["words", "Common words"], ["sentences", "Sentences"], ["numbers", "Numbers & symbols"], ["weak", "Weak pairs"]], (v) => setSetting("textSource", v), "Text source")),
          h("div", { class: "row" }, ...(Object.keys(LANG_LABELS) as (keyof typeof LANG_LABELS)[]).map((l) => toggle(LANG_LABELS[l], s.languages.includes(l), (v) => {
            const cur = settings().languages;
            setSetting("languages", v ? [...cur, l] : cur.filter((x) => x !== l).length ? cur.filter((x) => x !== l) : cur);
          }))),
          bool("multiLine", "Multi-line passages"),
          bool("typingAutoPairs", "Auto-close brackets and quotes in typing tests"),
          bool("typeIndentation", "Type indentation myself"),
          bool("stopOnError", "Stop on error"),
          bool("suddenDeath", "Sudden death (first error ends the test)"),
          bool("allowBackspace", "Allow backspace"),
          bool("showLiveWpm", "Show live WPM"),
          field("Caret", select(s.caretStyle, [["line", "Line"], ["block", "Block"], ["underline", "Underline"]], (v) => setSetting("caretStyle", v), "Caret"))),
        section("Vim",
          field("Editor profile", select(s.profile, [["lazyvim", "LazyVim (default)"], ["neovim", "Plain Neovim"]], (v) => setSetting("profile", v), "Profile"), "Lessons and tasks always use the LazyVim profile; this applies to the sandbox."),
          bool("autopairs", "Auto-pair brackets and quotes in Insert mode"),
          bool("smartEnter", "Smart Enter between brackets"),
          bool("keyOverlay", "Show key overlay"),
          bool("relativeNumber", "Relative line numbers"),
          bool("allowArrows", "Allow arrow keys in tasks"),
          field("Escape mapping in Insert mode", select(s.escMapping, [["", "Off"], ["jk", "jk → Esc"], ["jj", "jj → Esc"]], (v) => setSetting("escMapping", v), "Escape mapping")),
          field("Hints", select(s.hintMode, [["progressive", "One at a time"], ["full", "All at once"]], (v) => setSetting("hintMode", v), "Hints")),
          bool("unlockAll", "Unlock everything")),
        section("LazyVim key mappings",
          h("p", { class: "dim" }, "Keys for the fake LazyVim workspace, separated by spaces. Use Vim notation: <Space>, <C-h>, <S-h>. Track 7 tasks are checked with the defaults."),
          h("table", { class: "tbl" }, h("tbody", null, ...keymapRows)),
          button("Reset mappings to defaults", () => { store.update("settings", (x) => { x.keymap = {}; }); render(); toast("Mappings reset"); }, "btn small")),
        section("Keyboard",
          field("Layout (for the heatmap)", select(s.keyboardLayout, [["qwerty", "QWERTY"], ["dvorak", "Dvorak"], ["colemak", "Colemak"]], (v) => setSetting("keyboardLayout", v), "Layout")),
          h("a", { class: "btn small", href: "#/keyboard-check" }, "Run the keyboard check")),
        section("Practice",
          field("Daily goal", select(s.dailyGoal, [[0, "Off"], [5, "5 minutes"], [10, "10 minutes"], [15, "15 minutes"], [20, "20 minutes"], [30, "30 minutes"], [45, "45 minutes"], [60, "1 hour"]], (v) => setSetting("dailyGoal", v), "Daily goal"),
            "Time counts in lessons, practice and games while you're active. Shown at the top right.")),
        section("Sound",
          bool("sound", "Sound effects"),
          field("Volume", num("volume", 0, 1, 0.1)),
          bool("keyClick", "Key clicks"),
          bool("errorSound", "Error sound"),
          bool("comboSound", "Combo sounds")),
        section("Effects",
          bool("reducedMotion", "Reduce motion"),
          bool("comboFlash", "Combo flash"),
          bool("screenShake", "Screen shake in games")),
        section("Data",
          h("p", { class: "dim" }, store.data.meta.lastExport ? `Last backup: ${new Date(store.data.meta.lastExport).toLocaleDateString()}` : "No backup yet. Browser data can be wiped, so export now and then."),
          h("div", { class: "row" },
            button("Export backup", () => {
              download(`vimgame-backup-${todayKey()}.json`, store.exportJson());
              store.update("meta", (m) => { m.lastExport = Date.now(); });
              toast("Backup downloaded", "good");
            }, "btn primary"),
            button("Import backup…", importFlow, "btn")),
          bool("exportReminder", "Remind me to export"),
          bool("logLookups", "Log cheat-sheet lookups (used for review)"),
          h("div", { class: "row" }, h("span", { class: "dim" }, "Reset:"),
            ...AREAS.filter((a) => a !== "meta").map((a) => button(a, () => resetFlow(a), "btn small danger")),
            button("Everything", () => resetFlow(null), "btn small danger"))));
    };

    function importFlow(): void {
      const input = h("input", { type: "file", accept: "application/json,.json" });
      input.addEventListener("change", async () => {
        const f = input.files?.[0];
        if (!f) return;
        const text = await f.text();
        let close = () => {};
        const go = (mode: "replace" | "merge") => {
          const r = store.importJson(text, mode);
          close();
          if (r.ok) { toast(mode === "merge" ? "Backup merged" : "Backup restored", "good"); render(); }
          else toast(`Import failed: ${r.error}`, "bad", 5000);
        };
        close = modal("Import backup", h("div", { class: "stack" },
          h("p", null, "Merge keeps your best scores and combines history. Replace overwrites everything with the backup."),
          h("div", { class: "row" }, button("Merge", () => go("merge"), "btn primary"), button("Replace", () => go("replace"), "btn danger"))));
      });
      input.click();
    }

    function resetFlow(area: Area | null): void {
      let close = () => {};
      close = modal("Reset", h("div", { class: "stack" },
        h("p", null, area ? `Reset ${area}? This cannot be undone.` : "Reset everything? All progress, stats and settings will be deleted. This cannot be undone."),
        h("div", { class: "row" }, button("Yes, reset", () => { store.reset(area ?? undefined); close(); toast("Reset done"); render(); }, "btn danger"), button("Cancel", () => close(), "btn"))));
    }

    render();
  },
};

export default page;

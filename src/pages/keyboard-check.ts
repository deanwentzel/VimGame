// First-run keyboard check (spec §9.4): which Ctrl combos reach the page in this browser.

import type { Page } from "../router";
import { h, mount, button } from "../ui/dom";
import { store } from "../app";
import { eventToToken } from "../vim/keys";
import { go } from "../router";

const NEEDED: [string, string][] = [
  ["<C-s>", "save (LazyVim)"], ["<C-r>", "redo"], ["<C-d>", "half page down"], ["<C-u>", "half page up"],
  ["<C-f>", "page down"], ["<C-b>", "page up"], ["<C-h>", "window left / explorer"], ["<C-j>", "window down / picker next"],
  ["<C-k>", "window up / picker previous"], ["<C-l>", "window right"], ["<C-o>", "one Normal command from Insert"], ["<C-v>", "Visual Block"],
  ["<C-a>", "increment number"], ["<C-x>", "decrement number"],
];

const ALWAYS_RESERVED = "Ctrl-W, Ctrl-T, Ctrl-N, Ctrl-Tab and Ctrl-1…9 always belong to the browser on Windows and Linux. Lessons never need them; window commands use <Space>w instead.";

const page: Page = {
  mount({ root }) {
    const got = new Set<string>();
    const grid = h("div", { class: "grid small" });
    const render = () => grid.replaceChildren(...NEEDED.map(([k, d]) => h("div", { class: "card", style: got.has(k) ? "border-color:var(--correct)" : "" },
      h("div", { class: "row spread" }, h("kbd", null, k.replace(/<C-(.)>/, "Ctrl+$1").toUpperCase().replace("CTRL", "Ctrl")), got.has(k) ? h("span", { class: "good" }, "✓") : h("span", { class: "dim" }, "…")),
      h("div", { class: "dim", style: "font-size:0.85rem" }, d))));
    const box = h("div", { class: "editor", tabindex: 0, style: "padding:1.2rem;text-align:center", "aria-label": "Press each Ctrl combination here" }, "Click here, then press each combination below.");
    box.addEventListener("keydown", (e) => {
      const t = eventToToken(e);
      if (t && NEEDED.some(([k]) => k === t)) { e.preventDefault(); got.add(t); render(); box.textContent = `Got ${t}. ${NEEDED.length - got.size} to go.`; }
    });
    const finish = () => {
      const blocked = NEEDED.map(([k]) => k).filter((k) => !got.has(k));
      store.update("meta", (m) => { m.keyboardChecked = true; m.blockedKeys = blocked; });
      mount(root, h("h1", null, "Keyboard check done"), h("div", { class: "card stack" },
        blocked.length ? h("div", null, h("p", null, "These didn't reach the page. Your browser or an extension may be using them:"), h("div", { class: "row" }, ...blocked.map((k) => h("kbd", null, k))),
          h("p", { class: "dim" }, "Alternatives: use :w instead of Ctrl-s, Ctrl-r can be replaced by :redo, and <Space>w h/j/k/l moves between windows.")) : h("p", { class: "good" }, "Everything got through."),
        h("p", { class: "dim" }, ALWAYS_RESERVED),
        h("div", { class: "row" }, button("Start learning", () => go("/lessons"), "btn primary"), button("Home", () => go("/"), "btn"))));
    };
    render();
    mount(root, h("h1", null, "Keyboard check"),
      h("p", null, "VimGame needs a few Ctrl shortcuts. Press each one in the box. Anything your browser keeps for itself won't light up."),
      box, h("div", { style: "margin:1rem 0" }, grid),
      h("p", { class: "dim" }, ALWAYS_RESERVED),
      h("div", { class: "row" }, button("Done", finish, "btn primary")));
    setTimeout(() => box.focus(), 20);
  },
};
export default page;

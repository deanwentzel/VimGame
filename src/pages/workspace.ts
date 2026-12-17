// Free play in the fake LazyVim workspace (spec §9).

import type { Page } from "../router";
import { h, mount, button, select, keycaps } from "../ui/dom";
import { WORKSPACES, workspaceById } from "../data/workspaces";
import { createWorkspace } from "../lazyvim/workspace";
import { applyOverrides, DEFAULT_MAPPINGS, EXPLORER_KEYS } from "../lazyvim/keymap";
import { WorkspaceView } from "../lazyvim/render";
import { settings } from "../app";

const page: Page = {
  mount({ root }) {
    let id = "web";
    const holder = h("div");
    const make = () => {
      const def = workspaceById(id)!;
      const view = new WorkspaceView(createWorkspace(def.name, def.root, {}, {}, applyOverrides(DEFAULT_MAPPINGS, settings().keymap)), { allowArrows: settings().allowArrows });
      holder.replaceChildren(view.el);
      setTimeout(() => view.focus(), 20);
    };
    const maps = applyOverrides(DEFAULT_MAPPINGS, settings().keymap).filter((m) => m.action !== "flash");
    mount(root,
      h("div", { class: "row spread" }, h("h1", null, "LazyVim workspace"),
        h("div", { class: "row" }, select(id, WORKSPACES.map((w) => [w.id, `${w.name}: ${w.description}`] as [string, string]), (v) => { id = v; make(); }, "Project"), button("Reset", make, "btn"))),
      holder,
      h("div", { class: "grid", style: "margin-top:1rem" },
        h("div", { class: "card" }, h("h3", null, "Keys"), h("div", { class: "stack", style: "--gap:0.25rem" }, ...maps.map((m) => h("div", { class: "row spread" }, h("span", null, m.desc), keycaps(m.keys[0]!))))),
        h("div", { class: "card" }, h("h3", null, "In the explorer"), h("div", { class: "stack", style: "--gap:0.25rem" }, ...EXPLORER_KEYS.map(([k, d]) => h("div", { class: "row spread" }, h("span", null, d), h("span", { class: "mono" }, k))))),
        h("div", { class: "card dim" }, h("h3", null, "Notes"),
          h("p", null, "Space is the leader. Press it and wait: a which-key popup shows the next keys."),
          h("p", null, "Browsers keep Ctrl-w, Ctrl-t and Ctrl-n for themselves, so window commands use <Space>w here, the same as LazyVim's own mapping."),
          h("p", { style: "margin:0" }, "Changes live only until you reset or leave this page."))));
    make();
  },
};
export default page;

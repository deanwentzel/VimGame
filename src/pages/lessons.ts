import type { Page } from "../router";
import { h, starsText } from "../ui/dom";
import { TRACKS } from "../data/lessons";
import { store } from "../app";
import { isLessonUnlocked, isLessonComplete } from "../progress";
import { commandById } from "../data/commands";

const page: Page = {
  mount({ root }) {
    root.append(h("div", { class: "hero" }, h("h1", null, "Lessons"),
      h("p", null, "Seven tracks, from surviving your first :q to finding your way around LazyVim. Each lesson has a short explanation, a demo, and tasks you solve in a real Vim-like editor.")));
    for (const t of TRACKS) {
      const done = t.lessons.filter((l) => isLessonComplete(l.id)).length;
      root.append(h("section", { class: "stack", style: "margin-bottom:2rem" },
        h("div", { class: "row spread" }, h("h2", { style: "margin:0" }, `${t.number}. ${t.title}`), h("span", { class: "dim" }, `${done}/${t.lessons.length} complete`)),
        h("p", { class: "dim" }, t.description),
        h("div", { class: "grid" }, ...t.lessons.map((l, i) => {
          const unlocked = isLessonUnlocked(l.id);
          const lp = store.data.progress.lessons[l.id];
          const card = h(unlocked ? "a" : "div", {
            class: `card${unlocked ? " link" : " locked"}`, href: unlocked ? `#/lessons/${t.id}/${l.id}` : undefined,
            "aria-label": `${l.title}${unlocked ? "" : " (locked)"}`,
          },
            h("div", { class: "row spread" }, h("span", { class: "pill" }, `${t.number}.${i + 1}`), lp?.completed ? h("span", { class: "stars", "aria-label": `${lp.stars} stars` }, starsText(lp.stars)) : unlocked ? null : h("span", { class: "dim" }, "🔒")),
            h("h3", { style: "margin-top:0.5rem" }, l.title),
            h("div", { class: "dim", style: "font-size:0.9rem" }, l.commandIds.slice(0, 8).map((id) => commandById(id)?.keys ?? id).join("  ")));
          return card;
        }))));
    }
  },
};
export default page;

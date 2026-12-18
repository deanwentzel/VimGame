import type { Page } from "../router";
import { h, starsText, keycaps } from "../ui/dom";
import { icon } from "../ui/icons";
import { TRACKS } from "../data/lessons";
import { store } from "../app";
import { isLessonUnlocked, isLessonComplete } from "../progress";
import { commandById } from "../data/commands";

const page: Page = {
  mount({ root }) {
    root.append(h("div", { class: "hero" }, h("h1", null, "Lessons"),
      h("p", null, "Eight tracks, from surviving your first :q to LazyVim and real-world edits. Each lesson has a short explanation, a demo, and tasks you solve in a real Vim-like editor.")));
    for (const t of TRACKS) {
      const done = t.lessons.filter((l) => isLessonComplete(l.id)).length;
      const pct = (done / Math.max(1, t.lessons.length)) * 100;
      root.append(h("section", { class: "track" },
        h("div", { class: "track-head" },
          h("h2", null, h("span", { class: "track-no" }, String(t.number)), t.title),
          h("div", { class: "track-progress" },
            h("div", { class: "meter", role: "progressbar", "aria-label": `${t.title} progress`, "aria-valuemin": "0", "aria-valuemax": String(t.lessons.length), "aria-valuenow": String(done) }, h("i", { style: `width:${pct}%` })),
            h("span", { class: done === t.lessons.length ? "good" : "dim" }, `${done}/${t.lessons.length}`))),
        h("p", { class: "dim track-desc" }, t.description),
        h("div", { class: "grid" }, ...t.lessons.map((l, i) => {
          const unlocked = isLessonUnlocked(l.id);
          const lp = store.data.progress.lessons[l.id];
          const complete = !!lp?.completed;
          return h(unlocked ? "a" : "div", {
            class: `card lesson-card${unlocked ? " link" : " locked"}${complete ? " done" : ""}`, href: unlocked ? `#/lessons/${t.id}/${l.id}` : undefined,
            "aria-label": `${l.title}${complete ? `, complete, ${lp.stars} stars` : unlocked ? "" : " (locked)"}`,
          },
            h("div", { class: "row spread" },
              h("span", { class: `pill${complete ? " good" : ""}` }, complete ? icon("check") : null, `${t.number}.${i + 1}`),
              complete ? h("span", { class: "stars", "aria-hidden": "true" }, starsText(lp.stars)) : unlocked ? null : h("span", { class: "dim lock" }, icon("lock"))),
            h("h3", null, l.title),
            h("div", { class: "lesson-keys" }, ...l.commandIds.slice(0, 6).map((id) => keycaps(commandById(id)?.keys.replace(/^[a-z]:/, "") ?? id))));
        }))));
    }
  },
};
export default page;

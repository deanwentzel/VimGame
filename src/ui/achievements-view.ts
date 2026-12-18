// Achievement badges for the stats page, and a short summary for the home page.

import { h } from "./dom";
import { store } from "../app";
import { ACHIEVEMENTS } from "../achievements";
import { icon } from "./icons";

export function achievementsSection(): HTMLElement {
  const have = store.data.meta.achievements ?? {};
  const n = ACHIEVEMENTS.filter((a) => have[a.id]).length;
  const sorted = [...ACHIEVEMENTS].sort((a, b) => (have[b.id] ? 1 : 0) - (have[a.id] ? 1 : 0));
  return h("section", { class: "card stack", id: "achievements" },
    h("div", { class: "row spread" }, h("h2", { style: "margin:0" }, "Achievements"), h("span", { class: "pill accent" }, `${n} / ${ACHIEVEMENTS.length}`)),
    h("div", { class: "badges" }, ...sorted.map((a) => {
      const at = have[a.id];
      return h("div", { class: `badge${at ? " earned" : ""}`, title: at ? `Earned ${new Date(at).toLocaleDateString()}` : "Not earned yet" },
        h("span", { class: "badge-icon", "aria-hidden": "true" }, a.icon),
        h("div", null, h("div", { class: "badge-title" }, a.title, at ? null : h("span", { class: "sr-only" }, " (locked)")), h("div", { class: "dim badge-desc" }, a.desc)));
    })));
}

export function achievementsPill(): HTMLElement {
  const have = store.data.meta.achievements ?? {};
  const n = ACHIEVEMENTS.filter((a) => have[a.id]).length;
  return h("a", { class: "pill", href: "#/stats", title: "See all achievements on the Stats page" }, icon("trophy"), `${n} / ${ACHIEVEMENTS.length} achievements`);
}

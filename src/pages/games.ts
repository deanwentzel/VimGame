import type { Page } from "../router";
import { h } from "../ui/dom";
import { store } from "../app";
import { dailyStreak } from "./home";
import { todayKey } from "../rng";

export const GAMES: [string, string, string][] = [
  ["daily", "Daily challenge", "Five items, the same for everyone on your machine today: 3 Vim tasks and 2 typing passages. Keeps a streak."],
  ["shooter", "Space shooter: typing", "Code tokens fall from the sky. Type the first letter to lock on, finish it to fire."],
  ["shooter-vim", "Space shooter: Vim", "Each enemy is a buffer to fix before the timer runs out. Wrong edits cost buffer integrity."],
  ["overflow", "Overflow", "Junk keeps landing in a file. Clean it with Vim before the buffer overflows. Boss rounds every 5 waves."],
  ["ghost", "Ghost race", "Race a replay of your own best run on the same passage."],
];

const page: Page = {
  mount({ root }) {
    const g = store.data.stats.games;
    const today = store.data.stats.daily[todayKey()];
    root.append(h("h1", null, "Games"), h("div", { class: "grid" }, ...GAMES.map(([id, title, desc]) =>
      h("a", { class: "card link", href: `#/games/${id}` }, h("h3", null, title), h("p", { class: "dim", style: "margin:0 0 0.4rem" }, desc),
        h("div", { class: "row" },
          id === "daily" ? h("span", { class: "pill" }, today?.done ? `today: ${today.score}` : "not played today") : g[id] ? h("span", { class: "pill" }, `best ${g[id]!.best}`) : h("span", { class: "pill" }, "not played"),
          id === "daily" && dailyStreak() ? h("span", { class: "pill accent" }, `${dailyStreak()}-day streak`) : null)))));
  },
};
export default page;

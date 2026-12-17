// Bootstrap: theme, router, global hotkeys, header.

import { applyTheme, store, settings } from "./app";
import { route, render, currentPath, go } from "./router";
import { installHotkeys, onHotkey } from "./hotkeys";
import { h, mount, button, toast } from "./ui/dom";
import { openCheatsheetOverlay } from "./pages/cheatsheet-overlay";
import { installActivity, onTimeChange, todayMinutes, isCounting } from "./activity";
import { fmtMinutes } from "./time";
import { newlyEarned } from "./achievements";
import { sound } from "./ui/sound";

applyTheme();
store.subscribe((area) => { if (area === "settings") applyTheme(); });
installHotkeys();

route(/^\/$/, () => import("./pages/home"));
route(/^\/lessons$/, () => import("./pages/lessons"));
route(/^\/lessons\/([\w-]+)\/([\w-]+)$/, () => import("./pages/lesson"));
route(/^\/practice$/, () => import("./pages/practice"));
route(/^\/practice\/typing$/, () => import("./pages/typing"));
route(/^\/practice\/vimtest$/, () => import("./pages/vimtest"));
route(/^\/practice\/drill$/, () => import("./pages/drill"));
route(/^\/practice\/mixed$/, () => import("./pages/mixed"));
route(/^\/practice\/quiz$/, () => import("./pages/quiz"));
route(/^\/practice\/sandbox$/, () => import("./pages/sandbox"));
route(/^\/practice\/weak$/, () => import("./pages/weak"));
route(/^\/practice\/workspace$/, () => import("./pages/workspace"));
route(/^\/games$/, () => import("./pages/games"));
route(/^\/games\/([\w-]+)$/, () => import("./pages/game"));
route(/^\/cheatsheet$/, () => import("./pages/cheatsheet"));
route(/^\/stats$/, () => import("./pages/stats"));
route(/^\/settings$/, () => import("./pages/settings"));
route(/^\/keyboard-check$/, () => import("./pages/keyboard-check"));
if (__DEV__) route(/^\/validate$/, () => import("./pages/validate"));

function highlightNav(): void {
  const p = currentPath();
  for (const a of document.querySelectorAll<HTMLAnchorElement>("nav.main a")) {
    const href = a.getAttribute("href")!.slice(1);
    a.classList.toggle("active", p === href || p.startsWith(href + "/"));
    if (a.classList.contains("active")) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  }
}

function openMenu(): void {
  void import("./ui/dom").then(({ modal }) => {
    const links: [string, string][] = [["/", "Home"], ["/lessons", "Lessons"], ["/practice", "Practice"], ["/practice/typing", "Typing test"], ["/games", "Games"], ["/cheatsheet", "Cheat sheet"], ["/stats", "Stats"], ["/settings", "Settings"]];
    let close = () => {};
    const list = h("div", { class: "stack" }, ...links.map(([href, label]) => button(label, () => { close(); go(href); }, "btn")));
    close = modal("Menu", h("div", null, list, h("p", { class: "dim", style: "margin-top:1rem" }, "Hotkeys: Alt+M menu · Alt+R reset task · Alt+C cheat sheet (or ? outside editors)")));
  });
}

onHotkey("menu", openMenu);
onHotkey("cheatsheet", () => openCheatsheetOverlay());
installActivity();
function renderTodayTime(): void {
  const el = document.getElementById("today-time");
  if (!el) return;
  const min = todayMinutes(), goal = settings().dailyGoal;
  const done = goal > 0 && min >= goal;
  el.textContent = goal > 0 ? `${done ? "✓ " : ""}${Math.floor(min)}/${goal} min` : fmtMinutes(min);
  el.style.setProperty("--p", String(goal > 0 ? Math.min(1, min / goal) : 0));
  el.classList.toggle("done", done);
  el.classList.toggle("counting", isCounting());
  el.title = `Practice time today: ${fmtMinutes(min)}${goal ? ` of your ${goal} min goal` : ""}${isCounting() ? " (counting)" : ""}. Click for stats.`;
}
onTimeChange(renderTodayTime);
store.subscribe((a) => { if (a === "stats" || a === "settings") renderTodayTime(); });
renderTodayTime();

// Achievements: anything already earned before this load is recorded silently; new ones get a toast.
function awardAchievements(announce: boolean): void {
  const got = newlyEarned(store.data);
  if (!got.length) return;
  const now = Date.now();
  store.update("meta", (m) => { m.achievements ??= {}; for (const a of got) m.achievements[a.id] ??= now; });
  if (!announce) return;
  toast(got.length === 1 ? `${got[0]!.icon} Achievement unlocked: ${got[0]!.title}` : `🏆 ${got.length} achievements unlocked: ${got.map((a) => a.title).join(", ")}`, "good", 4500);
  sound("level");
}
awardAchievements(false);
let achTimer = 0;
store.subscribe((a) => {
  if (a !== "progress" && a !== "stats" && a !== "settings") return;
  clearTimeout(achTimer);
  achTimer = window.setTimeout(() => awardAchievements(true), 700);
});


if (!store.persistent) {
  mount(document.getElementById("notice")!, h("div", { class: "notice-bar", role: "status" }, "Your browser is blocking local storage, so progress will not be saved after you close this tab."));
}

window.addEventListener("hashchange", () => { void render().then(highlightNav); });
document.addEventListener("routechange", highlightNav);
void render().then(highlightNav);


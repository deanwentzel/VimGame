// Bootstrap: theme, router, global hotkeys, header.

import { applyTheme, store, settings } from "./app";
import { route, render, currentPath, go } from "./router";
import { installHotkeys, onHotkey } from "./hotkeys";
import { h, mount, button } from "./ui/dom";
import { openCheatsheetOverlay } from "./pages/cheatsheet-overlay";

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
document.getElementById("menu-btn")?.addEventListener("click", openMenu);
document.getElementById("cs-btn")?.addEventListener("click", () => openCheatsheetOverlay());

if (!store.persistent) {
  mount(document.getElementById("notice")!, h("div", { class: "notice-bar", role: "status" }, "Your browser is blocking local storage, so progress will not be saved after you close this tab."));
}

window.addEventListener("hashchange", () => { void render().then(highlightNav); });
document.addEventListener("routechange", highlightNav);
void render().then(highlightNav);


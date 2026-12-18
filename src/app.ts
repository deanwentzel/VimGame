// Shared app context: the store, settings helpers, theme application.

import { Store } from "./store";
import type { Settings } from "./types";
import { resolveTheme } from "./data/themes";

export const store = new Store();

export const settings = (): Settings => store.data.settings;

export function setSetting<K extends keyof Settings>(key: K, value: Settings[K]): void {
  store.update("settings", (s) => { s[key] = value; });
}

const darkQuery = typeof matchMedia === "function" ? matchMedia("(prefers-color-scheme: dark)") : null;

export function applyTheme(): void {
  const s = settings();
  const theme = resolveTheme(s.theme, darkQuery?.matches ?? true);
  const root = document.documentElement;
  for (const [k, v] of Object.entries(theme.vars)) root.style.setProperty(k, v);
  root.dataset["theme"] = theme.id;
  root.style.colorScheme = theme.dark ? "dark" : "light";
  root.classList.toggle("theme-light", !theme.dark);
  root.style.setProperty("--ui-font-size", `${s.uiFontSize}px`);
  root.style.setProperty("--editor-font-size", `${s.editorFontSize}px`);
  root.style.setProperty("--editor-line-height", String(s.lineHeight));
  if (s.fontFamily && s.fontFamily !== "default") root.style.setProperty("--mono", `"VimGame Icons", ${s.fontFamily}`);
  else root.style.removeProperty("--mono");
  const reduced = s.reducedMotion || (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches);
  root.classList.toggle("reduced-motion", reduced);
}

darkQuery?.addEventListener?.("change", applyTheme);

export function reducedMotion(): boolean {
  return document.documentElement.classList.contains("reduced-motion");
}

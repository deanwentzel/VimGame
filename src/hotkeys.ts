// App-level hotkeys (spec §2, §4): Alt+m menu, Alt+r reset task, Alt+c cheat sheet, matched on
// event.code so they work on any layout. `?` opens the cheat sheet only outside text inputs.

import { isTextInput } from "./ui/dom";

type Handler = () => void;
const handlers: Record<string, Handler[]> = {};

export function onHotkey(name: "menu" | "reset" | "cheatsheet" | "help", fn: Handler): () => void {
  (handlers[name] ??= []).push(fn);
  return () => { handlers[name] = (handlers[name] ?? []).filter((f) => f !== fn); };
}

function fire(name: string): boolean {
  const list = handlers[name];
  if (!list?.length) return false;
  list[list.length - 1]!();
  return true;
}

export function installHotkeys(): void {
  document.addEventListener("keydown", (e) => {
    if (e.altKey && !e.ctrlKey && !e.metaKey) {
      const name = e.code === "KeyM" ? "menu" : e.code === "KeyR" ? "reset" : e.code === "KeyC" ? "cheatsheet" : null;
      if (name && fire(name)) { e.preventDefault(); e.stopPropagation(); }
      return;
    }
    if (e.key === "?" && !e.ctrlKey && !e.metaKey && !e.altKey && !isTextInput(e.target)) {
      if (fire("cheatsheet")) e.preventDefault();
    }
  }, true);
}

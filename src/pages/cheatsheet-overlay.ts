// Compact cheat sheet overlay (spec §13): ?, Alt+C, or the header button.

import { h, modal } from "../ui/dom";
import { cheatsheetView } from "./cheatsheet-view";

let open: (() => void) | null = null;

export function openCheatsheetOverlay(): void {
  if (open) { open(); return; }
  const prevFocus = document.activeElement as HTMLElement | null;
  const v = cheatsheetView({ compact: true, onNavigate: () => close() });
  const close = modal("Cheat sheet", h("div", null, v.el, h("p", { class: "dim", style: "margin-top:0.8rem" }, h("a", { href: "#/cheatsheet" }, "Open the full cheat sheet"))), {
    wide: true,
    onClose: () => { open = null; v.destroy(); prevFocus?.focus?.(); },
  });
  open = close;
  setTimeout(() => v.focusSearch(), 20);
}

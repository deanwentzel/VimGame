// Register rules (Vim): which register an operation writes to.

import type { Register, RegType, VimState } from "../types";

export function isValidRegister(r: string): boolean {
  return /^[a-zA-Z0-9"\-_/.:+*]$/.test(r);
}

/**
 * Write yanked/deleted text.
 * - "_ black hole: nothing is stored.
 * - Named a-z sets the register (A-Z appends) and the unnamed register.
 * - Yank without a register: "0 and "".
 * - Delete: "1 (shifting "1.."8 down) when linewise, multi-line or a "big" motion; small
 *   deletes without a register go to "-. The unnamed register always gets the text.
 */
export function writeRegister(state: VimState, reg: string | null, text: string[], type: RegType, kind: "yank" | "delete", bigDelete = false): void {
  if (reg === "_") return;
  const value: Register = { text: [...text], type };
  const regs = state.registers;
  if (reg && /^[A-Z]$/.test(reg)) {
    const low = reg.toLowerCase();
    const old = regs[low];
    if (old) {
      if (old.type === "line" || type === "line") {
        value.text = old.type === "line" ? [...old.text, ...text] : [...old.text, ...text];
        value.type = "line";
      } else {
        const t = [...old.text];
        t[t.length - 1] = (t[t.length - 1] ?? "") + (text[0] ?? "");
        value.text = [...t, ...text.slice(1)];
      }
    }
    regs[low] = value;
    regs['"'] = { text: [...value.text], type: value.type };
    return;
  }
  if (reg && /^[a-z]$/.test(reg)) {
    regs[reg] = value;
  }
  if (kind === "yank") {
    if (!reg || reg === '"') regs["0"] = value;
  } else {
    const multi = type === "line" || text.length > 1 || bigDelete;
    if (multi) {
      for (let i = 9; i > 1; i--) {
        const prev = regs[String(i - 1)];
        if (prev) regs[String(i)] = prev; else delete regs[String(i)];
      }
      regs["1"] = value;
    } else if (!reg || reg === '"') {
      regs["-"] = value;
    }
  }
  regs['"'] = { text: [...value.text], type: value.type };
}

export function readRegister(state: VimState, reg: string | null): Register | null {
  const r = (reg ?? '"').toLowerCase();
  if (r === "_") return null;
  if (r === "/") return state.lastSearch ? { text: [state.lastSearch.pattern], type: "char" } : null;
  return state.registers[r] ?? null;
}

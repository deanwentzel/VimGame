// Keystroke counting rule (spec §7.4), pure and testable.
//
// Every key press the user makes counts once: each typed character in insert mode, <Esc>, each
// part of a command (counts, register names, operators, motions), <CR> on the command line.
// Not counted: modifier-only presses (never produce a token), and blocked keys (arrows, Home/End,
// PageUp/PageDown) when arrows are not allowed, because those are rejected before reaching the
// editor. Auto-inserted closers cost nothing: they are not key presses.

export const BLOCKED_KEYS = new Set(["<Up>", "<Down>", "<Left>", "<Right>", "<Home>", "<End>", "<PageUp>", "<PageDown>"]);

export function isBlockedKey(token: string, allowArrows: boolean): boolean {
  return !allowArrows && BLOCKED_KEYS.has(token);
}

export function countKeystrokes(tokens: string[], allowArrows = false): number {
  let n = 0;
  for (const t of tokens) if (!isBlockedKey(t, allowArrows)) n++;
  return n;
}

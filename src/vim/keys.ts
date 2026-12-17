// Key tokens use Vim notation: single characters as themselves, specials as <Esc>, <CR>, <BS>,
// <Tab>, <C-r>, <S-h> (not used: "H" is just "H"), <Space> is normalised to " ".

const SPECIAL = new Set([
  "Esc", "CR", "BS", "Tab", "Del", "Up", "Down", "Left", "Right", "Home", "End",
  "PageUp", "PageDown", "lt", "Bar", "Bslash", "Space", "Nop",
]);

/** Split "ci\"world<Esc>" into ["c","i","\"","w",...,"<Esc>"]. "<lt>" is a literal "<". */
export function tokenize(keys: string): string[] {
  const out: string[] = [];
  let i = 0;
  while (i < keys.length) {
    const ch = keys[i]!;
    if (ch === "<") {
      const close = keys.indexOf(">", i + 1);
      if (close > i + 1) {
        const inner = keys.slice(i + 1, close);
        const norm = normalizeSpecial(inner);
        if (norm !== null) {
          out.push(norm);
          i = close + 1;
          continue;
        }
      }
    }
    out.push(ch);
    i += 1;
  }
  return out;
}

function normalizeSpecial(inner: string): string | null {
  if (inner === "lt") return "<";
  if (inner === "Space" || inner === "space") return " ";
  if (inner === "Bar") return "|";
  if (inner === "Bslash") return "\\";
  if (inner === "Enter" || inner === "Return" || inner === "cr") return "<CR>";
  if (inner === "esc") return "<Esc>";
  if (inner === "bs") return "<BS>";
  if (SPECIAL.has(inner)) return `<${inner}>`;
  const m = /^([CSAMD])-(.+)$/i.exec(inner);
  if (m) {
    const mod = m[1]!.toUpperCase();
    let key = m[2]!;
    if (key.length === 1) {
      if (mod === "C") key = key.toLowerCase();
      if (mod === "S") return key.toUpperCase();
      return `<${mod}-${key}>`;
    }
    const sub = normalizeSpecial(key);
    if (sub && sub.startsWith("<")) return `<${mod}-${sub.slice(1, -1)}>`;
  }
  return null;
}

/** Render tokens back to a display string ("ci\"world<Esc>"). */
export function untokenize(tokens: string[]): string {
  return tokens.map((t) => (t === " " ? "<Space>" : t === "<" ? "<lt>" : t)).join("");
}

/** Number of key presses in a key string. */
export function keyCount(keys: string): number {
  return tokenize(keys).length;
}

export interface KeyLike {
  key: string; ctrlKey: boolean; altKey: boolean; metaKey: boolean; shiftKey: boolean; code?: string;
}

const MODIFIER_KEYS = new Set(["Shift", "Control", "Alt", "Meta", "AltGraph", "CapsLock", "OS", "Fn", "Dead", "Process", "Unidentified"]);

/** Convert a KeyboardEvent-like object to a token, or null for keys to ignore (modifiers, dead keys). */
export function eventToToken(e: KeyLike): string | null {
  const k = e.key;
  if (MODIFIER_KEYS.has(k)) return null;
  if (e.metaKey) return null; // Cmd shortcuts belong to the browser
  const named: Record<string, string> = {
    Escape: "<Esc>", Enter: "<CR>", Backspace: "<BS>", Tab: "<Tab>", Delete: "<Del>",
    ArrowUp: "<Up>", ArrowDown: "<Down>", ArrowLeft: "<Left>", ArrowRight: "<Right>",
    Home: "<Home>", End: "<End>", PageUp: "<PageUp>", PageDown: "<PageDown>",
  };
  if (e.ctrlKey && !e.altKey) {
    if (k === "[") return "<Esc>";
    if (k === "^" || k === "6") return "<C-^>";
    if (k === "/" || k === "_") return "<C-/>";
    if (named[k]) return `<C-${named[k]!.slice(1, -1)}>`;
    if (k.length === 1) return `<C-${k.toLowerCase()}>`;
    return null;
  }
  if (named[k]) {
    if (e.shiftKey && k === "Tab") return "<S-Tab>";
    return named[k]!;
  }
  if (k.length === 1) return k; // includes " " and shifted characters
  return null;
}

export function isPrintable(token: string): boolean {
  return token.length === 1;
}

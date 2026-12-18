// Text generation for typing tests (spec §8.1, §8.1a, §8.7). Pure functions with an injected RNG.

import type { CodeLang, CodePreset, CodeText, Stats } from "../types";
import { CODE_LINES, CODE_SNIPPETS } from "../data/texts/code";
import { COMMON_WORDS, PROGRAMMING_WORDS, SENTENCES } from "../data/texts/words";
import { type Rng, pick, shuffle } from "../rng";
import { weakBigrams, weakKeys } from "./stats";

export type NamingStyle = "camel" | "pascal" | "snake" | "screaming" | "kebab";
export const NAMING_STYLES: NamingStyle[] = ["camel", "pascal", "snake", "screaming", "kebab"];

const VERBS = ["get", "set", "is", "has", "load", "save", "fetch", "update", "create", "delete", "find", "parse", "render", "handle", "validate", "format", "build", "reset", "to", "on"];

export function styleName(words: string[], style: NamingStyle): string {
  const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);
  switch (style) {
    case "camel": return words.map((w, i) => (i ? cap(w) : w)).join("");
    case "pascal": return words.map(cap).join("");
    case "snake": return words.join("_");
    case "screaming": return words.join("_").toUpperCase();
    case "kebab": return words.join("-");
  }
}

/** A realistic identifier like getUserById, MAX_RETRY_COUNT, is_valid_token, user-profile-card. */
export function identifier(rng: Rng, style?: NamingStyle): string {
  const s = style ?? pick(rng, NAMING_STYLES);
  const n = 2 + Math.floor(rng() * 2);
  const words: string[] = [];
  if (s === "camel" || s === "snake") words.push(pick(rng, VERBS));
  while (words.length < n) {
    const w = pick(rng, PROGRAMMING_WORDS);
    if (!words.includes(w)) words.push(w);
  }
  return styleName(words, s);
}

export function identifierLine(rng: Rng, count = 6): string {
  return Array.from({ length: count }, () => identifier(rng)).join(" ");
}

export interface ProseOpts { punctuation: boolean; numbers: boolean; capitals: boolean }

const PUNCT_AFTER = [",", ".", ";", ":", "!", "?"];

/** Common words with optional punctuation/numbers/capitals. */
export function wordText(rng: Rng, count: number, o: ProseOpts, list: readonly string[] = COMMON_WORDS.slice(0, 400)): string {
  const out: string[] = [];
  let capNext = o.capitals;
  for (let i = 0; i < count; i++) {
    let w = o.numbers && rng() < 0.1 ? String(Math.floor(rng() * (rng() < 0.5 ? 100 : 10000))) : pick(rng, list);
    if (capNext && /^[a-z]/.test(w)) w = w[0]!.toUpperCase() + w.slice(1);
    capNext = false;
    if (o.punctuation && i < count - 1 && rng() < 0.15) {
      const p = pick(rng, PUNCT_AFTER);
      w += p;
      if (o.capitals && ".!?".includes(p)) capNext = true;
    }
    out.push(w);
  }
  let s = out.join(" ");
  if (o.punctuation) s += ".";
  return s;
}

export function sentenceText(rng: Rng, minWords: number, o: ProseOpts): string {
  const out: string[] = [];
  let n = 0;
  for (const s of shuffle(rng, [...SENTENCES])) {
    let t = s;
    if (!o.punctuation) t = t.replace(/[^\p{L}\p{N}\s']/gu, "");
    if (!o.capitals) t = t.toLowerCase();
    if (!o.numbers) t = t.replace(/\d+/g, "").replace(/\s+/g, " ").trim();
    out.push(t);
    n += t.split(" ").length;
    if (n >= minWords) break;
  }
  return out.join(" ");
}

export function numbersText(rng: Rng, count: number): string {
  const parts = ["%", "+", "-", "*", "/", "=", "(", ")", "#", "$", "@", "&", ":", ".", ","];
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    const r = rng();
    if (r < 0.5) out.push(String(Math.floor(rng() * 10 ** (1 + Math.floor(rng() * 4)))));
    else if (r < 0.7) out.push(`${Math.floor(rng() * 100)}.${Math.floor(rng() * 100)}`);
    else if (r < 0.85) out.push(`(${Math.floor(rng() * 50)} ${pick(rng, ["+", "-", "*", "/"])} ${Math.floor(rng() * 50)})`);
    else out.push(pick(rng, parts) + Math.floor(rng() * 1000));
  }
  return out.join(" ");
}

export interface CodeOpts { preset: CodePreset; languages: CodeLang[]; multiLine: boolean }

export function codePool(o: CodeOpts): CodeText[] {
  const langs = new Set(o.languages.length ? o.languages : undefined);
  const base = o.multiLine || o.preset === "snippets" ? CODE_SNIPPETS : CODE_LINES;
  let pool = base.filter((c) => (!langs.size || langs.has(c.lang)) && c.presets.includes(o.preset));
  if (!pool.length) pool = base.filter((c) => c.presets.includes(o.preset));
  if (!pool.length) pool = base;
  return pool;
}

/** A queue of code passages; naming preset mixes in generated identifiers. */
export function codeTexts(rng: Rng, o: CodeOpts, count: number): string[] {
  return codeItems(rng, o, count).map((c) => c.text);
}

/** Like codeTexts, but keeps each passage's language (for syntax colours). Same RNG sequence. */
export function codeItems(rng: Rng, o: CodeOpts, count: number): { text: string; lang?: CodeLang }[] {
  const pool = shuffle(rng, [...codePool(o)]);
  const out: { text: string; lang?: CodeLang }[] = [];
  for (let i = 0; i < count; i++) {
    if (o.preset === "naming" && !o.multiLine && i % 3 === 2) out.push({ text: identifierLine(rng) });
    else { const c = pool[i % pool.length]!; out.push({ text: c.text, lang: c.lang }); }
  }
  return out;
}

const SYMBOL_CLUSTERS = ["(){};", "=> {}", "[]", "__init__", "${}", "{ }", "();", "[0]", "!==", "===", "&&", "||", "?.", "??", "->", "::", "<>", "</>", "\"\"", "''", "``", "#{}", "$()", "%s", "\\n", "/* */", "//", "#!", "@@", "~/", "./", "../", "|>", "+=", "-=", "**", "<=", ">=", "<-", "{{ }}", "[[ ]]"];
const CODE_TOKENS = ["foo()", "arr[i]", "obj.key", "{ a: 1 }", "x => x * 2", "if (a) {", "});", "#include", "$HOME", "def f():", "end", "local x = {}", "a ~= b", "s:gsub()", "user_id", "MAX_LEN", "ctx?.user", "a ?? b", "i++", "--flag", "-rf", "2>&1", "&& cd ..", "'%Y-%m-%d'", "<div>", "</a>", "@media", ":root", "!important", "SELECT *", "WHERE id = $1"];

/** Short rhythmic symbol bursts, weighted toward the user's weakest symbols (spec §8.1a). */
export function symbolDrill(rng: Rng, count: number, stats?: Stats): string {
  const weak = stats ? weakKeys(stats, 8).map((k) => k.key).filter((k) => /[^\p{L}\p{N}\s]/u.test(k)) : [];
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    const r = rng();
    if (weak.length && r < 0.35) {
      const k = pick(rng, weak);
      const c = SYMBOL_CLUSTERS.filter((s) => s.includes(k));
      out.push(c.length ? pick(rng, c) : k.repeat(2));
    } else if (r < 0.7) out.push(pick(rng, SYMBOL_CLUSTERS));
    else out.push(pick(rng, CODE_TOKENS));
  }
  return out.join(" ");
}

/** Weak-pair text: ~50% words containing weak bigrams, ~50% normal words (spec §8.7). */
export function weakPairText(rng: Rng, count: number, stats: Stats): string {
  const weak = weakBigrams(stats, 8).map((b) => b.bg).filter((b) => /^[a-z]{2}$/i.test(b));
  if (!weak.length) return wordText(rng, count, { punctuation: false, numbers: false, capitals: false });
  const words = [...COMMON_WORDS, ...PROGRAMMING_WORDS];
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    if (rng() < 0.5) {
      const bg = pick(rng, weak).toLowerCase();
      const hits = words.filter((w) => w.includes(bg));
      if (hits.length) out.push(pick(rng, hits));
      else out.push(syntheticFor(rng, bg));
    } else out.push(pick(rng, COMMON_WORDS.slice(0, 300)));
  }
  return out.join(" ");
}

function syntheticFor(rng: Rng, bg: string): string {
  const [a, b] = [bg[0]!, bg[1]!];
  return pick(rng, [a + b + a, b + a + b, a + b + b, "e" + a + b, a + b + "e"]);
}

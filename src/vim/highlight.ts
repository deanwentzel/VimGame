// Syntax highlighting for the editor, the LazyVim workspace and code typing tests.
//
// Small hand-written tokenizers, one pass per line with a little state carried between lines
// (block comments, multi-line strings, an open HTML tag, CSS brace depth, Markdown code fences).
// The output is one CSS class per UTF-16 index ("" = plain), which the renderers merge with their
// own classes (cursor, selection, search). Colours come from the theme's --syn-* variables.

import type { CodeLang } from "../types";

/** Token classes. Each maps to a .s-* CSS rule. */
export type Tok = "" | "s-kw" | "s-str" | "s-com" | "s-num" | "s-const" | "s-fn" | "s-type" | "s-op" | "s-punc" | "s-prop" | "s-tag" | "s-attr" | "s-var" | "s-head";

/** Languages the highlighter knows: the typing-test languages plus a few file kinds. */
export type SynLang = CodeLang | "generic" | "commit" | "conf";

interface State {
  /** Inside a block comment or multi-line string: the text that closes it, and its class. */
  until?: { close: string; tok: Tok };
  /** HTML: inside a tag that continues on the next line. */
  inTag?: boolean;
  /** CSS: brace depth (0 = selectors, >0 = declarations). */
  depth?: number;
  /** Markdown: inside a ``` fence. */
  fence?: boolean;
}

// ── language specs for the generic tokenizer ──

interface Spec {
  keywords: Set<string>;
  constants: Set<string>;
  types?: Set<string>;
  /** Line comment openers. "#" also needs a space or the line start before it (so `$#` is safe). */
  line: string[];
  /** Block comments and multi-line strings: [open, close, class]. Longest first. */
  blocks: [string, string, Tok][];
  quotes: string;
  /** Capitalised identifiers are types (JS/TS/Java/C#). */
  capsAreTypes?: boolean;
  /** `$name`, `${name}` are variables (shell). */
  dollarVars?: boolean;
  /** Keywords match case-insensitively (SQL). */
  noCase?: boolean;
  /** Python string prefixes: f"", r"", b"". */
  strPrefixes?: Set<string>;
  /** `-x` / `--flag` after a space are flags (shell). */
  flags?: boolean;
  /** `key:` at the start of a line or after { or , is a property (JS/TS object literals). */
  objectKeys?: boolean;
}

const words = (s: string) => new Set(s.split(/\s+/).filter(Boolean));

const JS_KW = "async await break case catch class const continue debugger default delete do else export extends finally for from function if import in instanceof let new of return static super switch throw try typeof var void while with yield get set as";
const JS_CONST = "true false null undefined this NaN Infinity";

const SPECS: Record<string, Spec> = {
  js: { keywords: words(JS_KW), constants: words(JS_CONST), line: ["//"], blocks: [["/*", "*/", "s-com"], ["`", "`", "s-str"]], quotes: "\"'", capsAreTypes: true, objectKeys: true },
  ts: {
    keywords: words(JS_KW + " interface type enum implements private public protected readonly declare namespace abstract keyof infer is satisfies"),
    constants: words(JS_CONST), types: words("string number boolean any unknown never void object bigint symbol"),
    line: ["//"], blocks: [["/*", "*/", "s-com"], ["`", "`", "s-str"]], quotes: "\"'", capsAreTypes: true, objectKeys: true,
  },
  python: {
    keywords: words("and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case"),
    constants: words("True False None self cls"), types: words("int str float bool list dict set tuple bytes object"),
    line: ["#"], blocks: [["\"\"\"", "\"\"\"", "s-str"], ["'''", "'''", "s-str"]], quotes: "\"'", capsAreTypes: true,
    strPrefixes: words("f r b u rb br fr rf F R B U"),
  },
  lua: {
    keywords: words("and break do else elseif end for function goto if in local not or repeat return then until while"),
    constants: words("true false nil self"),
    line: ["--"], blocks: [["--[[", "]]", "s-com"], ["[[", "]]", "s-str"]], quotes: "\"'",
  },
  bash: {
    keywords: words("if then else elif fi for while until do done case esac in function return local export readonly declare unset shift exit break continue select time"),
    constants: words("true false"), types: words("echo cd ls grep sed awk cat printf read source set test mkdir rm cp mv chmod git npm node curl"),
    line: ["#"], blocks: [], quotes: "\"'", dollarVars: true, flags: true,
  },
  csharp: {
    keywords: words("abstract as async await base break case catch class const continue default delegate do else enum event explicit extern finally fixed for foreach get goto if implicit in init interface internal is lock namespace new operator out override params private protected public readonly record ref return sealed set sizeof stackalloc static struct switch throw try typeof unchecked unsafe using var virtual void volatile when where while yield"),
    constants: words("true false null this"), types: words("int string bool double float decimal long short byte char object dynamic"),
    line: ["//"], blocks: [["/*", "*/", "s-com"]], quotes: "\"'", capsAreTypes: true,
  },
  java: {
    keywords: words("abstract assert break case catch class const continue default do else enum extends final finally for goto if implements import instanceof interface native new package private protected public record return static strictfp super switch synchronized throw throws transient try var void volatile while yield"),
    constants: words("true false null this"), types: words("int long short byte char boolean double float String"),
    line: ["//"], blocks: [["/*", "*/", "s-com"]], quotes: "\"'", capsAreTypes: true,
  },
  sql: {
    keywords: words("select from where and or not insert into values update set delete create table alter drop index on join left right inner outer full cross group by order having limit offset as distinct union all exists in is like between case when then else end primary key foreign references default returning with begin commit rollback asc desc"),
    constants: words("null true false"), types: words("int integer bigint text varchar char boolean timestamp date serial numeric uuid jsonb count sum avg min max coalesce now"),
    line: ["--"], blocks: [["/*", "*/", "s-com"]], quotes: "'\"", noCase: true,
  },
  conf: { keywords: new Set(), constants: words("true false"), line: ["#"], blocks: [], quotes: "\"'" },
  // Anything that looks like code in a .txt buffer: a little of everything, nothing risky.
  generic: {
    keywords: words("if else elif for while do return function def class const let var local end then import from export new in of try catch finally switch case break continue async await fn pub struct impl use"),
    constants: words("true false null nil None True False undefined this self"),
    line: ["//", "#"], blocks: [["/*", "*/", "s-com"], ["\"\"\"", "\"\"\"", "s-str"]], quotes: "\"'`", capsAreTypes: true,
  },
};

const isId = (c: string | undefined) => !!c && /[\w$]/.test(c);
const isIdStart = (c: string | undefined) => !!c && /[A-Za-z_$@]/.test(c);
const OPS = "=+-*/%<>!&|^~?:";
const PUNC = "(){}[],;.";

function fill(out: Tok[], from: number, to: number, tok: Tok): void {
  for (let i = from; i < to && i < out.length; i++) out[i] = tok;
}

/** Scan a quoted string from `i` (the opening quote). Returns the index after the close. */
function scanQuote(text: string, i: number, q: string): number {
  let j = i + 1;
  while (j < text.length) {
    if (text[j] === "\\") { j += 2; continue; }
    if (text[j] === q) return j + 1;
    j++;
  }
  return text.length;
}

function genericLine(text: string, spec: Spec, st: State): Tok[] {
  const out: Tok[] = new Array(text.length).fill("");
  let i = 0;
  if (st.until) {
    const end = text.indexOf(st.until.close);
    if (end < 0) { fill(out, 0, text.length, st.until.tok); return out; }
    fill(out, 0, end + st.until.close.length, st.until.tok);
    i = end + st.until.close.length;
    st.until = undefined;
  }
  while (i < text.length) {
    const c = text[i]!;
    if (c === " " || c === "\t") { i++; continue; }
    // block comments / multi-line strings
    const blk = spec.blocks.find(([open]) => text.startsWith(open, i));
    if (blk) {
      const [open, close, tok] = blk;
      const end = text.indexOf(close, i + open.length);
      if (end < 0) { fill(out, i, text.length, tok); st.until = { close, tok }; return out; }
      fill(out, i, end + close.length, tok);
      i = end + close.length;
      continue;
    }
    // line comments
    const lc = spec.line.find((o) => text.startsWith(o, i) && (o !== "#" || i === 0 || /\s/.test(text[i - 1]!)));
    if (lc) { fill(out, i, text.length, "s-com"); return out; }
    // strings
    if (spec.quotes.includes(c)) {
      const end = scanQuote(text, i, c);
      fill(out, i, end, "s-str");
      i = end;
      continue;
    }
    // shell variables: $x ${x} $(…) $1 $@
    if (spec.dollarVars && c === "$") {
      let j = i + 1;
      if (text[j] === "{" || text[j] === "(") { const close = text[j] === "{" ? "}" : ")"; const e = text.indexOf(close, j); j = e < 0 ? text.length : e + 1; }
      else if (text[j] && /[@#?*!$0-9]/.test(text[j]!)) j++;
      else while (isId(text[j]) && text[j] !== "$") j++;
      fill(out, i, j, "s-var");
      i = j;
      continue;
    }
    // shell flags: -rf, --force
    if (spec.flags && c === "-" && (i === 0 || text[i - 1] === " ") && /[A-Za-z-]/.test(text[i + 1] ?? "")) {
      let j = i + 1;
      while (j < text.length && /[\w-]/.test(text[j]!)) j++;
      fill(out, i, j, "s-attr");
      i = j;
      continue;
    }
    // numbers
    if (/[0-9]/.test(c) && !isId(text[i - 1])) {
      const m = /^(0x[\da-fA-F_]+|0b[01_]+|\d[\d_]*(\.\d+)?([eE][+-]?\d+)?)[a-zA-Z%]*/.exec(text.slice(i));
      const len = m ? m[0].length : 1;
      fill(out, i, i + len, "s-num");
      i += len;
      continue;
    }
    // identifiers, keywords, decorators
    if (isIdStart(c)) {
      let j = i + 1;
      while (j < text.length && isId(text[j])) j++;
      const word = text.slice(i, j);
      // python string prefixes: f"…"
      if (spec.strPrefixes?.has(word) && j < text.length && spec.quotes.includes(text[j]!)) {
        const q = text[j]!;
        const triple = text.startsWith(q.repeat(3), j);
        if (triple) {
          const end = text.indexOf(q.repeat(3), j + 3);
          if (end < 0) { fill(out, i, text.length, "s-str"); st.until = { close: q.repeat(3), tok: "s-str" }; return out; }
          fill(out, i, end + 3, "s-str"); i = end + 3; continue;
        }
        const end = scanQuote(text, j, q);
        fill(out, i, end, "s-str"); i = end; continue;
      }
      const key = spec.noCase ? word.toLowerCase() : word;
      let k = j;
      while (text[k] === " ") k++;
      // a member access (obj.key, call().x), not a path like ./.env
      const afterDot = text[i - 1] === "." && /[\w)\]]/.test(text[i - 2] ?? "");
      let p = i - 1;
      while (text[p] === " ") p--;
      const isKey = spec.objectKeys && text[k] === ":" && text[k + 1] !== ":" && (p < 0 || text[p] === "{" || text[p] === ",");
      let tok: Tok = "";
      if (c === "@") tok = "s-fn";
      else if (!afterDot && !isKey && spec.keywords.has(key)) tok = "s-kw";
      else if (spec.constants.has(key)) tok = "s-const";
      else if (spec.types?.has(key) && !afterDot) tok = "s-type";
      else if (text[k] === "(") tok = "s-fn";
      else if (isKey || afterDot) tok = /^[A-Z][A-Z0-9_]+$/.test(word) ? "s-const" : "s-prop";
      else if (spec.capsAreTypes && /^[A-Z]\w*[a-z]\w*$/.test(word)) tok = "s-type";
      else if (/^[A-Z][A-Z0-9_]+$/.test(word) && word.length > 1) tok = "s-const";
      fill(out, i, j, tok);
      i = j;
      continue;
    }
    if (OPS.includes(c)) { out[i] = "s-op"; i++; continue; }
    if (PUNC.includes(c)) { out[i] = "s-punc"; i++; continue; }
    i++;
  }
  return out;
}

// ── HTML ──

function htmlLine(text: string, st: State): Tok[] {
  const out: Tok[] = new Array(text.length).fill("");
  let i = 0;
  if (st.until) {
    const end = text.indexOf(st.until.close);
    if (end < 0) { fill(out, 0, text.length, "s-com"); return out; }
    fill(out, 0, end + 3, "s-com"); i = end + 3; st.until = undefined;
  }
  while (i < text.length) {
    if (st.inTag) {
      const c = text[i]!;
      if (c === ">" || text.startsWith("/>", i)) { const l = c === ">" ? 1 : 2; fill(out, i, i + l, "s-punc"); i += l; st.inTag = false; continue; }
      if (c === "\"" || c === "'") { const e = scanQuote(text, i, c); fill(out, i, e, "s-str"); i = e; continue; }
      if (/[\w:@.-]/.test(c)) { let j = i; while (j < text.length && /[\w:@.-]/.test(text[j]!)) j++; fill(out, i, j, "s-attr"); i = j; continue; }
      if (c === "=") out[i] = "s-op";
      i++;
      continue;
    }
    if (text.startsWith("<!--", i)) {
      const end = text.indexOf("-->", i + 4);
      if (end < 0) { fill(out, i, text.length, "s-com"); st.until = { close: "-->", tok: "s-com" }; return out; }
      fill(out, i, end + 3, "s-com"); i = end + 3; continue;
    }
    if (text[i] === "<" && /[A-Za-z!/]/.test(text[i + 1] ?? "")) {
      let j = i + 1;
      if (text[j] === "/" || text[j] === "!") j++;
      fill(out, i, j, "s-punc");
      const s = j;
      while (j < text.length && /[\w-]/.test(text[j]!)) j++;
      fill(out, s, j, "s-tag");
      i = j; st.inTag = true;
      continue;
    }
    if (text[i] === "&") { const m = /^&[#\w]+;/.exec(text.slice(i)); if (m) { fill(out, i, i + m[0].length, "s-const"); i += m[0].length; continue; } }
    i++;
  }
  return out;
}

// ── CSS ──

function cssLine(text: string, st: State): Tok[] {
  const out: Tok[] = new Array(text.length).fill("");
  let i = 0, paren = 0;
  st.depth ??= 0;
  // a line that opens a block is a selector line, even when nested (inside @media)
  const selLine = /\{\s*$/.test(text) && !text.includes(";");
  if (st.until) {
    const end = text.indexOf("*/");
    if (end < 0) { fill(out, 0, text.length, "s-com"); return out; }
    fill(out, 0, end + 2, "s-com"); i = end + 2; st.until = undefined;
  }
  while (i < text.length) {
    const c = text[i]!;
    if (text.startsWith("/*", i)) {
      const end = text.indexOf("*/", i + 2);
      if (end < 0) { fill(out, i, text.length, "s-com"); st.until = { close: "*/", tok: "s-com" }; return out; }
      fill(out, i, end + 2, "s-com"); i = end + 2; continue;
    }
    if (c === "{") { st.depth++; out[i] = "s-punc"; i++; continue; }
    if (c === "}") { st.depth = Math.max(0, st.depth - 1); out[i] = "s-punc"; i++; continue; }
    if (c === "\"" || c === "'") { const e = scanQuote(text, i, c); fill(out, i, e, "s-str"); i = e; continue; }
    if (c === "@") { let j = i + 1; while (/[\w-]/.test(text[j] ?? "")) j++; fill(out, i, j, "s-kw"); i = j; continue; }
    if (c === "!" && text.startsWith("!important", i)) { fill(out, i, i + 10, "s-kw"); i += 10; continue; }
    // declarations: `prop: value;` (also at depth 0 for one-line snippets like `color: red;`)
    const decl = /^(--)?[a-zA-Z-]+(?=\s*:(?!:)[^{]*(;|$))/.exec(text.slice(i));
    if (decl && (i === 0 || /[\s{;]/.test(text[i - 1]!)) && (st.depth > 0 || /;\s*$/.test(text))) {
      fill(out, i, i + decl[0].length, decl[1] ? "s-var" : "s-prop");
      i += decl[0].length;
      // value up to ; or }
      let j = i;
      while (j < text.length && text[j] !== ";" && text[j] !== "}") j++;
      const v = text.slice(i, j);
      const re = /#[\da-fA-F]{3,8}\b|-?\d*\.?\d+(px|rem|em|%|vh|vw|s|ms|fr|deg|ch)?|"[^"]*"|'[^']*'|var\(--[\w-]+\)|[a-z-]+(?=\()|:/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(v))) {
        const t = m[0];
        const tok: Tok = t === ":" ? "s-op" : t[0] === "\"" || t[0] === "'" ? "s-str" : t.startsWith("var(") ? "s-var" : /^[a-z-]+$/.test(t) ? "s-fn" : "s-num";
        fill(out, i + m.index, i + m.index + t.length, tok);
      }
      i = j;
      continue;
    }
    if (c === "(") { paren++; out[i] = "s-punc"; i++; continue; }
    if (c === ")") { paren = Math.max(0, paren - 1); out[i] = "s-punc"; i++; continue; }
    if (paren > 0) {
      // media queries and functions: (max-width: 600px)
      if (/[\d.]/.test(c)) { const m = /^\.?\d[\d.]*(px|rem|em|%|vh|vw|s|ms|deg|ch)?/.exec(text.slice(i)); const l = m ? m[0].length : 1; fill(out, i, i + l, "s-num"); i += l; continue; }
      if (/[a-z-]/.test(c)) { let j = i; while (/[\w-]/.test(text[j] ?? "")) j++; let k = j; while (text[k] === " ") k++; fill(out, i, j, text[k] === ":" ? "s-prop" : ""); i = j; continue; }
      if (c === ":") { out[i] = "s-op"; i++; continue; }
      i++;
      continue;
    }
    if (st.depth === 0 || selLine) {
      // selectors
      if (c === "." || c === "#") { let j = i + 1; while (/[\w-]/.test(text[j] ?? "")) j++; fill(out, i, j, "s-type"); i = j; continue; }
      if (c === ":") { let j = i + 1; if (text[j] === ":") j++; while (/[\w-]/.test(text[j] ?? "")) j++; fill(out, i, j, "s-kw"); i = j; continue; }
      if (/[a-z]/.test(c) && !isId(text[i - 1])) { let j = i; while (/[\w-]/.test(text[j] ?? "")) j++; fill(out, i, j, "s-tag"); i = j; continue; }
    }
    if (PUNC.includes(c)) out[i] = "s-punc";
    i++;
  }
  return out;
}

// ── JSON ──

function jsonLine(text: string): Tok[] {
  const out: Tok[] = new Array(text.length).fill("");
  let i = 0;
  while (i < text.length) {
    const c = text[i]!;
    if (c === "\"") {
      const e = scanQuote(text, i, c);
      let k = e;
      while (text[k] === " ") k++;
      fill(out, i, e, text[k] === ":" ? "s-prop" : "s-str");
      i = e;
      continue;
    }
    if (/[-0-9]/.test(c)) { const m = /^-?\d+(\.\d+)?([eE][+-]?\d+)?/.exec(text.slice(i)); if (m) { fill(out, i, i + m[0].length, "s-num"); i += m[0].length; continue; } }
    const w = /^(true|false|null)\b/.exec(text.slice(i));
    if (w) { fill(out, i, i + w[0].length, "s-const"); i += w[0].length; continue; }
    if ("{}[],:".includes(c)) out[i] = "s-punc";
    i++;
  }
  return out;
}

// ── Markdown ──

function markdownLine(text: string, st: State): Tok[] {
  const out: Tok[] = new Array(text.length).fill("");
  if (/^\s*```/.test(text)) { fill(out, 0, text.length, "s-punc"); st.fence = !st.fence; return out; }
  if (st.fence) { fill(out, 0, text.length, "s-str"); return out; }
  if (/^#{1,6}\s/.test(text)) { fill(out, 0, text.length, "s-head"); return out; }
  if (/^\s*>/.test(text)) { fill(out, 0, text.length, "s-com"); return out; }
  const list = /^(\s*)([-*+]|\d+\.)\s/.exec(text);
  if (list) fill(out, list[1]!.length, list[1]!.length + list[2]!.length, "s-op");
  const marks: [RegExp, (m: RegExpExecArray, at: number) => void][] = [
    [/`[^`]+`/g, (m, at) => fill(out, at, at + m[0].length, "s-str")],
    [/\*\*[^*]+\*\*|__[^_]+__/g, (m, at) => fill(out, at, at + m[0].length, "s-kw")],
    [/\[([^\]]+)\]\(([^)]+)\)/g, (m, at) => { fill(out, at, at + m[1]!.length + 2, "s-fn"); fill(out, at + m[1]!.length + 2, at + m[0].length, "s-str"); }],
  ];
  for (const [re, apply] of marks) {
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) if (out[m.index] === "" || out[m.index] === "s-op") apply(m, m.index);
  }
  return out;
}

// ── git commit message ──

function commitLine(text: string, n: number): Tok[] {
  const out: Tok[] = new Array(text.length).fill("");
  if (text.startsWith("#")) fill(out, 0, text.length, "s-com");
  else if (n === 0) fill(out, 0, Math.min(text.length, 50), "s-head");
  return out;
}

/** Token classes for every line of a buffer. */
export function highlightLines(lines: readonly string[], lang: SynLang): Tok[][] {
  const st: State = {};
  const spec = SPECS[lang];
  return lines.map((text, n) => {
    switch (lang) {
      case "html": return htmlLine(text, st);
      case "css": return cssLine(text, st);
      case "json": return jsonLine(text);
      case "markdown": return markdownLine(text, st);
      case "commit": return commitLine(text, n);
      default: return genericLine(text, spec ?? SPECS["generic"]!, st);
    }
  });
}

const BY_EXT: Record<string, SynLang> = {
  js: "js", mjs: "js", cjs: "js", jsx: "js", ts: "ts", tsx: "ts", mts: "ts", py: "python", lua: "lua",
  sh: "bash", bash: "bash", zsh: "bash", cs: "csharp", java: "java", json: "json", html: "html", htm: "html",
  css: "css", sql: "sql", md: "markdown", toml: "conf", yaml: "conf", yml: "conf", ini: "conf", conf: "conf",
};

/** Does this text look like code (rather than prose)? Used for .txt buffers. */
export function looksLikeCode(lines: readonly string[]): boolean {
  const t = lines.join("\n");
  return /[;{}]|=>|[=!]==?|&&|\|\||\w\(|^\s*(def|let|const|var|function|local|return|import|class|if|for|while)\b|\s=\s/m.test(t);
}

/** The highlighting language for a file, or null for plain text. */
export function langForFile(filename: string, lines: readonly string[]): SynLang | null {
  const base = filename.split("/").pop() ?? filename;
  if (base === "COMMIT_EDITMSG") return "commit";
  if (base === ".gitignore" || base === ".env" || base.startsWith(".env.")) return "conf";
  const dot = base.lastIndexOf(".");
  const ext = dot >= 0 ? base.slice(dot + 1).toLowerCase() : "";
  const known = BY_EXT[ext];
  if (known) return known;
  return looksLikeCode(lines) ? "generic" : null;
}

/** Classes per character (code point) of `text`, for the typing box, which counts code points. */
export function highlightCodePoints(text: string, lang: SynLang | undefined): Tok[] {
  const lines = text.split("\n");
  const per = highlightLines(lines, lang ?? "generic");
  const out: Tok[] = [];
  lines.forEach((line, n) => {
    const cls = per[n]!;
    let idx = 0;
    for (const ch of line) { out.push(cls[idx] ?? ""); idx += ch.length; }
    if (n < lines.length - 1) out.push("");
  });
  return out;
}

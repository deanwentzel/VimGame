import { test } from "node:test";
import assert from "node:assert/strict";
import { createState, feedKeys } from "../src/vim/engine";
import { defaultOptions } from "../src/vim/profile";
import { parseMarked } from "../src/data/tasks/dsl";

function run(start: string, keys: string, profile: "lazyvim" | "neovim" = "lazyvim"): string {
  const p = parseMarked(start);
  const st = createState(p.text, { ...defaultOptions(profile), profile, autopairs: false }, p.cursor ?? [0, 0]);
  feedKeys(st, keys);
  return st.lines.join("\n");
}

const CASES: [string, string, string, string][] = [
  ["argument: middle", "f(a, ¤b, c)", "daa", "f(a, c)"],
  ["argument: last takes the comma before it", "f(a, b, ¤c)", "daa", "f(a, b)"],
  ["argument: first", "f(¤a, b, c)", "daa", "f(b, c)"],
  ["argument: only one", "f(¤a)", "daa", "f()"],
  ["argument: inner keeps commas", "f(a, ¤b, c)", "dia", "f(a, , c)"],
  ["argument: nested call is one argument", "f(a, ¤g(x, y), z)", "ciaQ<Esc>", "f(a, Q, z)"],
  ["argument: inside the nested call", "f(a, g(¤x, y), z)", "daa", "f(a, g(y), z)"],
  ["argument: commas in strings don't split", "¤log(\"a, b\", c)", "daa", "log(c)"],
  ["argument: list items, from before the bracket", "¤xs = [1, 2, 3]", "cia9<Esc>", "xs = [9, 2, 3]"],
  ["argument: multi-line", "call(\n  ¤one,\n  two,\n)", "daa", "call(\n  two,\n)"],
  ["argument: dot repeats", "f(¤a, b, c)", "daa.", "f(c)"],
  ["brackets: ci( from before the parens", "¤call(x)", "ci(y<Esc>", "call(y)"],
  ["brackets: di{ finds the next block", "¤const o = { a: 1 };", "di{", "const o = {};"],
  ["any quote: next string", "¤a = 'x' + \"y\"", "ciqZ<Esc>", "a = 'Z' + \"y\""],
  ["any quote: the one around the cursor", "a = 'x' + \"¤yy\"", "diq", "a = 'x' + \"\""],
  ["any quote: aq takes the quotes", "say(`¤hi`)", "daq", "say()"],
  ["any bracket: innermost", "[1, (¤2), 3]", "dib", "[1, (), 3]"],
  ["any bracket: outer", "[¤1, (2), 3]", "dib", "[]"],
  ["any bracket: ab", "x = (¤a + b) * 2", "dab", "x =  * 2"],
  ["function call: au", "¤x = max(a, b) + 1", "dau", "x =  + 1"],
  ["function call: iu", "¤x = max(a, b) + 1", "ciuz<Esc>", "x = max(z) + 1"],
  ["function call: dotted name", "¤console.log(1)", "dau", ""],
  ["function call: U stops at the dot", "¤console.log(1)", "daU", "console."],
  ["buffer: ag", "a\n¤b\nc", "dag", ""],
  ["buffer: ig skips blank edges", "\n¤a\nb\n\n", "dig", "\n\n"],
  ["digits", "¤port = 8080", "cid9000<Esc>", "port = 9000"],
  ["camelCase part", "get¤UserName", "cieAccount<Esc>", "getAccountName"],
  ["snake_case part", "max_¤size", "die", "max_"],
  ["acronym part", "¤HTTPServer", "die", "Server"],
];

for (const [name, start, keys, want] of CASES) {
  test(`mini.ai ${name}`, () => assert.equal(run(start, keys), want));
}

test("mini.ai objects don't exist in the plain Neovim profile, and its brackets don't look ahead", () => {
  assert.equal(run("f(a, ¤b)", "daa", "neovim"), "f(a, b)");
  assert.equal(run("¤call(x)", "ci(y<Esc>", "neovim"), "call(x)");
  assert.equal(run("¤call(x)", "dib", "neovim"), "call(x)");
});

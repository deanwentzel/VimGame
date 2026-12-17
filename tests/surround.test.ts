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
  ["add quotes around a word", "say ¤hello", "gsaiw\"", "say \"hello\""],
  ["add parens, no spaces with )", "¤x + 1", "gsa$)", "(x + 1)"],
  ["add parens with spaces with (", "¤x", "gsaiw(", "( x )"],
  ["add brackets with a count motion", "¤a b c", "gsa2e]", "[a b c]"],
  ["add any other character", "make it ¤bold", "gsaiw*", "make it *bold*"],
  ["add in Visual mode", "¤abc", "vlgsa'", "'ab'c"],
  ["add on a linewise motion", "¤a\nb", "gsaj}", "{a\nb}"],
  ["delete quotes", "say \"¤hi\"", "gsd\"", "say hi"],
  ["delete parens", "f(¤x)", "gsd)", "fx"],
  ["delete parens and inner spaces with (", "f( ¤x )", "gsd(", "fx"],
  ["delete the innermost", "[(¤a)]", "gsd]", "(a)"],
  ["delete looks ahead on the line", "¤x = \"y\"", "gsd\"", "x = y"],
  ["delete any quote with q", "¤msg = 'hi'", "gsdq", "msg = hi"],
  ["replace quotes", "'¤hi'", "gsr'\"", "\"hi\""],
  ["replace parens with brackets", "f(¤a, b)", "gsr)]", "f[a, b]"],
  ["replace with spaced braces", "(¤a)", "gsr){", "{ a }"],
  ["dot repeats an add", "¤one two", "gsaiw\"W.", "\"one\" \"two\""],
  ["dot repeats a delete", "\"¤a\" \"b\"", "gsd\"w.", "a b"],
  ["undo", "¤a", "gsaiw)u", "a"],
  ["nothing to delete rings the bell", "¤abc", "gsd)", "abc"],
];

for (const [name, start, keys, want] of CASES) test(`surround: ${name}`, () => assert.equal(run(start, keys), want));

test("surround keys aren't mapped in the plain Neovim profile", () => {
  assert.equal(run("say \"¤hi\"", "gsd\"", "neovim"), "say \"hi\"");
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { createState, feedKeys } from "../src/vim/engine";
import { defaultOptions } from "../src/vim/profile";
import { parseMarked } from "../src/data/tasks/dsl";

function state(start: string) {
  const p = parseMarked(start);
  return createState(p.text, { ...defaultOptions("lazyvim"), profile: "lazyvim", autopairs: false }, p.cursor ?? [0, 0]);
}
const run = (start: string, keys: string) => { const st = state(start); feedKeys(st, keys); return st.lines.join("\n"); };

test("macro: record and replay", () => {
  assert.equal(run("¤a\nb\nc", "qaA;<Esc>jq@a@a"), "a;\nb;\nc;");
});
test("macro: register holds the keys, without the closing q", () => {
  const st = state("¤x");
  feedKeys(st, "qaA!<Esc>q");
  assert.equal(st.registers.a?.text.join(""), "A!<Esc>");
  assert.equal(st.recording, null);
});
test("macro: count and @@", () => {
  assert.equal(run("¤1\n2\n3\n4\n5", "qqI- <Esc>jq3@q"), "- 1\n- 2\n- 3\n- 4\n5");
  assert.equal(run("¤1\n2\n3", "qqI- <Esc>jq@q@@"), "- 1\n- 2\n- 3");
});
test("macro: a failing motion stops the rest of the run (so a big count is safe)", () => {
  assert.equal(run("¤a\nb\nc", "qwA.<Esc>jq99@w"), "a.\nb.\nc.");
});
test("macro: recursive macro runs to the end of the file", () => {
  assert.equal(run("¤x\nx\nx\nx", "qzqqzr-j@zq@z"), "-\n-\n-\n-");
});
test("macro: uppercase register appends", () => {
  const st = state("¤ab");
  feedKeys(st, "qax<Esc>qqAx<Esc>q");
  assert.equal(st.registers.a?.text.join(""), "x<Esc>x<Esc>");
});
test("macro: keys with < and spaces survive the round trip", () => {
  assert.equal(run("¤a\nb", "qmA <lt>br><Esc>jq@m"), "a <br>\nb <br>");
});
test("macro: insert-mode text with a new line", () => {
  assert.equal(run("¤a\nb", "qnoX<Esc>jq@n"), "a\nX\nb\nX");
});
test("macro: undo after a macro undoes its last change", () => {
  assert.equal(run("¤a\nb", "qax<Esc>jq@au"), "\nb");
});
test("macro: errors for empty registers", () => {
  const st = state("¤a");
  feedKeys(st, "@k");
  assert.match(st.message, /E35/);
  feedKeys(st, "@@");
  assert.equal(st.lines.join(""), "a");
});

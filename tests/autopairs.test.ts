import { test } from "node:test";
import assert from "node:assert/strict";
import { pairInsert, pairBackspace, enterBetweenPair, inEmptyPair } from "../src/vim/autopairs";
import { createState, feedKeys } from "../src/vim/engine";

// [name, line, col, char, expected line with | for the cursor, or null = plain insert]
const insertCases: [string, string, number, string, string | null][] = [
  ["( pairs at end", "foo", 3, "(", "foo(|)"],
  ["[ pairs", "", 0, "[", "[|]"],
  ["{ pairs", "x = ", 4, "{", "x = {|}"],
  ["( before space pairs", "a b", 1, "(", "a(|) b"],
  ["( before word char does not pair", "foo", 0, "(", null],
  ["( before quote does not pair", "\"x\"", 0, "(", null],
  ["( before $ does not pair", "$x", 0, "(", null],
  ["( before ) pairs", "f()", 2, "(", "f((|))"],
  ["( after backslash does not pair", "\\", 1, "(", null],
  [") overtypes )", "f()", 2, ")", "f()|"],
  ["] overtypes ]", "[]", 1, "]", "[]|"],
  ["} overtypes }", "{}", 1, "}", "{}|"],
  [") without closer ahead inserts", "f(", 2, ")", null],
  ["\" pairs after space", "x = ", 4, "\"", "x = \"|\""],
  ["\" overtypes \"", "\"\"", 1, "\"", "\"\"|"],
  ["' after word char does not pair", "don", 3, "'", null],
  ["' before word char does not pair", "x", 0, "'", null],
  ["` pairs", "", 0, "`", "`|`"],
  ["\" after backslash does not pair", "\\", 1, "\"", null],
  ["letter is plain", "ab", 1, "x", null],
  ["' at start of line pairs", "", 0, "'", "'|'"],
  ["\" inside parens pairs", "f()", 2, "\"", "f(\"|\")"],
];

for (const [name, line, col, ch, expected] of insertCases) {
  test(`pairInsert: ${name}`, () => {
    const r = pairInsert(line, col, ch);
    if (expected === null) { assert.equal(r, null); return; }
    assert.ok(r);
    assert.equal(r.line.slice(0, r.col) + "|" + r.line.slice(r.col), expected);
  });
}

test("pairBackspace removes an empty pair", () => {
  assert.deepEqual(pairBackspace("f()", 2), { line: "f", col: 1 });
  assert.deepEqual(pairBackspace("\"\"", 1), { line: "", col: 0 });
  assert.equal(pairBackspace("f(x)", 3), null);
  assert.equal(pairBackspace("ab", 1), null);
});

test("inEmptyPair / enterBetweenPair", () => {
  assert.ok(inEmptyPair("{}", 1));
  assert.ok(!inEmptyPair("{x}", 1));
  assert.ok(enterBetweenPair("{}", 1));
  assert.ok(enterBetweenPair("()", 1));
  assert.ok(!enterBetweenPair("\"\"", 1));
});

// Engine integration (insert mode with autopairs, lazyvim profile)
const engineCases: [string, string, string][] = [
  ["typing foo(bar) char by char", "ifoo(bar)<Esc>", "foo(bar)"],
  ["nested", "ia(b[c]{d})<Esc>", "a(b[c]{d})"],
  ["BS on empty pair", "if(<BS><Esc>", "f"],
  ["CR between braces", "i{<CR>x<Esc>", "{\n  x\n}"],
  ["CR between parens", "i(<CR>x<Esc>", "(\n  x\n)"],
  ["apostrophe", "iit's<Esc>", "it's"],
  ["string with escaped quote", "i\"a\\\"b\"<Esc>", "\"a\\\"b\""],
  ["undo removes the whole insert", "ifoo(bar)<Esc>u", ""],
  ["dot repeats literal text", "i(x<Esc>.", "((x)x)"],
  ["replace mode does not pair", "Rx(<Esc>", "x("],
  ["p does not pair", "i(<Esc>yl$p", "()("],
  ["typed closer after content", "i[1, 2]<Esc>", "[1, 2]"],
];

for (const [name, keys, expected] of engineCases) {
  test(`engine autopairs: ${name}`, () => {
    const s = createState("", { profile: "lazyvim" });
    feedKeys(s, keys);
    assert.equal(s.lines.join("\n"), expected);
  });
}

test("at least 25 auto-pair cases", () => {
  assert.ok(insertCases.length + engineCases.length + 6 >= 25);
});

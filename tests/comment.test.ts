import { test } from "node:test";
import assert from "node:assert/strict";
import { createState, feedKeys } from "../src/vim/engine";
import { defaultOptions } from "../src/vim/profile";
import { parseMarked } from "../src/data/tasks/dsl";

function run(start: string, keys: string, file = "app.js"): { text: string; reg: string } {
  const p = parseMarked(start);
  const st = createState(p.text, { ...defaultOptions("lazyvim"), profile: "lazyvim" }, p.cursor ?? [0, 0], file);
  feedKeys(st, "yiw"); // something in the unnamed register, to check gc doesn't touch it
  feedKeys(st, keys);
  return { text: st.lines.join("\n"), reg: st.registers['"']?.text.join("\n") ?? "" };
}

const CASES: [string, string, string, string, string?][] = [
  ["gcc comments the line", "¤let a = 1;", "gcc", "// let a = 1;"],
  ["gcc again uncomments", "¤let a = 1;", "gccgcc", "let a = 1;"],
  ["gcc uncomments without a space too", "¤//let a = 1;", "gcc", "let a = 1;"],
  ["count", "¤a\nb\nc", "2gcc", "// a\n// b\nc"],
  ["gc with motion", "¤a\nb\nc", "gcj", "// a\n// b\nc"],
  ["gcip, aligned at the smallest indent, blank lines kept", "if (x) {\n  ¤one();\n    two();\n}", "gcip", "// if (x) {\n//   one();\n//     two();\n// }"],
  ["indented block keeps its indent", "fn() {\n  ¤a();\n  b();\n}", "gcj", "fn() {\n  // a();\n  // b();\n}"],
  ["mixed: comments all", "¤// a\nb", "gcj", "// // a\n// b"],
  ["all commented: uncomments", "¤// a\n// b", "gcj", "a\nb"],
  ["visual", "¤a\nb\nc", "Vjgc", "// a\n// b\nc"],
  ["dot repeats", "¤a\nb\nc", "gccj.", "// a\n// b\nc"],
  ["undo", "¤a\nb", "gcju", "a\nb"],
  ["python uses #", "¤x = 1", "gcc", "# x = 1", "main.py"],
  ["lua uses --", "¤vim.opt.number = true", "gcc", "-- vim.opt.number = true", "init.lua"],
  ["html wraps", "¤<p>hi</p>", "gcc", "<!-- <p>hi</p> -->", "index.html"],
  ["html unwraps", "¤<!-- <p>hi</p> -->", "gcc", "<p>hi</p>", "index.html"],
];

for (const [name, start, keys, want, file] of CASES) {
  test(`comment: ${name}`, () => assert.equal(run(start, keys, file).text, want));
}

test("comment: gc doesn't change the unnamed register", () => {
  assert.equal(run("¤word here", "gcc").reg, "word");
});

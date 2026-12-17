import { test } from "node:test";
import assert from "node:assert/strict";
import { makeBlock } from "../src/games/objdrop";
import { createState, feedKeys } from "../src/vim/engine";
import { defaultOptions } from "../src/vim/profile";
import { mulberry32 } from "../src/rng";

const OPS = ["di(", "da(", "di[", "da[", "di{", "di\"", "da\"", "di'", "dit", "dat", "ci\"ok<Esc>", "ci(x<Esc>"];

test("object drop: every block type changes the line, keeps its TODO and is solvable from the line start", () => {
  const rng = mulberry32(11);
  for (const op of OPS) for (let i = 0; i < 5; i++) {
    const b = makeBlock(rng, [op]);
    assert.notEqual(b.expect, b.text, `${op}: ${b.text}`);
    assert.match(b.expect, /\/\/ TODO: /, `${op} keeps the comment`);
    const inner = b.text.slice(b.hl[0], b.hl[1] + 1);
    assert.ok(inner.length > 0 && !b.expect.slice(0, b.expect.indexOf("//")).includes(inner), `${op} removes "${inner}"`);
    // A player route: jump into the highlighted part with f, then the text object.
    const st = createState(b.text, { ...defaultOptions("lazyvim"), profile: "lazyvim", autopairs: true }, [0, 0]);
    st.cursor.col = b.hl[0];
    feedKeys(st, op);
    assert.equal(st.lines[0], b.expect, `${op} from inside, autopairs on`);
  }
});

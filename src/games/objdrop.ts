// Object Drop: code lines drop in from the top. Each one carries a "// TODO" saying what to do
// (empty the parens, delete the string, empty the tag…). Do it with a text object (di( da" cit …)
// and the line clears. Wrong edits are rolled back. Too many lines and the stack overflows.

import { h, keycaps } from "../ui/dom";
import { settings } from "../app";
import { gameLoop, pausable, shake, DIFF_SPEED, type GameCtx } from "./common";
import { mulberry32, pick, type Rng } from "../rng";
import { Editor } from "../vim/render";
import { createState, feedKeys } from "../vim/engine";
import { defaultOptions } from "../vim/profile";
import { sound } from "../ui/sound";
import { COMMON_WORDS } from "../data/texts/words";
import type { VimState } from "../types";

export interface Block { text: string; expect: string; op: string; hl: [number, number] }

interface Template { op: string; todo: string; open: string; close: string; make: (inner: string, rng: Rng) => [string, string] }
// make() returns the code before and after the inner part (pair characters included).
const word = (rng: Rng) => pick(rng, COMMON_WORDS.filter((w) => w.length >= 3 && w.length <= 7 && /^[a-z]+$/.test(w)));
const TEMPLATES: Template[] = [
  { op: "di(", todo: "empty the parens", open: "(", close: ")", make: (_, rng) => [`${pick(rng, ["print", "log", "send", "save", "draw"])}(`, ");"] },
  { op: "da(", todo: "delete the parens and their contents", open: "(", close: ")", make: (_, rng) => [`call${pick(rng, ["Now", "Back", "Home"])}(`, ")"] },
  { op: "di[", todo: "empty the brackets", open: "[", close: "]", make: (_, rng) => [`const ${word(rng)}s = [`, "];"] },
  { op: "da[", todo: "delete the brackets and their contents", open: "[", close: "]", make: (_, rng) => [`total = row[`, "]"] },
  { op: "di{", todo: "empty the braces", open: "{", close: "}", make: (_, rng) => [`const ${word(rng)} = {`, "};"] },
  { op: "di\"", todo: "empty the string", open: "\"", close: "\"", make: (_, rng) => [`title = "`, "\";"] },
  { op: "da\"", todo: "delete the string and its quotes", open: "\"", close: "\"", make: () => ["say(\"", "\")"] },
  { op: "di'", todo: "empty the string", open: "'", close: "'", make: (_, rng) => [`${word(rng)} = '`, "'"] },
  { op: "dit", todo: "empty the tag", open: ">", close: "<", make: () => ["<b>", "</b>"] },
  { op: "dat", todo: "delete the whole tag", open: "<", close: ">", make: () => ["x = <em>", "</em>;"] },
  { op: "ci\"ok<Esc>", todo: "change the string to ok", open: "\"", close: "\"", make: () => ["status = \"", "\";"] },
  { op: "ci(x<Esc>", todo: "change the args to x", open: "(", close: ")", make: (_, rng) => [`${pick(rng, ["max", "min", "sum"])}(`, ")"] },
];

const opts = () => ({ ...defaultOptions("lazyvim"), profile: "lazyvim" as const, autopairs: false });

/** Build one block. The expected text comes from running the real engine, so it always matches. */
export function makeBlock(rng: Rng, ops?: string[]): Block {
  const pool = ops ? TEMPLATES.filter((t) => ops.includes(t.op)) : TEMPLATES;
  const t = pick(rng, pool);
  const inner = t.op.endsWith("t") || t.op === "dat" ? word(rng) : Array.from({ length: 1 + Math.floor(rng() * 3) }, () => word(rng)).join(t.open === "(" || t.open === "[" ? ", " : " ");
  const [pre, post] = t.make(inner, rng);
  const code = pre + inner + post;
  const text = `${code}  // TODO: ${t.todo}`;
  const innerStart = pre.length, innerEnd = pre.length + inner.length - 1;
  const st = createState(text, opts(), [0, innerStart]);
  feedKeys(st, t.op);
  return { text, expect: st.lines[0]!, op: t.op, hl: [innerStart, innerEnd] };
}

export const LIMIT = 12;

export function objDrop(ctx: GameCtx): () => void {
  const rng = mulberry32(Date.now() % 1e9);
  const speed = DIFF_SPEED[ctx.difficulty];
  let blocks: Block[] = [makeBlock(rng), makeBlock(rng), makeBlock(rng)];
  const st: VimState = createState(blocks.map((b) => b.text).join("\n"), { ...opts(), autopairs: settings().autopairs }, [blocks.length - 1, 0], "drop.ts");
  let stable = { lines: [...st.lines], cursor: { ...st.cursor } };
  let score = 0, cleared = 0, mistakes = 0, combo = 0, bestCombo = 0, level = 1, timer = 4, elapsed = 0, over = false;

  const hud = h("div", { class: "game-hud" });
  const meter = h("div", { class: "fall-bar overflow-meter" }, h("div"));
  const ed = new Editor(st, {
    rows: LIMIT, keyOverlay: settings().keyOverlay, allowArrows: settings().allowArrows, label: "Object Drop buffer",
    marks: () => blocks.flatMap((b, i) => (st.lines[i] === b.text ? Array.from({ length: b.hl[1] - b.hl[0] + 1 }, (_, k) => ({ line: i, col: b.hl[0] + k, cls: "drop-inner" })) : [])),
    beforeKey: (t) => {
      if (over || loop.paused()) return false;
      if (ed.state.mode === "normal" && !ed.state.keybuf.length && (t === "u" || t === "<C-r>" || t === "U")) { ed.flash("No undo here: wrong edits roll back by themselves"); return false; }
    },
    onKey: () => check(),
  });
  const help = h("p", { class: "dim", style: "margin:0.4rem 0.6rem" }, "Text objects: ", keycaps("i("), " ", keycaps("a("), " ", keycaps("i["), " ", keycaps("i{"), " ",
    keycaps("i\""), " ", keycaps("a\""), " ", keycaps("it"), " ", keycaps("at"), " after ", keycaps("d"), " or ", keycaps("c"),
    ". The cursor can be anywhere on the line: LazyVim's text objects use the next pair when you're not inside one.");
  const area = h("div", { class: "game-area" }, hud, meter, h("div", { style: "padding:0.6rem" }, ed.el), help);

  const setLines = (lines: string[], cursor: { line: number; col: number }) => {
    const s = ed.state;
    s.lines = lines.length ? lines : [""];
    s.cursor = { line: Math.max(0, Math.min(cursor.line, s.lines.length - 1)), col: 0 };
    s.cursor.col = Math.max(0, Math.min(cursor.col, Math.max(0, s.lines[s.cursor.line]!.length - 1)));
    s.desiredCol = s.cursor.col;
    s.undoStack = []; s.redoStack = [];
    stable = { lines: [...s.lines], cursor: { ...s.cursor } };
    ed.render();
  };

  const check = () => {
    const s = ed.state;
    if (s.mode !== "normal" || s.keybuf.length || s.commandType) return;
    if (s.lines.length !== blocks.length) { reject("Line edits don't count here: use a text object"); return; }
    const done: number[] = [];
    for (let i = 0; i < blocks.length; i++) {
      const line = s.lines[i]!;
      if (line === blocks[i]!.expect) done.push(i);
      else if (line !== blocks[i]!.text) { reject("Not quite: the line was put back. Read its TODO."); return; }
    }
    if (!done.length) { stable = { lines: [...s.lines], cursor: { ...s.cursor } }; return; }
    combo += done.length; bestCombo = Math.max(bestCombo, combo);
    cleared += done.length;
    score += done.length * 50 * level * (combo >= 5 ? 2 : 1);
    sound(combo >= 5 ? "combo" : "hit");
    if (cleared % 8 === 0) { level++; sound("level"); }
    const cur = { ...s.cursor };
    const keep = blocks.map((_, i) => i).filter((i) => !done.includes(i));
    cur.line -= done.filter((i) => i < cur.line).length;
    blocks = keep.map((i) => blocks[i]!);
    const lines = keep.map((i) => s.lines[i]!);
    if (!blocks.length) { blocks = [makeBlock(rng)]; lines.push(blocks[0]!.text); score += 100 * level; ed.flash("Stack cleared! +bonus"); }
    setLines(lines, cur);
  };
  const reject = (why: string) => {
    mistakes++; combo = 0;
    sound("error"); shake(area);
    setLines([...stable.lines], stable.cursor);
    ed.flash(why);
  };
  const drop = () => {
    const s = ed.state;
    if (s.mode !== "normal" || s.keybuf.length || s.commandType) { timer = 0.4; return; }
    const b = makeBlock(rng);
    blocks.unshift(b);
    setLines([b.text, ...s.lines], { line: s.cursor.line + 1, col: s.cursor.col });
    if (blocks.length > LIMIT) { over = true; finish(); }
  };
  const update = (dt: number) => {
    if (over) return;
    elapsed += dt;
    timer -= dt;
    if (timer <= 0) { drop(); timer = Math.max(2.5, 9 - level * 0.6) / speed; }
  };
  const render = () => {
    const fill = Math.min(1, blocks.length / LIMIT);
    const inner = meter.firstChild as HTMLElement;
    inner.style.width = `${fill * 100}%`;
    inner.style.background = fill > 0.75 ? "var(--error)" : "var(--accent)";
    hud.replaceChildren(h("span", null, `level ${level}`), h("span", null, `score ${score}`), h("span", null, `${blocks.length}/${LIMIT} lines`),
      h("span", null, `${cleared} cleared`), h("span", null, combo >= 3 ? `combo ${combo}` : ""), pause.el);
  };
  const finish = () => {
    loop.stop();
    ctx.end(score, cleared + mistakes ? (cleared / (cleared + mistakes)) * 100 : 0,
      h("p", null, `The stack overflowed. ${cleared} lines cleared, best combo ${bestCombo}, level ${level}, ${Math.floor(elapsed)} s.`));
  };
  const loop = gameLoop(update, render);
  const pause = pausable(area, loop, () => ed.focus());
  ctx.root.replaceChildren(area);
  setTimeout(() => ed.focus(), 20);
  return pause.cleanup;
}

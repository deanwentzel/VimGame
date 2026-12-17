// Table-driven engine tests. "|" in `before`/`after` marks the cursor (placed before the char under it).
// Profile "neovim" = `nvim -u NONE` behaviour (checkable with headless nvim); "lazyvim" = LazyVim overrides.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createState, feedKeys } from "../src/vim/engine";
import type { Profile, VimEvent, VimOptions } from "../src/types";

interface Extra {
  regs?: Record<string, string>;
  msg?: string | RegExp;
  mode?: string;
  events?: string[];
  modified?: boolean;
  opts?: Partial<VimOptions>;
  noCursor?: boolean;
}
type Case = [name: string, profile: Profile, before: string, keys: string, after: string, extra?: Extra];

function parse(s: string): { text: string; cursor: [number, number] } {
  const lines = s.split("\n");
  for (let l = 0; l < lines.length; l++) {
    const c = lines[l]!.indexOf("|");
    if (c >= 0) {
      lines[l] = lines[l]!.slice(0, c) + lines[l]!.slice(c + 1);
      return { text: lines.join("\n"), cursor: [l, c] };
    }
  }
  return { text: s, cursor: [0, 0] };
}

function show(text: string, cursor: { line: number; col: number }): string {
  const lines = text.split("\n");
  const l = lines[cursor.line] ?? "";
  lines[cursor.line] = l.slice(0, cursor.col) + "|" + l.slice(cursor.col);
  return lines.join("\n");
}

const N: Profile = "neovim";
const L: Profile = "lazyvim";

const cases: Case[] = [
  // ── basic motions
  ["h", N, "ab|c", "h", "a|bc"],
  ["2l", N, "|abc", "2l", "ab|c"],
  ["l at end stays", N, "ab|c", "l", "ab|c"],
  ["j/k keep desired column", N, "abc|d\nxy\nabcdef", "jj", "abcd\nxy\nabc|def"],
  ["5j stops at last line", N, "|a\nb\nc", "5j", "a\nb\n|c"],
  ["k fails on first line", N, "a|b", "k", "a|b"],
  ["w", N, "|foo bar", "w", "foo |bar"],
  ["w stops at punctuation", N, "|foo.bar baz", "w", "foo|.bar baz"],
  ["ww", N, "|foo.bar baz", "ww", "foo.|bar baz"],
  ["W skips punctuation", N, "|foo.bar baz", "W", "foo.bar |baz"],
  ["w across lines", N, "foo |bar\nbaz", "w", "foo bar\n|baz"],
  ["w on last word goes to end", N, "foo |bar", "w", "foo ba|r"],
  ["w stops on empty line", N, "|foo\n\nbar", "w", "foo\n|\nbar"],
  ["w from punctuation", N, "|..foo", "w", "..|foo"],
  ["b", N, "foo ba|r", "b", "foo |bar"],
  ["bb", N, "foo ba|r", "bb", "|foo bar"],
  ["b across lines", N, "foo\n|bar", "b", "|foo\nbar"],
  ["B", N, "a foo.ba|r", "B", "a |foo.bar"],
  ["e", N, "|foo bar", "e", "fo|o bar"],
  ["ee", N, "|foo bar", "ee", "foo ba|r"],
  ["e from end of word", N, "fo|o bar", "e", "foo ba|r"],
  ["e on punctuation", N, "|a.b", "e", "a|.b"],
  ["E", N, "|a.b c", "E", "a.|b c"],
  ["ge", N, "foo ba|r", "ge", "fo|o bar"],
  ["0", N, "  fo|o bar", "0", "|  foo bar"],
  ["^", N, "  foo b|ar", "^", "  |foo bar"],
  ["$", N, "  fo|o bar", "$", "  foo ba|r"],
  ["2$", N, "|ab\ncd", "2$", "ab\nc|d"],
  ["g_", N, "foo b|ar  ", "g_", "foo ba|r  "],
  ["gg keeps column (nostartofline)", N, "abc\nd\nab|c", "gg", "ab|c\nd\nabc"],
  ["G keeps column", N, "ab|c\nd\nxyz", "G", "abc\nd\nxy|z"],
  ["3G", N, "|a\nb\nc\nd", "3G", "a\nb\n|c\nd"],
  ["fc", N, "|abcabc", "fc", "ab|cabc"],
  ["2fc", N, "|abcabc", "2fc", "abcab|c"],
  ["fc ;", N, "|abcabc", "fc;", "abcab|c"],
  ["fc ; ,", N, "|abcabc", "fc;,", "ab|cabc"],
  ["tc", N, "|abcabc", "tc", "a|bcabc"],
  ["tc ; does not get stuck", N, "|abcabc", "tc;", "abca|bc"],
  ["Fa", N, "abc|abc", "Fa", "|abcabc"],
  ["Tb", N, "abcab|c", "Ta", "abca|bc"],
  ["f fails", N, "|abc", "fz", "|abc"],
  ["%", N, "|(a [b] c)", "%", "(a [b] c|)"],
  ["% back", N, "(a [b] c|)", "%", "|(a [b] c)"],
  ["% searches forward on line", N, "x |= foo(bar)", "%", "x = foo(bar|)"],
  ["% across lines", N, "|{\n  x\n}", "%", "{\n  x\n|}"],
  ["}", N, "|a\nb\n\nc\nd", "}", "a\nb\n|\nc\nd"],
  ["}} to end", N, "|a\nb\n\nc\nd", "}}", "a\nb\n\nc\n|d"],
  ["{", N, "a\nb\n\nc\n|d", "{", "a\nb\n|\nc\nd"],
  ["H M L (neovim)", N, "a\nb\n|c\nd\ne", "H", "|a\nb\nc\nd\ne"],
  ["L (neovim)", N, "a\nb\n|c\nd\ne", "L", "a\nb\nc\nd\n|e"],
  ["M", N, "|a\nb\nc\nd\ne", "M", "a\nb\n|c\nd\ne"],
  ["+", N, "|a\n  b", "+", "a\n  |b"],
  ["-", N, "a\n  |b", "-", "|a\n  b"],
  ["<C-d> moves half page", N, "|1\n2\n3\n4\n5\n6", "<C-d>", "1\n2\n3\n4\n5\n|6"],

  // ── delete
  ["dw", N, "|foo bar", "dw", "|bar", { regs: { '"': "foo ", "-": "foo " } }],
  ["dw last word on line", N, "foo |bar", "dw", "foo| "],
  ["dw does not join lines", N, "foo |bar\nbaz", "dw", "foo| \nbaz"],
  ["dw only word on line", N, "|foo\nbar", "dw", "|\nbar"],
  ["d2w", N, "|a b c", "d2w", "|c"],
  ["2dw", N, "|a b c", "2dw", "|c"],
  ["2d3w multiplies counts", N, "|a b c d e f g h", "2d3w", "|g h"],
  ["d2w across lines", N, "|a\nb c", "d2w", "|c"],
  ["de", N, "|foo bar", "de", "| bar"],
  ["db", N, "foo |bar", "db", "|bar"],
  ["D", N, "fo|o bar", "D", "f|o"],
  ["d$", N, "fo|o bar", "d$", "f|o"],
  ["d0", N, "foo b|ar", "d0", "|ar"],
  ["d^", N, "  foo b|ar", "d^", "  |ar"],
  ["dd", N, "a\n|b\nc", "dd", "a\n|c", { regs: { '"': "b\n", "1": "b\n" } }],
  ["dd last line", N, "a\nb\n|c", "dd", "a\n|b"],
  ["3dd", N, "a\n|b\nc\nd\ne", "3dd", "a\n|e", { msg: "3 fewer lines" }],
  ["dd keeps column", N, "abcd\nab|cd\nxyzw", "dd", "abcd\nxy|zw"],
  ["2dd on last line fails", N, "a\n|b", "2dd", "a\n|b"],
  ["5dd clamps", N, "a\n|b\nc", "5dd", "|a"],
  ["dd only line", N, "|a", "dd", "|", { msg: "--No lines in buffer--" }],
  ["dj", N, "|a\nb\nc", "dj", "|c"],
  ["dk", N, "a\n|b\nc", "dk", "|c"],
  ["dG", N, "a\n|b\nc", "dG", "|a"],
  ["dgg", N, "a\nb\n|c", "dgg", "|"],
  ["d} is linewise from col 0", N, "|a\nb\n\nc", "d}", "|\nc"],
  ["d} from middle is charwise", N, "a|b\nc\n\nd", "d}", "|a\n\nd"],
  ["dfx", N, "|abcxdef", "dfx", "|def"],
  ["dtx", N, "|abcxdef", "dtx", "|xdef"],
  ["d%", N, "foo|(a(b)c) x", "d%", "foo| x"],
  ["dl at end", N, "ab|c", "dl", "a|b"],
  ["dh", N, "ab|c", "dh", "a|c"],
  ["x", N, "|abc", "x", "|bc", { regs: { "-": "a" } }],
  ["3x", N, "|abcd", "3x", "|d"],
  ["x at end", N, "ab|c", "x", "a|b"],
  ["X", N, "ab|c", "X", "a|c"],
  ["X at start fails", N, "|abc", "X", "|abc"],
  ["x on empty line", N, "|", "x", "|"],
  ["d/pattern", N, "|abc def", "d/def<CR>", "|def"],
  ["invalid d z", N, "|abc", "dz", "|abc"],
  ["d<Esc> cancels", N, "|abc", "d<Esc>x", "|bc"],

  // ── change
  ["cw acts like ce", N, "|foo bar", "cwxy<Esc>", "x|y bar"],
  ["cw on blanks", N, "foo|  bar", "cwX<Esc>", "foo|Xbar"],
  ["cw on last word", N, "foo |bar\nbaz", "cwX<Esc>", "foo |X\nbaz"],
  ["2cw", N, "|a b c", "2cwX<Esc>", "|X c"],
  ["ce", N, "|foo bar", "ceX<Esc>", "|X bar"],
  ["cc keeps indent", N, "  fo|o\nbar", "ccX<Esc>", "  |X\nbar"],
  ["C", N, "fo|o bar", "CX<Esc>", "fo|X"],
  ["c$", N, "fo|o bar", "c$X<Esc>", "fo|X"],
  ["cb", N, "foo |bar", "cbX<Esc>", "|Xbar"],
  ["s (neovim)", N, "|abc", "sX<Esc>", "|Xbc"],
  ["S (neovim)", N, "  |abc", "SX<Esc>", "  |X"],
  ["cl", L, "|abc", "clX<Esc>", "|Xbc"],

  // ── text objects
  ["ci\" from before the quotes", L, "const |greeting = \"hello\";", "ci\"world<Esc>", "const greeting = \"worl|d\";"],
  ["ci\" inside", N, "say \"he|llo\" now", "ci\"X<Esc>", "say \"|X\" now"],
  ["da\" takes trailing space", N, "say \"he|llo\" now", "da\"", "say |now"],
  ["di'", N, "a '|b' c", "di'", "a '|' c"],
  ["ci( ", N, "foo(a, |b)", "ci(x<Esc>", "foo(|x)"],
  ["di( on the paren", N, "foo|(a b)", "di(", "foo(|)"],
  ["dib", N, "foo(a |b)", "dib", "foo(|)"],
  ["da(", N, "foo(a|b) c", "da(", "foo| c"],
  ["di( nested", N, "f(a, g(|b), c)", "di(", "f(a, g(|), c)"],
  ["2di(", N, "f(a, g(|b), c)", "2di(", "f(|)"],
  ["di) same as di(", N, "f(a|b)", "di)", "f(|)"],
  ["di( fails outside", N, "|ab (c)", "di(", "|ab (c)"],
  ["di{ multiline is linewise", N, "if (x) {\n  |foo();\n  bar();\n}", "di{", "if (x) {\n|}"],
  ["ci{ multiline", N, "if (x) {\n  |foo();\n}", "ci{X<Esc>", "if (x) {\n  |X\n}"],
  ["da{", N, "x = {|a: 1};", "da{", "x = |;"],
  ["diB", N, "{a |b}", "diB", "{|}"],
  ["di[", N, "a[1, |2]", "di[", "a[|]"],
  ["di<", N, "<di|v>", "di<", "<|>"],
  ["dit", N, "<a>he|llo</a>", "dit", "<a>|</a>"],
  ["dat", N, "x <b>y|z</b> w", "dat", "x | w"],
  ["cit nested", N, "<p><b>t|ext</b></p>", "citX<Esc>", "<p><b>|X</b></p>"],
  ["2dit", N, "<p>a<b>t|ext</b>c</p>", "2dit", "<p>|</p>"],
  ["dip", N, "a\n|b\n\nc", "dip", "|\nc"],
  ["dap", N, "a\n|b\n\nc", "dap", "|c"],
  ["dap last paragraph takes blank lines before", N, "a\n\n|b\nc", "dap", "|a"],
  ["yi( moves cursor to start", N, "f(a|bc)", "yi(", "f(|abc)", { regs: { '"': "abc" } }],
  ["ciw", N, "foo b|ar baz", "ciwX<Esc>", "foo |X baz"],
  ["ciw at start", N, "|foo bar", "ciwX<Esc>", "|X bar"],
  ["ciw on punctuation", N, "foo|.bar", "ciwX<Esc>", "foo|Xbar"],
  ["diw", N, "foo b|ar baz", "diw", "foo | baz"],
  ["diw on whitespace", N, "foo|  bar", "diw", "foo|bar"],
  ["daw", N, "foo b|ar baz", "daw", "foo |baz"],
  ["daw last word takes leading space", N, "foo b|ar", "daw", "fo|o"],
  ["caw", N, "foo |bar baz", "cawX<Esc>", "foo |Xbaz"],
  ["d2aw", N, "|a b c", "d2aw", "|c"],
  ["diW", N, "a foo.b|ar c", "diW", "a | c"],
  ["daW", N, "a foo.b|ar c", "daW", "a |c"],

  // ── yank and put
  ["yiwP", N, "|foo bar", "yiwP", "fo|ofoo bar"],
  ["yyp", N, "|a\nb", "yyp", "a\n|a\nb"],
  ["yyP", N, "a\n|b", "yyP", "a\n|b\nb"],
  ["yy2P", N, "|a", "yy2P", "|a\na\na"],
  ["yw keeps cursor", N, "foo |bar baz", "yw", "foo |bar baz", { regs: { '"': "bar ", "0": "bar " } }],
  ["yb moves cursor", N, "foo |bar", "yb", "|foo bar", { regs: { '"': "foo " } }],
  ["Y is y$", N, "a|bc", "Yp", "abb|cc"],
  ["ylp", N, "|abc", "ylp", "a|abc"],
  ["yl3p", N, "|ab", "yl3p", "aaa|ab"],
  ["ddp swaps lines", N, "|a\nb", "ddp", "b\n|a"],
  ["xp swaps chars", N, "|ab", "xp", "b|a"],
  ["yj is linewise", N, "|a\nb\nc", "yjGp", "a\nb\nc\n|a\nb"],
  ["named register", N, "|foo bar", "\"ayiww\"aP", "foo fo|obar"],
  ["append register", N, "|foo bar", "\"ayiww\"Ayiw$\"ap", "foo barfooba|r"],
  ["register 0 survives delete", N, "|foo\nbar", "yyjdd\"0p", "foo\n|foo"],
  ["black hole register", N, "|foo\nbar", "yyj\"_ddp", "foo\n|foo"],
  ["numbered registers shift", N, "|a\nb\nc", "dddd", "|c", { regs: { "1": "b\n", "2": "a\n" } }],
  ["\"2p", N, "|a\nb\nc", "dddd\"2p", "c\n|a"],
  ["p from empty register", N, "|a", "p", "|a", { msg: /E353/ }],
  ["P charwise multi-line", N, "|ab\ncd", "vjyGP", "ab\n|ab\nccd"],
  ["gp moves after paste", N, "|a\nb", "yygpx", "a\na\n|"],

  // ── undo / redo
  ["u after x", N, "|abc", "xu", "|abc"],
  ["u after insert session", N, "|abc", "ifoo<Esc>u", "|abc"],
  ["Ctrl-r", N, "|abc", "xu<C-r>", "|bc"],
  ["u after dd", N, "a\n|b\nc", "ddu", "a\n|b\nc"],
  ["u restores cursor in line", N, "foo b|ar", "dwu", "foo b|ar"],
  ["uu", N, "|abc", "xxuu", "|abc"],
  ["2u", N, "|abcd", "xxx2u", "|bcd"],
  ["u then new change clears redo", N, "|abc", "xux<C-r>", "|bc"],
  ["u restores modified flag", N, "|a", "xu", "|a", { modified: false }],
  ["u after :s", N, "|a a", ":s/a/b/g<CR>u", "|a a"],
  ["Ctrl-o insert is one undo step", N, "|abc def", "ix<C-o>wy<Esc>u", "|abc def"],

  // ── dot repeat
  ["dw..", N, "|a b c d", "dw..", "|d"],
  ["dw 2.", N, "|a b c d e", "dw2.", "|d e"],
  ["cw .", N, "|foo bar", "cwxy<Esc>w.", "xy x|y"],
  ["A .", N, "|a\nb", "A;<Esc>j.", "a;\nb|;"],
  ["x .", N, "|abcd", "x.", "|cd"],
  ["dd .", N, "|a\nb\nc", "dd.", "|c"],
  ["ciw .", N, "|foo bar", "ciwX<Esc>w.", "X |X"],
  ["o .", N, "|a", "ob<Esc>.", "a\nb\n|b"],
  ["3ihi", N, "|x", "3ihi<Esc>", "hihih|ix"],
  ["3ihi .", N, "|x", "3ihi<Esc>.", "hihihhihih|iix"],
  ["rx l .", N, "|abcd", "rxl.", "x|xcd"],
  [">> . (lazyvim)", L, "|a", ">>.", "|    a"],
  ["J .", N, "|a\nb\nc\nd", "J.", "a b| c\nd"],
  ["p .", N, "|a", "yyp.", "a\na\n|a"],
  ["vd . repeats same size", N, "|abcdef", "vld.", "|ef"],
  ["~ .", N, "|abcd", "~.", "AB|cd"],
  ["d/ .", N, "|a x b x c", "d/x<CR>.", "|x c"],
  ["undo of . is one step", N, "|a b c", "dw.u", "|b c"],

  // ── visual
  ["vld", N, "|abc", "vld", "|c"],
  ["vjd", N, "a|bc\ndef", "vjd", "a|f"],
  ["Vd", N, "a\n|b\nc", "Vd", "a\n|c"],
  ["Vjd", N, "|a\nb\nc", "Vjd", "|c"],
  ["vly", N, "a|bcd", "vly", "a|bcd", { regs: { '"': "bc" } }],
  ["vy from end moves cursor to start", N, "ab|cd", "vhy", "a|bcd", { regs: { '"': "bc" } }],
  ["viwd", N, "foo b|ar baz", "viwd", "foo | baz"],
  ["vo", N, "a|bcd", "vlohd", "|d"],
  ["V> keeps selection (lazyvim)", L, "|a\nb", "Vj>", "|  a\n  b", { mode: "visual-line", noCursor: true }],
  ["V> exits (neovim)", N, "|a\nb", "Vj>", "|\ta\n\tb", { mode: "normal" }],
  ["V3>", L, "|a", "V3>", "|      a", { noCursor: true }],
  ["<C-v>d", N, "|abc\ndef", "<C-v>jld", "|c\nf"],
  ["<C-v>r", N, "|abc\ndef", "<C-v>jlrx", "|xxc\nxxf"],
  ["<C-v>$d", N, "a|bc\nd\nefg", "<C-v>jj$d", "|a\nd\ne"],
  ["<C-v>y P", N, "|ab\ncd", "<C-v>jyP", "|aab\nccd"],
  ["v~", N, "|abc", "vl~", "|ABc"],
  ["vU", N, "|abc", "vlU", "|ABc"],
  ["vu", N, "|ABC", "vlu", "|abC"],
  ["viwp", N, "|foo bar", "yiwwviwp", "foo fo|o", { regs: { '"': "bar" } }],
  ["viwP keeps register", N, "|foo bar", "yiwwviwP", "foo fo|o", { regs: { '"': "foo" } }],
  ["Vp linewise", N, "|a\nb", "yyjVp", "a\n|a"],
  ["V:s", N, "|a a\na a", "Vj:s/a/b/g<CR>", "b b\n|b b"],
  ["gv", N, "|abc", "vl<Esc>gvd", "|c"],
  ["VJ", N, "|a\nb\nc", "VjjJ", "a b| c"],
  ["v$ includes newline", N, "a|b\ncd", "v$d", "a|cd"],
  ["vjV switches to linewise", N, "|a\nb\nc", "vjVd", "|c"],
  ["v iw extends", N, "|a b c", "viwd", "| b c"],
  ["vip", N, "x\n\n|a\nb\n\ny", "vipd", "x\n\n|\ny"],
  ["vi(", N, "f(a|bc)", "vi(d", "f(|)"],
  ["vD deletes lines (keeps column)", N, "a|b\ncd", "vD", "c|d"],
  ["v/ extends selection", N, "|abc def", "v/d<CR>d", "|ef"],

  // ── insert mode
  ["i", N, "|bc", "ia<Esc>", "|abc"],
  ["a", N, "|ac", "ab<Esc>", "a|bc"],
  ["a on empty line", N, "|", "ax<Esc>", "|x"],
  ["A", N, "|ab", "Ac<Esc>", "ab|c"],
  ["I", N, "  a|b", "Ix<Esc>", "  |xab"],
  ["o autoindent", N, "  |a", "ob<Esc>", "  a\n  |b"],
  ["o<Esc> drops unused indent", N, "  |a", "o<Esc>", "  a\n|"],
  ["O", N, "|a", "Ob<Esc>", "|b\na"],
  ["2ob", N, "|a", "2ob<Esc>", "a\nb\n|b"],
  ["o smartindent (lazyvim)", L, "|if x {", "ofoo<Esc>", "if x {\n  fo|o"],
  ["insert <BS> joins lines", N, "a\n|b", "i<BS><Esc>", "|ab"],
  ["insert <CR> splits", N, "ab|cd", "i<CR><Esc>", "ab\n|cd"],
  ["insert <C-w>", N, "|", "ifoo bar<C-w><Esc>", "foo| "],
  ["insert <C-u>", N, "|", "ifoo bar<C-u><Esc>", "|"],
  ["insert Tab (neovim)", N, "|a", "i<Tab><Esc>", "|\ta"],
  ["insert Tab (lazyvim)", L, "|a", "i<Tab><Esc>", " | a"],
  ["Ctrl-o runs one command", N, "|abc def", "ix<C-o>wy<Esc>", "xabc |ydef"],
  ["jk mapping", N, "|a", "ixjk", "|xa", { opts: { escMapping: "jk" }, mode: "normal" }],
  ["j alone stays", N, "|a", "ixja<Esc>", "xj|aa", { opts: { escMapping: "jk" } }],
  ["<C-s> in insert saves and exits (lazyvim)", L, "|a", "ib<C-s>", "|ba", { events: ["write"], mode: "normal", modified: false }],

  // ── auto-pairs (lazyvim)
  ["foo(bar) types cleanly", L, "|", "ifoo(bar)<Esc>", "foo(bar|)"],
  ["( BS removes pair", L, "|", "i(<BS><Esc>", "|"],
  ["don't", L, "|", "idon't<Esc>", "don'|t"],
  ["quotes pair and overtype", L, "|", "ix = \"hi\"<Esc>", "x = \"hi|\""],
  ["{ CR opens block", L, "|", "iif() {<CR>x<Esc>", "if() {\n  |x\n}"],
  ["no pair before a word char", L, "|foo", "i(<Esc>", "|(foo"],
  ["nested pairs", L, "|", "if([1])<Esc>", "f([1]|)"],
  ["[ ] overtype", L, "|", "i[]<Esc>", "[|]"],
  ["dot repeats literal text", L, "|a\nb", "A(x<Esc>j.", "a(x)\nb(x|)"],
  ["no pairs in neovim profile", N, "|", "i(<Esc>", "|("],
  ["autopairs off", L, "|", "i(<Esc>", "|(", { opts: { autopairs: false } }],
  ["BS after overtype deletes the closer", L, "|", "i()<BS><Esc>", "|("],

  // ── replace / r / ~ / J
  ["R", N, "|abcd", "Rxy<Esc>", "x|ycd"],
  ["R BS restores", N, "|abcd", "Rxy<BS><Esc>", "|xbcd"],
  ["R past end appends", N, "a|b", "Rxyz<Esc>", "axy|z"],
  ["r", N, "|abc", "rx", "|xbc"],
  ["3rx", N, "|abcd", "3rx", "xx|xd"],
  ["3rx fails if too short", N, "|ab", "3rx", "|ab"],
  ["r<CR>", N, "a|bc", "r<CR>", "a\n|c"],
  ["~", N, "|abc", "~", "A|bc"],
  ["3~", N, "|abc", "3~", "AB|C"],
  ["J", N, "|a\n  b", "J", "a| b"],
  ["gJ", N, "|a\n  b", "gJ", "a|  b"],
  ["3J", N, "|a\nb\nc", "3J", "a b| c"],
  ["J before )", N, "|f(\n)", "J", "f(|)"],
  ["J on last line fails", N, "|a", "J", "|a"],
  ["J with trailing space", N, "|a \nb", "J", "a |b"],
  ["g~iw", N, "|foo bar", "g~iw", "|FOO bar"],
  ["gUU", N, "f|oo", "gUU", "|FOO"],
  ["guiw", N, "|FOO bar", "guiw", "|foo bar"],
  ["gUw", N, "|foo bar", "gUw", "|FOO bar"],

  // ── increment
  ["<C-a>", N, "x |9 y", "<C-a>", "x 1|0 y"],
  ["<C-a> finds number after cursor", N, "|foo 41", "<C-a>", "foo 4|2"],
  ["<C-x> negative", N, "|x -3", "<C-x>", "x -|4"],
  ["5<C-a>", N, "|1", "5<C-a>", "|6"],
  ["<C-a> hex", N, "|0x0f", "<C-a>", "0x1|0"],

  // ── search
  ["/foo", N, "|foo bar foo", "/foo<CR>", "foo bar |foo"],
  ["/ then n wraps", N, "|foo bar foo", "/foo<CR>n", "|foo bar foo", { msg: /search hit BOTTOM/ }],
  ["?bar", N, "foo bar fo|o", "?bar<CR>", "foo |bar foo"],
  ["N goes back (neovim)", N, "|x\nx\nx", "/x<CR>/x<CR>N", "x\n|x\nx"],
  ["n after ? goes up (neovim)", N, "x\nx\n|x", "?x<CR>n", "|x\nx\nx"],
  ["n after ? goes down (lazyvim)", L, "x\nx\n|x", "?x<CR>n", "x\nx\n|x"],
  ["N after / goes up (lazyvim)", L, "|x\nx\nx", "/x<CR>/x<CR>N", "x\n|x\nx"],
  ["*", N, "|foo bar\nfoo", "*", "foo bar\n|foo"],
  ["#", N, "foo bar\n|foo", "#", "|foo bar\nfoo"],
  ["* matches whole words", N, "|foo foobar foo", "*", "foo foobar |foo"],
  ["search not found", N, "|abc", "/zzz<CR>", "|abc", { msg: "E486: Pattern not found: zzz" }],
  ["ignorecase (lazyvim)", L, "|x Foo foo", "/foo<CR>", "x |Foo foo"],
  ["case sensitive (neovim)", N, "|x Foo foo", "/foo<CR>", "x Foo |foo"],
  ["smartcase (lazyvim)", L, "|x foo Foo", "/Foo<CR>", "x foo |Foo"],
  ["\\< \\> word boundary", N, "|cat concat cat", "/\\<cat\\><CR>", "cat concat |cat"],
  ["regex . and *", N, "|xx a1b", "/a.b<CR>", "xx |a1b"],
  ["\\d", N, "|ab 12", "/\\d<CR>", "ab |12"],
  ["\\c ignore case", N, "|x FOO", "/\\cfoo<CR>", "x |FOO"],
  [":set ic", N, "|x Foo foo", ":set ic<CR>/foo<CR>", "x |Foo foo"],
  ["// repeats last pattern", N, "|a b a b a", "/b<CR>/<CR>", "a b a |b a"],
  [":noh", N, "|foo", "/o<CR>:noh<CR>", "f|oo"],

  // ── ex commands
  [":s", N, "|a a a", ":s/a/b/<CR>", "|b a a"],
  [":s g", N, "|a a a", ":s/a/b/g<CR>", "|b b b", { msg: "3 substitutions on 1 line" }],
  [":%s", N, "|a\na\nb", ":%s/a/x/<CR>", "x\n|x\nb"],
  [":1,2s", N, "|a\na\na", ":1,2s/a/b/<CR>", "b\n|b\na"],
  [":s &", N, "|foo", ":s/o\\+/[&]/<CR>", "|f[oo]"],
  [":s \\r splits lines", N, "|a,b", ":s/,/\\r/<CR>", "a\n|b"],
  [":s \\u", N, "|hello", ":s/h/\\u&/<CR>", "|Hello"],
  [":s groups", N, "|hello world", ":s/\\(\\w\\+\\) \\(\\w\\+\\)/\\2 \\1/<CR>", "|world hello"],
  [":s other delimiter", N, "|a/b", ":s#/#-#<CR>", "|a-b"],
  [":s not found", N, "|abc", ":s/z/y/<CR>", "|abc", { msg: "E486: Pattern not found: z" }],
  [":s i flag", N, "|A a", ":s/a/x/gi<CR>", "|x x"],
  [":s keeps indent cursor at first non-blank", N, "  |ab", ":s/b/c/<CR>", "  |ac"],
  [":'<,'>s from visual", N, "a\n|a\na", "V:s/a/b/<CR>", "a\n|b\na"],
  [":5 jumps", N, "|a\nb\nc\nd\ne\nf", ":5<CR>", "a\nb\nc\nd\n|e\nf"],
  [":$ jumps to last line", N, "|a\nb\nc", ":$<CR>", "a\nb\n|c"],
  [":d", N, "a\n|b\nc", ":d<CR>", "a\n|c"],
  [":2,3d", N, "|a\nb\nc\nd", ":2,3d<CR>", "a\n|d"],
  [":m0", N, "a\n|b", ":m0<CR>", "|b\na"],
  [":m+1", N, "|a\nb\nc", ":m+1<CR>", "b\n|a\nc"],
  [":t.", N, "|a\nb", ":t.<CR>", "a\n|a\nb"],
  [":co$", N, "|a\nb", ":co$<CR>", "a\nb\n|a"],
  [":y and p", N, "|a\nb", ":y<CR>jp", "a\nb\n|a"],
  [":> shifts", L, "|a", ":><CR>", "  |a"],
  [":w writes", N, "|a", "x:w<CR>", "|", { events: ["write"], modified: false, msg: "\"practice.txt\" 1L, 1B written" }],
  [":q with changes fails", N, "|a", "x:q<CR>", "|", { msg: "E37: No write since last change (add ! to override)", events: [] }],
  [":q! quits", N, "|a", "x:q!<CR>", "|", { events: ["quit"] }],
  [":q unmodified quits", N, "|a", ":q<CR>", "|a", { events: ["quit"] }],
  [":wq", N, "|a", "x:wq<CR>", "|", { events: ["write", "quit"] }],
  [":x unmodified does not write", N, "|a", ":x<CR>", "|a", { events: ["quit"] }],
  ["ZZ", N, "|a", "xZZ", "|", { events: ["write", "quit"] }],
  ["ZQ", N, "|a", "xZQ", "|", { events: ["quit"] }],
  [":e! reverts", N, "|abc", "x:e!<CR>", "|abc", { modified: false }],
  [":e without ! fails when modified", N, "|abc", "x:e<CR>", "|bc", { msg: /E37/ }],
  ["unknown command", N, "|a", ":foo<CR>", "|a", { msg: "E492: Not an editor command: foo" }],
  [":s c flag is not simulated", N, "|a", ":s/a/b/c<CR>", "|a", { msg: /not simulated/ }],
  [":set unknown", N, "|a", ":set zzz<CR>", "|a", { msg: "E518: Unknown option: zzz" }],
  [":wq on modified marks saved", N, "|a", "x:w<CR>u", "|a", { modified: true }],
  [":j", N, "|a\nb", ":j<CR>", "a| b"],
  ["2: prefills range", N, "|a\nb\nc", "2:d<CR>", "|c"],
  [":BS on empty cancels", N, "|a", ":<BS>x", "|"],

  // ── profile behaviour
  ["H in lazyvim is buffer switching", L, "a\n|b", "H", "a\n|b", { msg: /switch buffers/, events: ["profile-key"] }],
  ["s in lazyvim is flash", L, "|abc", "s", "|abc", { msg: /Flash/ }],
  ["<Esc> clears highlight (lazyvim)", L, "|foo", "/o<CR><Esc>", "f|oo"],
  ["<C-s> saves (lazyvim)", L, "|a", "x<C-s>", "|", { events: ["write"], modified: false }],
  ["<C-s> does nothing in neovim", N, "|a", "x<C-s>", "|", { events: [], modified: true }],
  ["<< lazyvim keeps column", L, "    |a", "<<", "  |a"],
  ["3>> lazyvim", L, "|a\nb\nc\nd", "3>>", "|  a\n  b\n  c\nd", { msg: "3 lines >ed 1 time" }],
  [">> neovim tab", N, "|a", ">>", "|\ta"],
  ["shiftround", L, "   |a", ">>", "   | a"],
  ["macro starts recording", N, "|a", "qa", "|a", { msg: /recording @a/ }],
  ["marks later", N, "|a", "ma", "|a", { msg: /not simulated yet/ }],

  // ── robustness
  ["invalid register cancels, next key is new", N, "|abc", "\"!x", "|bc"],
  ["count then Esc", N, "|abc", "3<Esc>x", "|bc"],
  ["g then invalid", N, "|abc", "gz", "|abc"],
  ["empty buffer motions", N, "|", "wbeG0$", "|"],
  ["Esc in normal is harmless", N, "|a", "<Esc><Esc>", "|a"],
];

for (const [name, profile, before, keys, after, extra = {}] of cases) {
  test(`[${profile}] ${name}`, () => {
    const b = parse(before);
    const s = createState(b.text, { profile, ...(extra.opts ?? {}) }, b.cursor);
    const events: VimEvent[] = feedKeys(s, keys);
    const a = parse(after);
    assert.equal(s.lines.join("\n"), a.text, `text after ${JSON.stringify(keys)}`);
    if (!extra.noCursor) assert.equal(show(s.lines.join("\n"), s.cursor), after.includes("|") ? show(a.text, { line: a.cursor[0], col: a.cursor[1] }) : show(a.text, s.cursor), "cursor");
    if (extra.regs) {
      for (const [r, v] of Object.entries(extra.regs)) {
        const reg = s.registers[r];
        assert.ok(reg, `register ${r} set`);
        const val = reg.type === "line" ? reg.text.join("\n") + "\n" : reg.text.join("\n");
        assert.equal(val, v, `register ${r}`);
      }
    }
    if (extra.msg !== undefined) {
      if (typeof extra.msg === "string") assert.equal(s.message, extra.msg);
      else assert.match(s.message, extra.msg);
    }
    if (extra.mode) assert.equal(s.mode, extra.mode);
    if (extra.events) assert.deepEqual(events.filter((e) => e.type !== "bell" && e.type !== "message" && e.type !== "revert").map((e) => e.type), extra.events);
    if (extra.modified !== undefined) assert.equal(s.modified, extra.modified);
  });
}

test("at least 150 engine cases", () => {
  assert.ok(cases.length >= 150, `have ${cases.length}`);
});

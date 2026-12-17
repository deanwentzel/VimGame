import type { Task } from "../../types";
import { lesson } from "./dsl";

const tasks: Task[] = [];

// t3-l1 delete
{
  const t = lesson(tasks, "t3-l1");
  t("Delete the extra \"l\".", "hel¤llo", "hello", "x", ["x deletes the character under the cursor.", "x"]);
  t("Delete the character before the cursor.", "abx¤c", "abc", "X", ["X deletes backwards.", "X"]);
  t("Delete the middle line.", "first\nsec¤ond\nthird", "first\nthird", "dd", ["dd deletes the whole line.", "dd"]);
  t("Delete the word \"very\".", "a ¤very big dog", "a big dog", "dw", ["dw deletes to the start of the next word.", "dw"]);
  t("Delete the comment.", "x = 1;¤ // todo", "x = 1;", "D", ["D deletes to the end of the line.", "D"]);
  t("Delete \"really \" by deleting backwards.", "really ¤big", "big", "db", ["db deletes back to the start of the previous word.", "db"]);
  t("Turn \"superman\" into \"super\".", "super¤man", "super", "de", ["de deletes to the end of the word.", "de"]);
  t("Delete everything before \"return\".", "junk junk ¤return x", "return x", "d0", ["d0 deletes back to column one.", "d0"]);
  t("Delete this line and the one below it.", "a\nb\n¤c\nd\ne", "a\nb\ne", "dj", ["d works with any motion: j.", "dj"]);
  t("Delete the unused variable and the debug line.", "let unused = 0;\n¤console.log(\"debug\");\nrun();", "run();", "dk", ["Delete this line and the one above.", "dk"]);
}

// t3-l2 change
{
  const t = lesson(tasks, "t3-l2");
  t("Change \"red\" to \"blue\".", "color = ¤red", "color = blue", "cwblue<Esc>", ["cw changes to the end of the word.", "cwblue<Esc>"]);
  t("Replace the whole line with \"new line\" (keep the indent).", "  ¤old line", "  new line", "ccnew line<Esc>", ["cc changes the line and keeps its indent.", "ccnew line<Esc>"]);
  t("Replace the rest of the line with \"7;\".", "x = ¤42 // wrong", "x = 7;", "C7;<Esc>", ["C changes to the end of the line.", "C7;<Esc>"]);
  t("Fix \"cut\" to \"cat\" (in LazyVim, s is Flash; use cl).", "c¤ut", "cat", ["cla<Esc>", "ra"], ["cl changes one character.", "cla<Esc>"]);
  t("Change \"UserName\" to \"Item\".", "get¤UserName", "getItem", ["ceItem<Esc>", "cwItem<Esc>"], ["ce changes to the end of the word.", "ceItem<Esc>"]);
  t("Change the argument to \"newValue\".", "print(¤oldValue)", "print(newValue)", ["ct)newValue<Esc>", "cwnewValue<Esc>"], ["c works with t too: ct) changes up to the ).", "ct)newValue<Esc>"]);
  t("Change \"quick brown\" to \"slow fox\".", "the ¤quick brown", "the slow fox", "Cslow fox<Esc>", ["Change to the end of the line.", "Cslow fox<Esc>"]);
  t("Change \"items\" to \"user\" from the end of the word.", "items¤List", "userList", "cbuser<Esc>", ["cb changes back to the start of the word.", "cbuser<Esc>"]);
  t("Change the return value to \"null\".", "function f() {\n  return ¤undefined;\n}", "function f() {\n  return null;\n}", "cwnull<Esc>", ["cw stops before the ;.", "cwnull<Esc>"]);
}

// t3-l3 replace, join, case
{
  const t = lesson(tasks, "t3-l3");
  t("Change \"cat\" to \"bat\".", "¤cat", "bat", "rb", ["r replaces one character.", "rb"]);
  t("Overwrite \"1234\" with \"abcd\".", "id: ¤1234", "id: abcd", "Rabcd<Esc>", ["R enters Replace mode.", "Rabcd<Esc>"]);
  t("Join the two lines.", "let x =¤\n  5;", "let x = 5;", "J", ["J joins with one space and removes the indent.", "J"]);
  t("Capitalise the word.", "¤hello", "Hello", "~", ["~ toggles case.", "~"]);
  t("Uppercase all three letters.", "¤abc", "ABC", "3~", ["~ takes a count.", "3~"]);
  t("Join all three lines.", "¤a\nb\nc", "a b c", "3J", ["3J joins three lines.", "3J"]);
  t("Turn \"xxx\" into \"yyy\".", "¤xxx", "yyy", "3ry", ["r takes a count too.", "3ry"]);
  t("Update the version to 2.0.0.", "version = ¤1.2.3", "version = 2.0.0", "R2.0.0<Esc>", ["Overwrite with R.", "R2.0.0<Esc>"]);
  t("Fix the typo: \"1O\" should be \"10\".", "x = 1¤O", "x = 10", "r0", ["r then the zero.", "r0"]);
  t("Join the broken function call.", "foo(a,¤\n    b)", "foo(a, b)", "J", ["J removes the leading spaces of the joined line.", "J"]);
}

// t3-l4 undo, redo, repeat
{
  const t = lesson(tasks, "t3-l4");
  t("Add a semicolon to both lines (use .).", "¤a = 1\nb = 2", "a = 1;\nb = 2;", "A;<Esc>j.", ["Do it once, move down, repeat with .", "A;<Esc>j."]);
  t("Change \"one\" to \"uno\" on both lines.", "¤one\none", "uno\nuno", "cwuno<Esc>j0.", [". repeats the whole change. The cursor ends on the \"o\", so go back to column 0 first.", "cwuno<Esc>j0."]);
  t("Append \"!\" to all three lines.", "¤hi\nhey\nyo", "hi!\nhey!\nyo!", "A!<Esc>j.j.", ["A!<Esc> then j. j.", "A!<Esc>j.j."]);
  t("Remove \"TODO \" from both lines.", "¤TODO a\nTODO b", "a\nb", "dwj.", ["dw, then j and .", "dwj."]);
  t("Make the lines a Markdown list.", "¤a\nb\nc", "- a\n- b\n- c", "I- <Esc>j.j.", ["I- <Esc> then repeat.", "I- <Esc>j.j."]);
  t("Delete both \"x\" lines.", "keep\n¤x\nkeep\nx", "keep\nkeep", "ddj.", ["dd, j, .", "ddj."]);
  t("Delete the first two words, using dot to repeat.", "¤one two three", "three", ["dw.", "d2w"], ["dw then .", "dw."]);
  t("Indent both statements (one at a time with .).", "if (x) {\n¤a();\nb();\n}", "if (x) {\n  a();\n  b();\n}", [">>j.", "2>>"], [">> indents; . repeats.", ">>j."]);
}

// t3-l5 counts with operators
{
  const t = lesson(tasks, "t3-l5");
  t("Delete three lines.", "a\n¤b\nc\nd\ne", "a\ne", "3dd", ["Count before dd.", "3dd"]);
  t("Delete three words.", "¤one two three four", "four", "d3w", ["d3w or 3dw.", "d3w"]);
  t("Change \"old name\" to \"new\".", "my ¤old name here", "my new here", "2cwnew<Esc>", ["2cw changes two words.", "2cwnew<Esc>"]);
  t("Delete four words.", "¤a b c d e", "e", "d4w", ["One count is enough: d4w.", "d4w"]);
  t("Delete five characters.", "¤xxxxxabc", "abc", "5x", ["x with a count.", "5x"]);
  t("Delete this line and the two below.", "keep\n¤x\ny\nz\nkeep", "keep\nkeep", ["d2j", "3dd"], ["d2j deletes the current line and two more.", "d2j"]);
  t("Change the first three words to \"1 2 3\".", "¤one two three four", "1 2 3 four", "c3w1 2 3<Esc>", ["c3w.", "c3w1 2 3<Esc>"]);
  t("Delete six words with two counts.", "¤a b c d e f g", "g", ["2d3w", "d6w"], ["2d3w deletes 2 × 3 words.", "2d3w"]);
}

// t3-l6 indenting
{
  const t = lesson(tasks, "t3-l6");
  t("Indent the print line.", "if x:\n¤print(x)", "if x:\n  print(x)", ">>", [">> indents by one shiftwidth (2 in LazyVim).", ">>"]);
  t("Remove the indent.", "  ¤x = 1", "x = 1", "<<", ["<< unindents.", "<<"]);
  t("Indent the three lines inside the braces.", "{\n¤a\nb\nc\n}", "{\n  a\n  b\n  c\n}", ["3>>", "Vjj><Esc>"], ["A count before >>.", "3>>"]);
  t("Indent both lines (try Visual mode: V, j, >).", "function f() {\n¤one();\ntwo();\n}", "function f() {\n  one();\n  two();\n}", ["2>>", "Vj><Esc>"], ["2>> or Vj> then Esc.", "2>>"]);
  t("Indent this line twice.", "¤deep", "    deep", [">>.", "V>><Esc>"], [">> then . (or V>> — LazyVim keeps the selection).", ">>."]);
  t("Unindent both lines.", "  ¤a\n  b", "a\nb", "2<<", ["2<<", "2<<"]);
  t("Indent the whole paragraph.", "¤x = 1\ny = 2\nz = 3\n\nend", "  x = 1\n  y = 2\n  z = 3\n\nend", ">ip", ["> is an operator: >ip indents a paragraph.", ">ip"]);
  t("Remove all indentation from the four lines.", "¤    a\n    b\n    c\n    d", "a\nb\nc\nd", ["4<<.", "Vjjj<<<Esc>"], ["Each << removes 2 spaces; repeat with .", "4<<."]);
}

// t3-l7 typing code with auto-pairs
{
  const t = lesson(tasks, "t3-l7");
  const ap = { autopairs: true } as const;
  t("Append the call foo(bar). Type the ) yourself: it moves over the auto-inserted one.", "result = ¤", "result = foo(bar)", "Afoo(bar)<Esc>", ["Typing ) next to an auto-inserted ) just moves over it.", "Afoo(bar)<Esc>"], ap);
  t("Append init().", "¤app.", "app.init()", "Ainit()<Esc>", ["( then ) overtypes.", "Ainit()<Esc>"], ap);
  t("Append say(\"hi\").", "¤", "say(\"hi\")", "Asay(\"hi\")<Esc>", ["Quotes pair too; type the closing quote and ) to move over them.", "Asay(\"hi\")<Esc>"], ap);
  t("Append \"don't\". Quotes after a letter don't pair.", "I ¤", "I don't", "Adon't<Esc>", ["Just type it.", "Adon't<Esc>"], ap);
  t("Open a function body with a call inside.", "function main() ¤", "function main() {\n  run();\n}", "A{<CR>run();<Esc>", ["Enter between {} opens an indented block.", "A{<CR>run();<Esc>"], ap);
  t("Add \";\" and save, all from Insert mode.", "let a = ¤1", "let a = 1;", "A;<C-s>", ["Ctrl-s saves and leaves Insert mode in LazyVim.", "A;<C-s>"], { ...ap, goalEvents: ["write"], goalModified: false });
  t("Append the list [1, 2, 3].", "nums = ¤", "nums = [1, 2, 3]", "A[1, 2, 3]<Esc>", ["[ pairs with ].", "A[1, 2, 3]<Esc>"], ap);
  t("Append the object { a: \"x\" };", "const o = ¤", "const o = { a: \"x\" };", "A{ a: \"x\" };<Esc>", ["Every closer you type moves over an auto-inserted one.", "A{ a: \"x\" };<Esc>"], ap);
  t("Insert \"start \" at the beginning and \" end\" at the end, using Ctrl-o for one Normal command.", "¤middle", "start middle end", ["Istart <C-o>A end<Esc>", "Istart <Esc>A end<Esc>"], ["Ctrl-o runs one Normal-mode command and returns to Insert mode.", "Istart <C-o>A end<Esc>"], ap);
  t("Append an empty block and leave it for later.", "if (ok) ¤", "if (ok) {}", "A{}<Esc>", ["Type both braces; the second moves over the auto-inserted one.", "A{}<Esc>"], ap);
}

// t3-l8 case and numbers
{
  const t = lesson(tasks, "t3-l8");
  t("Make the constant name uppercase.", "const ¤max_size = 10", "const MAX_SIZE = 10", "gUiw", ["gU is an operator; iw is the word.", "gUiw"]);
  t("Lowercase the whole line.", "¤HELLO World", "hello world", "guu", ["Double the operator for the line, like dd.", "guu"]);
  t("Toggle the case of the word.", "¤vIM", "Vim", "g~iw", ["g~ toggles every letter.", "g~iw"]);
  t("Uppercase from the cursor to the end of the line.", "status: ¤ok", "status: OK", "gU$", ["Any motion works after gU.", "gU$"]);
  t("Uppercase the first two words.", "¤get user name", "GET USER name", ["gU2w", "gUe.w."], ["gU with a count motion: 2w.", "gU2w"]);
  t("Increase the port by one.", "¤port = 8080", "port = 8081", "<C-a>", ["Ctrl-a finds the next number on the line.", "<C-a>"]);
  t("Add 5 to the retries.", "retries = ¤3", "retries = 8", "5<C-a>", ["A count before Ctrl-a adds that much.", "5<C-a>"]);
  t("Decrease the version by one.", "¤version: 10", "version: 9", "<C-x>", ["Ctrl-x subtracts.", "<C-x>"]);
  t("Bump the second number only.", "¤a = 1, b = 1", "a = 1, b = 2", ["$<C-a>", "f,<C-a>"], ["Move past the first number, then Ctrl-a.", "$<C-a>"]);
}

// t3-l9 commenting
{
  const t = lesson(tasks, "t3-l9");
  const js = { filename: "app.js" }, py = { filename: "main.py" }, lua = { filename: "init.lua" };
  t("Comment out the debug line.", "save();\n¤debug(data);\nexit();", "save();\n// debug(data);\nexit();", "gcc", ["gcc toggles a comment.", "gcc"], js);
  t("Uncomment the line.", "¤// retry(3);", "retry(3);", "gcc", ["The same key uncomments.", "gcc"], js);
  t("Comment out the two log lines.", "run();\n¤log(a);\nlog(b);", "run();\n// log(a);\n// log(b);", ["gcj", "2gcc", "gccj."], ["gc is an operator: gcj covers this line and the next.", "gcj"], js);
  t("Comment out the whole function (it's a paragraph).", "def ¤add(a, b):\n    return a + b\n\nprint(add(1, 2))", "# def add(a, b):\n#     return a + b\n\nprint(add(1, 2))", ["gcip", "gcj"], ["Python files use #. ip is the paragraph.", "gcip"], py);
  t("Comment out the option in this Lua config.", "vim.opt.number = true\n¤vim.opt.wrap = false", "vim.opt.number = true\n-- vim.opt.wrap = false", "gcc", ["Lua comments start with --.", "gcc"], lua);
  t("Comment out the two lines inside the block (keep their indent).", "if (ok) {\n  ¤a();\n  b();\n}", "if (ok) {\n  // a();\n  // b();\n}", ["gcj", "Vjgc"], ["The comment goes at the indent.", "gcj"], js);
  t("Uncomment the whole block.", "¤// x = 1;\n// y = 2;\n// z = 3;", "x = 1;\ny = 2;\nz = 3;", ["gcip", "3gcc", "gc2j"], ["All lines are commented, so gc uncomments them.", "gcip"], js);
  t("Comment the first line, then repeat it on the third with dot.", "¤a();\nb();\nc();", "// a();\nb();\n// c();", "gccjj.", [". repeats the last change.", "gccjj."], js);
}

export default tasks;

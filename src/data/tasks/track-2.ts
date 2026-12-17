import type { Task } from "../../types";
import { lesson } from "./dsl";

const tasks: Task[] = [];
const noArrows = ["<Left>", "<Right>", "<Up>", "<Down>"];

// t2-l1 h j k l and counts
{
  const t = lesson(tasks, "t2-l1");
  t("Move the cursor down to \"three\".", "¤one\ntwo\nthree", "one\ntwo\n¤three", ["2j", "jj"], ["j moves down. A count repeats it.", "2j"], { restrict: noArrows });
  t("Move right to the \"x\".", "ab¤cdxf", "abcd¤xf", ["2l", "ll"], ["l moves right.", "2l"]);
  t("Move down five lines with a count.", "¤a\nb\nc\nd\ne\nf\ng", "a\nb\nc\nd\ne\n¤f\ng", "5j", ["Type the number, then j.", "5j"]);
  t("Move up three lines.", "a\nb\nc\nd\n¤e", "a\n¤b\nc\nd\ne", "3k", ["k moves up.", "3k"]);
  t("Move onto the X.", "¤....\n....\n..X.", "....\n....\n..¤X.", "2j2l", ["Down two, right two.", "2j2l"]);
  t("Move left four characters.", "functio¤n", "fun¤ction", "4h", ["h moves left.", "4h"]);
  t("Go down to the last line. Notice j remembers the column across the short line.", "abc¤def\nab\nabcdef", "abcdef\nab\nabc¤def", "2j", ["j keeps the column you started in.", "2j"]);
  t("Move to the \"r\" in \"return\".", "if (ok) {\n  ¤x();\n  return 1;\n}", "if (ok) {\n  x();\n  ¤return 1;\n}", "j", ["Just one line down.", "j"]);
}

// t2-l2 word motions
{
  const t = lesson(tasks, "t2-l2");
  t("Move to the start of \"getUser\".", "¤const userName = getUser(id);", "const userName = ¤getUser(id);", ["3w", "www"], ["w jumps to the next word. Count them.", "3w"]);
  t("Jump to \"baz\" using a WORD motion.", "¤foo.bar(x) baz", "foo.bar(x) ¤baz", "W", ["W skips everything up to the next space.", "W"]);
  t("Move to the end of \"profile\".", "¤user.profile.name", "user.profil¤e.name", ["3e", "eee"], ["e goes to the end of a word; the dot is a word too.", "3e"]);
  t("Move back to \"first\".", "first second thi¤rd", "¤first second third", ["3b", "bbb"], ["b moves back to the start of a word.", "3b"]);
  t("Jump back to the start of the whole expression \"obj.method(args)\".", "x = obj.method(arg¤s)", "x = ¤obj.method(args)", "B", ["B moves back by WORD.", "B"]);
  t("Jump to the end of the path.", "¤path/to/file.txt next", "path/to/file.tx¤t next", "E", ["E jumps to the end of a WORD.", "E"]);
  t("Move back to the end of \"beta\".", "alpha beta ¤gamma", "alpha bet¤a gamma", "ge", ["ge goes back to the end of the previous word.", "ge"]);
  t("Move to \"id\".", "¤fetch(url, { id: 42 })", "fetch(url, { ¤id: 42 })", ["5w", "fi"], ["Punctuation counts as words for w: ( , { are stops.", "5w"]);
  t("Move to the start of \"value\" with WORD motions.", "¤let total = item.price * value;", "let total = item.price * ¤value;", "5W", ["W ignores punctuation inside a WORD.", "5W"]);
}

// t2-l3 line and file motions
{
  const t = lesson(tasks, "t2-l3");
  t("Go to the end of the line.", "¤let total = price * qty;", "let total = price * qty¤;", "$", ["$ is the end of the line.", "$"]);
  t("Go to the first non-blank character.", "    retur¤n x", "    ¤return x", "^", ["^ skips the indentation.", "^"]);
  t("Go to the very first column.", "    retur¤n x", "¤    return x", "0", ["0 is column one.", "0"]);
  t("Go to the last line.", "¤line 1\nline 2\nline 3\nline 4\nline 5", "line 1\nline 2\nline 3\nline 4\n¤line 5", "G", ["G goes to the last line.", "G"]);
  t("Go to the first line.", "alpha\nbeta\ngamma\nde¤lta", "al¤pha\nbeta\ngamma\ndelta", "gg", ["gg goes to the first line (Neovim keeps the column).", "gg"]);
  t("Go to line 4.", "¤one\ntwo\nthree\nfour\nfive\nsix", "one\ntwo\nthree\n¤four\nfive\nsix", ["4G", ":4<CR>"], ["A number before G jumps to that line.", "4G"]);
  t("Jump to line 3 using the command line.", "¤import os\nimport sys\n\ndef main():\n    pass", "import os\nimport sys\n¤\ndef main():\n    pass", [":3<CR>", "3G"], ["Type : then the line number and Enter.", ":3<CR>"]);
  t("Go to the end of the last line.", "¤a = 1\nb = 2\nc = 3", "a = 1\nb = 2\nc = ¤3", "G$", ["Combine G and $.", "G$"]);
  t("Go to the first non-blank character of the last line.", "¤def f():\n    x = 1\n    return x", "def f():\n    x = 1\n    ¤return x", "G^", ["G keeps the column, so fix it with ^.", "G^"]);
}

// t2-l4 find on the line
{
  const t = lesson(tasks, "t2-l4");
  t("Jump to the \"(\".", "¤print(value)", "print¤(value)", "f(", ["f followed by the character.", "f("]);
  t("Move to just before the \";\".", "¤x = compute(a, b);", "x = compute(a, b¤);", "t;", ["t stops one before the character.", "t;"]);
  t("Jump back to the \"=\".", "x = compute(a, b¤);", "x ¤= compute(a, b);", "F=", ["F searches backwards.", "F="]);
  t("Move back to just after the \"(\".", "x = compute(a, b¤);", "x = compute(¤a, b);", "T(", ["T is the backward version of t.", "T("]);
  t("Jump to the second comma.", "¤f(a, b, c)", "f(a, b¤, c)", ["2f,", "f,;"], ["Use a count, or ; to repeat.", "2f,"]);
  t("Jump to the fourth dot.", "¤a.b.c.d.e", "a.b.c.d¤.e", ["4f.", "f.;;;"], ["Counts work with f.", "4f."]);
  t("Move to the \"z\" in \"lazy\".", "¤the lazy dog", "the la¤zy dog", "fz", ["f then z.", "fz"]);
  t("Jump to the last \")\" before the brace.", "¤if (a(b)) {", "if (a(b)¤) {", ["2f)", "f);"], ["The second ) on the line.", "2f)"]);
  t("Find the first \"e\", then go back with ,.", "¤free tree", "fr¤ee tree", "fe", ["fe finds the first e.", "fe"]);
}

// t2-l5 paragraphs, brackets and the screen
{
  const t = lesson(tasks, "t2-l5");
  const code = "function a() {\n  return 1;\n}\n\nfunction b() {\n  return 2;\n}\n\nfunction c() {}";
  t("Jump to the blank line after the first function.", "¤" + code, code.replace("}\n\nfunction b", "}\n¤\nfunction b"), "}", ["} jumps to the next blank line.", "}"]);
  t("Jump two paragraphs down.", "¤" + code, code.replace("}\n\nfunction c", "}\n¤\nfunction c"), "2}", ["A count works with }.", "2}"]);
  t("Jump back to the previous blank line.", code.replace("function c", "¤function c"), code.replace("}\n\nfunction c", "}\n¤\nfunction c"), "{", ["{ jumps back.", "{"]);
  t("Jump to the brace that closes this block.", "function a() ¤{\n  x();\n}", "function a() {\n  x();\n¤}", "%", ["% jumps to the matching bracket.", "%"]);
  t("Jump to the \")\" matching the first \"(\" on the line.", "¤if (ok) {", "if (ok¤) {", "%", ["% finds the first bracket on the line, then its match.", "%"]);
  t("Jump to the \"[\" that matches the last \"]\".", "items = [1, 2, [3, 4]¤]", "items = ¤[1, 2, [3, 4]]", "%", ["% works on [] too.", "%"]);
  t("Jump to the opening brace of this block.", "{\n  a: 1,\n  b: 2,\n¤}", "¤{\n  a: 1,\n  b: 2,\n}", ["%", "gg"], ["% from the closing brace.", "%"]);
  t("Move to the middle line of the screen.", "¤one\ntwo\nthree\nfour\nfive", "one\ntwo\n¤three\nfour\nfive", "M", ["M = middle.", "M"]);
}

export default tasks;

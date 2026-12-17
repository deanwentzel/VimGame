import type { Task } from "../../types";
import { lesson } from "./dsl";

const tasks: Task[] = [];

// t6-l1 search
{
  const t = lesson(tasks, "t6-l1");
  t("Search for \"to\" to jump to \"total\".", "¤let x = 0;\nreturn total;", "let x = 0;\nreturn ¤total;", ["/to<CR>", "/total<CR>"], ["/ then the pattern, then Enter.", "/to<CR>"]);
  t("Jump to the second \"foo\" after the cursor using search and n.", "¤x = foo\ny = bar\nz = foo\nw = foo", "x = foo\ny = bar\nz = ¤foo\nw = foo", "/foo<CR>n", ["/foo finds the first one; n the next.", "/foo<CR>n"]);
  t("Search backwards for \"def\".", "def a():\n  pass\ndef b():\n  ¤pass", "def a():\n  pass\n¤def b():\n  pass", "?def<CR>", ["? searches backwards.", "?def<CR>"]);
  t("Jump to the next \"count\" with one key.", "¤count = 0\nfor x in xs:\n  count += x", "count = 0\nfor x in xs:\n  ¤count += x", "*", ["* searches for the word under the cursor.", "*"]);
  t("Jump back to the previous \"val\".", "a = val\nb = 2\nprint(v¤al)", "a = ¤val\nb = 2\nprint(val)", "#", ["# searches backwards for the word.", "#"]);
  t("Search backwards for \"one\", then press n. In LazyVim n always goes down the file.", "one\ntwo\none\n¤two\none", "one\ntwo\none\ntwo\n¤one", "?one<CR>n", ["After ?one, n goes forward (down) in LazyVim.", "?one<CR>n"]);
  t("Find \"Total\" with a capital T (smartcase makes the search case sensitive).", "¤total = 1\nTotal = 2", "total = 1\n¤Total = 2", "/T<CR>", ["A capital letter in the pattern turns on case sensitivity.", "/T<CR>"]);
  t("Search backwards from the top for \"item\": the search wraps around to the bottom.", "¤item\nx\nitem\ny", "item\nx\n¤item\ny", "?item<CR>", ["? from the first line wraps to the end of the file.", "?item<CR>"]);
}

// t6-l2 substitute
{
  const t = lesson(tasks, "t6-l2");
  t("Replace \"var\" with \"let\" on this line.", "¤var a = 1;", "let a = 1;", ":s/var/let/<CR>", [":s/old/new/", ":s/var/let/<CR>"]);
  t("Replace every \"a\" on the line with \"b\".", "¤a-a-a", "b-b-b", ":s/a/b/g<CR>", ["The g flag replaces all matches on the line.", ":s/a/b/g<CR>"]);
  t("Replace \"var\" with \"let\" in the whole file.", "¤var a;\nvar b;", "let a;\nlet b;", ":%s/var/let/<CR>", ["% means every line.", ":%s/var/let/<CR>"]);
  t("Replace every \"x\" in the file with \"y\".", "¤x x\nx", "y y\ny", ":%s/x/y/g<CR>", ["% and g together.", ":%s/x/y/g<CR>"]);
  t("Replace only the lowercase \"foo\". LazyVim ignores case by default, so use the I flag.", "¤Foo foo FOO", "Foo bar FOO", ":s/foo/bar/gI<CR>", ["I makes the pattern case sensitive.", ":s/foo/bar/gI<CR>"]);
  t("Replace all forms of \"Foo\" (any case) with \"bar\". A capital in the pattern makes it case sensitive, so add i.", "¤Foo foo FOO", "bar bar bar", ":s/Foo/bar/gi<CR>", ["The i flag ignores case.", ":s/Foo/bar/gi<CR>"]);
  t("Remove every semicolon.", "¤a;\nb;\nc;", "a\nb\nc", ":%s/;//<CR>", ["An empty replacement deletes the match.", ":%s/;//<CR>"]);
  t("Rename \"tmp\" to \"val\" everywhere.", "¤let tmp = 1;\nuse(tmp);\nreturn tmp;", "let val = 1;\nuse(val);\nreturn val;", ":%s/tmp/val/<CR>", ["One match per line, so g isn't needed.", ":%s/tmp/val/<CR>"]);
  t("American spelling: replace \"colour\" with \"color\" everywhere.", "¤The colour of the colour\nwheel colour", "The color of the color\nwheel color", ":%s/colour/color/g<CR>", ["% and g.", ":%s/colour/color/g<CR>"]);
}

// t6-l3 ranges
{
  const t = lesson(tasks, "t6-l3");
  t("Replace \"a\" with \"b\" on lines 2 and 3 only.", "¤a\na\na\na", "a\nb\nb\na", ":2,3s/a/b/<CR>", ["Put the range before s.", ":2,3s/a/b/<CR>"]);
  t("Replace \"x\" with \"y\" from the current line to the end.", "x\n¤x\nx", "x\ny\ny", ":.,$s/x/y/<CR>", [". is this line, $ is the last line.", ":.,$s/x/y/<CR>"]);
  t("Select lines 2 and 3 with V, then substitute a → b in the selection.", "a\n¤a\na\na", "a\nb\nb\na", ["Vj:s/a/b/<CR>", ":2,3s/a/b/<CR>"], ["V, j, then : fills in '<,'>.", "Vj:s/a/b/<CR>"]);
  t("Comment out the first two lines with \"# \".", "¤a\nb\nc", "# a\n# b\nc", ":1,2s/^/# /<CR>", ["^ matches the start of the line.", ":1,2s/^/# /<CR>"]);
  t("Replace spaces with underscores on the three selected lines.", "¤a b\nc d\ne f\ng h", "a_b\nc_d\ne_f\ng h", ["Vjj:s/ /_/<CR>", ":1,3s/ /_/<CR>"], ["Visual selection plus :s.", "Vjj:s/ /_/<CR>"]);
  t("Replace \"a\" with \"b\" on this line and the next.", "a\n¤a\na\na", "a\nb\nb\na", [":.,+1s/a/b/<CR>", "Vj:s/a/b/<CR>"], [".,+1 means this line and one more.", ":.,+1s/a/b/<CR>"]);
  t("Change \"old\" to \"new\" in lines 2 to 4.", "¤old\nold\nold\nold\nold", "old\nnew\nnew\nnew\nold", ":2,4s/old/new/<CR>", [":2,4", ":2,4s/old/new/<CR>"]);
}

// t6-l4 regex basics
{
  const t = lesson(tasks, "t6-l4");
  t("Rename the variable \"id\" to \"userId\", but leave \"width\" alone.", "¤width = 10\nid = 3", "width = 10\nuserId = 3", ":%s/\\<id\\>/userId/<CR>", ["\\< and \\> match word boundaries.", ":%s/\\<id\\>/userId/<CR>"]);
  t("Swap the first and last name.", "¤John Smith", "Smith, John", ":s/\\(\\w\\+\\) \\(\\w\\+\\)/\\2, \\1/<CR>", ["Capture two words with \\(\\w\\+\\), then use \\2, \\1.", ":s/\\(\\w\\+\\) \\(\\w\\+\\)/\\2, \\1/<CR>"]);
  t("Wrap every number in brackets.", "¤a1 b22", "a[1] b[22]", ":s/\\d\\+/[&]/g<CR>", ["& in the replacement is the whole match.", ":s/\\d\\+/[&]/g<CR>"]);
  t("Put each item on its own line.", "¤a, b, c", "a,\nb,\nc", ":s/, /,\\r/g<CR>", ["\\r in the replacement is a line break.", ":s/, /,\\r/g<CR>"]);
  t("Remove the comment.", "¤x = 1 // comment", "x = 1", ":s/ \\/\\/.*//<CR>", ["Escape / as \\/ inside the pattern; .* matches the rest.", ":s/ \\/\\/.*//<CR>"]);
  t("Remove trailing whitespace from every line.", "¤a  \nb \nc", "a\nb\nc", ":%s/\\s\\+$//<CR>", ["\\s\\+$ is one or more spaces at the end of a line.", ":%s/\\s\\+$//<CR>"]);
  t("Replace every digit with X.", "¤v1.2.3", "vX.X.X", ":s/\\d/X/g<CR>", ["\\d is a digit.", ":s/\\d/X/g<CR>"]);
  t("Turn the function calls into method calls on obj.", "¤init()\nrun()", "obj.init()\nobj.run()", ":%s/^/obj./<CR>", ["^ is the start of the line.", ":%s/^/obj./<CR>"]);
}

// t6-l5 macros
{
  const t = lesson(tasks, "t6-l5");
  t("Turn each line into console.log(…); with a macro.", "¤log(a)\nlog(b)\nlog(c)", "console.log(a);\nconsole.log(b);\nconsole.log(c);", "qaIconsole.<Esc>A;<Esc>jq2@a", ["Record one line: I, A, then j. Play it on the other two.", "qaIconsole.<Esc>A;<Esc>jq2@a"]);
  t("Quote each word and add a comma.", "¤red\ngreen\nblue", "\"red\",\n\"green\",\n\"blue\",", "qqI\"<Esc>A\",<Esc>jq2@q", ["Two changes per line: that's macro territory.", "qqI\"<Esc>A\",<Esc>jq2@q"]);
  t("Make each line a key: value pair with a comma.", "¤alice 30\nbob 25\ncarol 41", "alice: 30,\nbob: 25,\ncarol: 41,", "qa0ea:<Esc>A,<Esc>jq2@a", ["Start the macro with 0 so it works wherever j leaves the cursor.", "qa0ea:<Esc>A,<Esc>jq2@a"]);
  t("Turn the items into unchecked tasks, using @@ for the last one.", "¤- milk\n- eggs\n- bread", "- [ ] milk\n- [ ] eggs\n- [ ] bread", "qw0la[ ] <Esc>jq@w@@", ["Start with 0, end with j. @@ replays the last macro.", "qw0la[ ] <Esc>jq@w@@"]);
  t("Add px to every number. Don't count the lines: use 99@a.", "¤10\n20\n30\n40\n50\n60", "10px\n20px\n30px\n40px\n50px\n60px", ["qaApx<Esc>jq99@a", "qaApx<Esc>jq5@a"], ["j fails on the last line, which stops the macro.", "qaApx<Esc>jq99@a"]);
  t("Mark every TODO as DONE with a macro that searches.", "¤# TODO: tests\nok\n# TODO: docs\nok\n# TODO: release", "# DONE: tests\nok\n# DONE: docs\nok\n# DONE: release", ["qa/TODO<CR>ciwDONE<Esc>q2@a", ":%s/TODO/DONE/<CR>"], ["A search inside the macro finds the next spot.", "qa/TODO<CR>ciwDONE<Esc>q2@a"]);
  t("Wrap each name in <li></li> tags.", "¤Ada\nGrace\nLinus", "<li>Ada</li>\n<li>Grace</li>\n<li>Linus</li>", "qaI<lt>li><Esc>A<lt>/li><Esc>jq2@a", ["I for the opening tag, A for the closing one.", "qaI<lt>li><Esc>A<lt>/li><Esc>jq2@a"], { autopairs: false });
}

export default tasks;

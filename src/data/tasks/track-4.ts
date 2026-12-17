import type { Task } from "../../types";
import { lesson } from "./dsl";

const tasks: Task[] = [];

// t4-l1 yank and put
{
  const t = lesson(tasks, "t4-l1");
  t("Duplicate the line.", "¤x = 1", "x = 1\nx = 1", "yyp", ["Yank the line, put it below.", "yyp"]);
  t("Swap the two lines.", "¤second\nfirst", "first\nsecond", "ddp", ["Delete the line, then put it below the next one.", "ddp"]);
  t("Fix the typo \"teh\".", "t¤eh", "the", "xp", ["Delete the e, put it after the h.", "xp"]);
  t("Copy \"foo \" and paste it before \"bar\".", "¤foo bar", "foo foo bar", "ywP", ["yw yanks the word and its space; P puts before the cursor.", "ywP"]);
  t("Copy the first line to the end of the file.", "¤header\nbody\nfooter", "header\nbody\nfooter\nheader", "yyGp", ["yy, G, p.", "yyGp"]);
  t("Copy from the cursor to the end of the line and paste it at the end.", "x¤yz", "xyzyz", "Y$p", ["Y is y$ in Neovim.", "Y$p"]);
  t("Move the first line below the third.", "¤c\na\nb", "a\nb\nc", "ddjp", ["dd, then move down and put.", "ddjp"]);
  t("Copy the first line below the second.", "¤A\nB", "A\nB\nA", ["yyjp", "yyGp"], ["Linewise text is put below the current line.", "yyjp"]);
  t("Make \"ha\" into \"hahaha\".", "¤ha", "hahaha", "Y$2p", ["p takes a count.", "Y$2p"]);
  t("Copy the import line and put it above the first line.", "import os\n¤import sys", "import sys\nimport os\nimport sys", "yyggP", ["P puts a line above.", "yyggP"]);
}

// t4-l2 visual mode
{
  const t = lesson(tasks, "t4-l2");
  t("Delete the two \"remove\" lines with Visual Line mode.", "keep\n¤remove\nremove\nkeep", "keep\nkeep", ["Vjd", "2dd"], ["V selects lines, j extends, d deletes.", "Vjd"]);
  t("Select \"big \" with v and delete it.", "a ¤big dog", "a dog", ["v3ld", "dw"], ["v, extend with motions, then d.", "v3ld"]);
  t("Yank the three lines and paste them at the end.", "¤a\nb\nc\nend", "a\nb\nc\nend\na\nb\nc", "VjjyGp", ["V, jj, y, then G and p.", "VjjyGp"]);
  t("Change \"quick brown\" to \"slow\".", "the ¤quick brown fox", "the slow fox", "veecslow<Esc>", ["Select two words with v e e, then c.", "veecslow<Esc>"]);
  t("Delete from the cursor to the end of the line using Visual mode.", "Keep this. ¤Drop this.", "Keep this. ", ["v$d", "D"], ["v$ selects to the end of the line.", "v$d"]);
  t("Delete everything from the cursor up to and including the \"x\".", "ab¤cdexfg", "abfg", ["vfxd", "dfx"], ["Visual mode works with f.", "vfxd"]);
  t("Duplicate the whole function below itself.", "¤function a() {\n  return 1;\n}", "function a() {\n  return 1;\n}\nfunction a() {\n  return 1;\n}", "VjjyGp", ["Select the three lines, yank, go to the end, put.", "VjjyGp"]);
  t("Replace the line with \"new\" using Visual Line mode.", "¤old", "new", ["Vcnew<Esc>", "ccnew<Esc>"], ["V then c.", "Vcnew<Esc>"]);
  t("Yank the word \"world\" and put it after \"hello \".", "hello \n¤world", "hello world\nworld", "veyk$p", ["v e y yanks the word; k $ p puts it at the end of the first line.", "veyk$p"]);
}

// t4-l3 visual block
{
  const t = lesson(tasks, "t4-l3");
  t("Delete the \"- \" column.", "¤- a\n- b\n- c", "a\nb\nc", "<C-v>jjld", ["Ctrl-v selects a block.", "<C-v>jjld"]);
  t("Replace the dashes with \"*\".", "¤- a\n- b\n- c", "* a\n* b\n* c", "<C-v>jjr*", ["r replaces every selected character.", "<C-v>jjr*"]);
  t("Capitalise the first letter of every line.", "¤alpha\nbeta\ngamma", "Alpha\nBeta\nGamma", "<C-v>jjU", ["U uppercases the block.", "<C-v>jjU"]);
  t("Delete the numbering.", "¤1. one\n2. two\n3. three", "one\ntwo\nthree", "<C-v>jj2ld", ["Select three characters wide, three lines tall.", "<C-v>jj2ld"]);
  t("Lowercase the variable names.", "¤A = 1\nB = 2", "a = 1\nb = 2", "<C-v>ju", ["u lowercases.", "<C-v>ju"]);
  t("Delete everything after the colons.", "a:¤ 1\nb: 2\nc: 3", "a:\nb:\nc:", "<C-v>jj$d", ["$ extends the block to the end of every line.", "<C-v>jj$d"]);
  t("Toggle the case of the first two columns.", "¤ab x\nCD y", "AB x\ncd y", "<C-v>jl~", ["~ toggles case.", "<C-v>jl~"]);
  t("Replace the middle column with \"|\".", "a¤ b\nc d\ne f", "a|b\nc|d\ne|f", "<C-v>jjr|", ["A one-column block, then r.", "<C-v>jjr|"]);
}

// t4-l4 swap and tweak
{
  const t = lesson(tasks, "t4-l4");
  t("Replace \"blue\" with \"red\" by yanking and putting over a selection.", "color = ¤red\nshade = blue", "color = red\nshade = red", "yejvep", ["Yank the word, select the other with v e, then p.", "yejvep"]);
  t("You yank \"X\", then delete the junk line. Put the yanked line, not the junk, below.", "¤X\njunk", "X\nX", "yyjdd\"0p", ["Register 0 keeps the last yank even after deletes.", "yyjdd\"0p"]);
  t("Delete \"big red \" by selecting from the middle and swapping ends with o.", "the bi¤g red dog", "the dog", "veobhd", ["o moves the cursor to the other end of the selection.", "veobhd"]);
  t("Replace both x's with \"value\" (Visual P keeps the register).", "¤value x x", "value value value", "yewvPwvP", ["Visual p would put the replaced x into the register; P doesn't. (A one-letter word needs just v.)", "yewvPwvP"]);
  t("Replace \"old\" with the yanked word \"new\".", "¤new old", "new new", "yewvep", ["Yank, select, put.", "yewvep"]);
  t("Replace the bad line with the good one.", "¤good\nbad", "good\ngood", "yyjVp", ["V then p replaces the line.", "yyjVp"]);
  t("Indent the two lines twice (LazyVim keeps the selection after >).", "¤a\nb", "    a\n    b", ["Vj>><Esc>", "2>>."], ["Press > twice while the lines are selected.", "Vj>><Esc>"]);
}

// t4-l5 registers
{
  const t = lesson(tasks, "t4-l5");
  t("Yank this line into register a.", "¤config = 1", "config = 1", "\"ayy", ["Prefix the yank with \"a.", "\"ayy"], { goalRegisters: { a: "config = 1" } });
  t("Yank the first line into register a, then paste it from a at the end of the file.", "¤header\nbody", "header\nbody\nheader", "\"ayyG\"ap", ["\"ayy, G, then \"ap.", "\"ayyG\"ap"], { goalRegisters: { a: "header" } });
  t("Put beta then alpha below \"end\", using a register for each.", "¤alpha\nbeta\nend", "alpha\nbeta\nend\nbeta\nalpha", "\"ayyj\"byyG\"bp\"ap", ["Yank alpha into a and beta into b, then paste b and a at the end.", "\"ayyj\"byyG\"bp\"ap"]);
  t("Collect both TODO lines in register a (append with \"A), then paste them at the end.", "¤TODO one\ncode\nTODO two\nend", "TODO one\ncode\nTODO two\nend\nTODO one\nTODO two", "\"ayyjj\"AyyG\"ap", ["\"ayy on the first, \"Ayy on the second appends.", "\"ayyjj\"AyyG\"ap"]);
  t("Copy the first line, delete the junk line, then paste your copy (not the junk).", "¤hello\njunk", "hello\nhello", ["yyjdd\"0p", "yyj\"_ddp"], ["The delete replaced your unnamed register, but \"0 still has the yank.", "yyjdd\"0p"]);
  t("Delete the junk line without losing your copy, then paste the copy below \"end\".", "¤copy me\njunk\nend", "copy me\nend\ncopy me", ["yyj\"_ddp", "yyjdd\"0p"], ["\"_dd deletes into the black hole.", "yyj\"_ddp"]);
  t("Delete the first two lines one at a time, then bring back the first one below \"end\".", "¤first\nsecond\nend", "end\nfirst", "dddd\"2p", ["Each dd shifts the older delete from \"1 to \"2.", "dddd\"2p"]);
  t("Yank the word \"total\" into register t and paste it at the end of the second line.", "¤total = 5\nsum: ", "total = 5\nsum: total", "\"tyiwj$\"tp", ["\"tyiw, then move to the end of the next line and \"tp.", "\"tyiwj$\"tp"]);
}

export default tasks;

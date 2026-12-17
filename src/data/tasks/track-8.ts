// Track 8: real-world edits. Each lesson is one everyday file, fixed in small realistic steps that
// mix skills from the earlier tracks.

import type { Task } from "../../types";
import { lesson } from "./dsl";

const tasks: Task[] = [];

// t8-l1 fix broken JSON
{
  const t = lesson(tasks, "t8-l1");
  const json = { filename: "package.json" };
  t("Add the missing comma after the name.", "{\n¤  \"name\": \"vimgame\"\n  \"version\": \"1.0\"\n}", "{\n  \"name\": \"vimgame\",\n  \"version\": \"1.0\"\n}", "A,<Esc>", ["A appends at the end of the line.", "A,<Esc>"], json);
  t("JSON needs double quotes: fix the single-quoted value.", "{\n¤  \"port\": '8080'\n}", "{\n  \"port\": \"8080\"\n}", ["f'r\";.", "gsr'\""], ["f' finds the quote, r\" replaces it, ; and . do the other one.", "f'r\";."], json);
  t("Remove the trailing comma: JSON doesn't allow it.", "{\n  \"a\": 1,\n¤  \"debug\": false,\n}", "{\n  \"a\": 1,\n  \"debug\": false\n}", "$x", ["$ then x.", "$x"], json);
  t("The key is missing its quotes. Add them.", "{\n  ¤retries: 3\n}", "{\n  \"retries\": 3\n}", ["gsaiw\"", "ciw\"retries\"<Esc>"], ["Surround the word with gsaiw\" (or just retype it).", "gsaiw\""], json);
  t("Change the version to 2.0.", "{\n  \"version\": \"¤1.0\"\n}", "{\n  \"version\": \"2.0\"\n}", "ci\"2.0<Esc>", ["ci\" changes inside the quotes.", "ci\"2.0<Esc>"], json);
  t("Delete the whole \"debug\" entry.", "{\n  \"a\": 1,\n¤  \"debug\": true,\n  \"b\": 2\n}", "{\n  \"a\": 1,\n  \"b\": 2\n}", "dd", ["dd deletes the line.", "dd"], json);
  t("Empty the tags list.", "{\n  \"tags\": [\"a\", \"b\", \"c\"]¤\n}", "{\n  \"tags\": []\n}", ["di[", "F[di["], ["di[ works from anywhere on the line in LazyVim.", "di["], json);
}

// t8-l2 tidy a Python function
{
  const t = lesson(tasks, "t8-l2");
  const py = { filename: "cart.py" };
  const fn = (cur: string) => cur;
  t("Rename result to subtotal everywhere.",
    fn("def total(items, tax):\n    ¤result = 0\n    for item in items:\n        result += item.price\n    return result * (1 + tax)"),
    "def total(items, tax):\n    subtotal = 0\n    for item in items:\n        subtotal += item.price\n    return subtotal * (1 + tax)",
    ["*Nciwsubtotal<Esc>n.n.", ":%s/result/subtotal/g<CR>"], ["* searches for the word, ciw changes it, n. does the rest.", "*Nciwsubtotal<Esc>n.n."], py);
  t("Delete the debug print.", "def f(x):\n¤    y = x * 2\n    print(\"debug\", y)\n    return y", "def f(x):\n    y = x * 2\n    return y", ["jdd", "/print<CR>dd"], ["It's one line down.", "jdd"], py);
  t("Comment out the debug print instead (Python uses #).", "def f(x):\n    y = x * 2\n¤    print(\"debug\", y)\n    return y", "def f(x):\n    y = x * 2\n    # print(\"debug\", y)\n    return y", "gcc", ["gcc picks # for Python files.", "gcc"], py);
  t("Give tax a default of 0.2.", "¤def total(items, tax):\n    pass", "def total(items, tax=0.2):\n    pass", "f)i=0.2<Esc>", ["f) then insert before it.", "f)i=0.2<Esc>"], py);
  t("Change the message string to \"done\".", "def run():\n¤    log(\"starting the job\")", "def run():\n    log(\"done\")", ["ciqdone<Esc>", "ci\"done<Esc>"], ["The string is found ahead on the line.", "ciqdone<Esc>"], py);
  t("Delete the whole for loop (two lines).", "def f(xs):\n    n = 0\n¤    for x in xs:\n        n += x\n    return n", "def f(xs):\n    n = 0\n    return n", ["dj", "2dd"], ["d with j takes this line and the next.", "dj"], py);
  t("Divide the tax by 100 inside the parentheses.", "    ¤return subtotal * (1 + tax)", "    return subtotal * (1 + tax / 100)", "f)i / 100<Esc>", ["f) finds the closing parenthesis.", "f)i / 100<Esc>"], py);
  t("Remove the unused second argument.", "def area(¤w, unused, h):\n    return w * h", "def area(w, h):\n    return w * h", ["Wdaa", "f,wdaa"], ["W to the next argument, daa deletes it with its comma.", "Wdaa"], py);
}

// t8-l3 commit messages
{
  const t = lesson(tasks, "t8-l3");
  const msg = { filename: "COMMIT_EDITMSG" };
  t("Use the imperative mood: \"fixed\" should be \"Fix\".", "¤fixed login bug\n\n- handle empty passwords", "Fix login bug\n\n- handle empty passwords", "ciwFix<Esc>", ["ciw replaces the word.", "ciwFix<Esc>"], msg);
  t("Fix the typo \"teh\".", "¤Fix teh login bug", "Fix the login bug", ["fexp", "/teh<CR>lxp"], ["Put the cursor on the e and swap it with xp.", "fexp"], msg);
  t("Subject lines don't end with a period. Remove it.", "¤Fix the login bug.\n\nDetails here.", "Fix the login bug\n\nDetails here.", "$x", ["$x.", "$x"], msg);
  t("Use - for the bullets instead of *.", "Fix login\n\n¤* handle empty passwords\n* retry twice", "Fix login\n\n- handle empty passwords\n- retry twice", "r-j.", ["r- then j and dot.", "r-j."], msg);
  t("Add a body line, \"Users could not log in.\", with a blank line after it.", "¤Fix login\n\n- retry twice", "Fix login\n\nUsers could not log in.\n\n- retry twice", "joUsers could not log in.<CR><Esc>", ["o opens a line; Enter adds the blank one.", "joUsers could not log in.<CR><Esc>"], msg);
  t("Delete the last bullet.", "Fix login\n\n- a\n- b\n¤- c", "Fix login\n\n- a\n- b", "dd", ["dd.", "dd"], msg);
  t("Join the two bullet lines into one.", "Fix login\n\n¤- handle empty and\n  missing passwords", "Fix login\n\n- handle empty and missing passwords", "J", ["J joins the next line and squeezes its indent.", "J"], msg);
}

// t8-l4 merge conflicts
{
  const t = lesson(tasks, "t8-l4");
  const js = { filename: "config.js" };
  const conflict = "const a = 1;\n¤<<<<<<< HEAD\nconst b = 2;\n=======\nconst b = 3;\n>>>>>>> feature\nconst c = 4;";
  t("Keep our side (HEAD) and remove the rest of the conflict.", conflict, "const a = 1;\nconst b = 2;\nconst c = 4;", ["ddjd2j", "ddj3dd"], ["Delete the <<< line, then the === line and the two below it.", "ddjd2j"], js);
  t("Keep their side (feature).", conflict, "const a = 1;\nconst b = 3;\nconst c = 4;", ["d2jjdd", "3ddjdd"], ["Delete from <<< through ===, then the >>> line.", "d2jjdd"], js);
  t("Keep both sides: delete just the three marker lines.", conflict, "const a = 1;\nconst b = 2;\nconst b = 3;\nconst c = 4;", "ddjddjdd", ["dd, j, dd, j, dd.", "ddjddjdd"], js);
  t("Jump to the conflict with a search, then keep ours.", "¤const a = 1;\nconst x = 0;\nconst y = 0;\n<<<<<<< HEAD\nconst b = 2;\n=======\nconst b = 3;\n>>>>>>> feature", "const a = 1;\nconst x = 0;\nconst y = 0;\nconst b = 2;", ["/<lt><lt><CR>ddjd2j", "3jddjd2j"], ["Search for <<, then resolve.", "/<lt><lt><CR>ddjd2j"], js);
  t("The two sides differ by one value. Keep ours but take their 30.", "¤<<<<<<< HEAD\ntimeout: 10, retries: 3\n=======\ntimeout: 30, retries: 1\n>>>>>>> feature", "timeout: 30, retries: 3", ["ddjd2j20<C-a>", "ddjd2jf1ciw30<Esc>"], ["Resolve to ours, then 20<C-a> adds 20 to the next number.", "ddjd2j20<C-a>"], js);
  t("Keep ours in a conflict inside a function (mind the indent).", "function f() {\n¤<<<<<<< HEAD\n  return 1;\n=======\n  return 2;\n>>>>>>> feature\n}", "function f() {\n  return 1;\n}", ["ddjd2j", "ddj3dd"], ["Same keys as before: markers are whole lines.", "ddjd2j"], js);
}

// t8-l5 CSV to objects
{
  const t = lesson(tasks, "t8-l5");
  const js = { filename: "users.js", autopairs: false };
  t("Turn the CSV header into a comment.", "¤name,age\nalice,30", "// name,age\nalice,30", "gcc", ["gcc uses // in a .js file.", "gcc"], js);
  t("Split the row at the comma: name on one line, age on the next.", "¤alice,30", "alice\n30", "f,r<CR>", ["r<CR> replaces a character with a line break.", "f,r<CR>"], js);
  t("Quote the name: alice,30 becomes \"alice\",30.", "¤alice,30", "\"alice\",30", ["gsat,\"", "i\"<Esc>f,i\"<Esc>"], ["gsa with the motion t, surrounds up to the comma.", "gsat,\""], js);
  t("Make the row an object: { name: \"alice\", age: 30 },", "¤alice,30", "{ name: \"alice\", age: 30 },", "I{ name: \"<Esc>f,i\"<Esc>la age: <Esc>A },<Esc>", ["Insert the start with I, then work along the line.", "I{ name: \"<Esc>f,i\"<Esc>la age: <Esc>A },<Esc>"], js);
  t("Do it for all three rows with a macro.", "¤alice,30\nbob,25\ncarol,41", "{ name: \"alice\", age: 30 },\n{ name: \"bob\", age: 25 },\n{ name: \"carol\", age: 41 },",
    "qaI{ name: \"<Esc>f,i\"<Esc>la age: <Esc>A },<Esc>jq2@a", ["Record the first row with qa … jq, then 2@a.", "qaI{ name: \"<Esc>f,i\"<Esc>la age: <Esc>A },<Esc>jq2@a"], js);
  t("Wrap the rows in an array: add const users = [ above and ]; below.", "¤{ a: 1 },\n{ b: 2 },", "const users = [\n{ a: 1 },\n{ b: 2 },\n];", "Oconst users = [<Esc>Go];<Esc>", ["O opens above, G and o below the last line.", "Oconst users = [<Esc>Go];<Esc>"], js);
  t("Indent the rows inside the array.", "const users = [\n¤{ a: 1 },\n{ b: 2 },\n];", "const users = [\n  { a: 1 },\n  { b: 2 },\n];", [">j", ">>j."], ["> is an operator: >j indents two lines.", ">j"], js);
}

export default tasks;

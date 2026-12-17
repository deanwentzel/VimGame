import type { Task } from "../../types";
import { lesson } from "./dsl";

const tasks: Task[] = [];

// t5-l1 words and paragraphs
{
  const t = lesson(tasks, "t5-l1");
  t("Change \"count\" to \"total\" from the middle of the word.", "let co¤unt = 1", "let total = 1", "ciwtotal<Esc>", ["ciw works anywhere in the word.", "ciwtotal<Esc>"]);
  t("Delete \"very\" and one space.", "a ve¤ry big dog", "a big dog", "daw", ["daw takes the word and its space.", "daw"]);
  t("Delete just the word inside the parentheses.", "foo(ba¤r)", "foo()", "diw", ["diw leaves everything around the word.", "diw"]);
  t("Delete the middle paragraph.", "a\nb\n\n¤c\nd\n\ne", "a\nb\n\ne", "dap", ["dap deletes the paragraph and the blank line after it.", "dap"]);
  t("Copy the function (with the blank line) and put the copy after the blank line.", "function a() {\n  ret¤urn 1;\n}\n\nend", "function a() {\n  return 1;\n}\n\nfunction a() {\n  return 1;\n}\n\nend", "yap}p", ["yap, then } to the blank line, then p.", "yap}p"]);
  t("Replace the paragraph with \"TODO\".", "x = 1\ny¤ = 2\n\nz", "TODO\n\nz", "cipTODO<Esc>", ["cip changes the lines of the paragraph.", "cipTODO<Esc>"]);
  t("Delete the function name (underscores are part of a word).", "save_and_qu¤it()", "()", "diw", ["_ counts as a word character.", "diw"]);
  t("Delete the last word; daw takes the space before it at the end of a line.", "one two thr¤ee", "one two", "daw", ["daw at the end of a line.", "daw"]);
  t("Change \"Bob\" to \"Alice\".", "Hello, B¤ob!", "Hello, Alice!", "ciwAlice<Esc>", ["The comma and ! are not part of the word.", "ciwAlice<Esc>"]);
  t("Delete both lines of the first block.", "x = 1¤\ny = 2\n\nz = 3", "z = 3", "dap", ["dap includes the blank line.", "dap"]);
}

// t5-l2 quotes
{
  const t = lesson(tasks, "t5-l2");
  t("Change \"hello\" to \"world\".", "x = \"hel¤lo\"", "x = \"world\"", "ci\"world<Esc>", ["ci\" changes inside the quotes.", "ci\"world<Esc>"]);
  t("Change the string to \"Bye\" without moving first.", "¤const msg = \"Hello\";", "const msg = \"Bye\";", "ci\"Bye<Esc>", ["ci\" finds the next string on the line.", "ci\"Bye<Esc>"]);
  t("Empty the string.", "url = \"http://¤old\"", "url = \"\"", "di\"", ["di\" keeps the quotes.", "di\""]);
  t("Delete the string, its quotes and the space after it.", "say \"h¤i\" now", "say now", "da\"", ["da\" takes the trailing space too.", "da\""]);
  t("Change 'bob' to 'alice'.", "name = 'bo¤b'", "name = 'alice'", "ci'alice<Esc>", ["Same idea with single quotes.", "ci'alice<Esc>"]);
  t("Empty the single-quoted string.", "x = '¤y';", "x = '';", "di'", ["di' keeps the quotes.", "di'"]);
  t("Change the second string to \"z\".", "a(\"x\", \"¤y\")", "a(\"x\", \"z\")", "ci\"z<Esc>", ["Works on the string the cursor is in.", "ci\"z<Esc>"]);
  t("Empty the template string.", "msg = `hi ${n¤ame}`", "msg = ``", "di`", ["Backticks work too.", "di`"]);
  t("Replace the message, starting from the start of the line.", "¤console.log(\"debug: x\");", "console.log(\"done\");", "ci\"done<Esc>", ["ci\" jumps to the string.", "ci\"done<Esc>"]);
}

// t5-l3 brackets
{
  const t = lesson(tasks, "t5-l3");
  t("Replace the arguments with \"x\".", "foo(a, ¤b)", "foo(x)", "ci(x<Esc>", ["ci( changes inside the parentheses.", "ci(x<Esc>"]);
  t("Remove the arguments.", "foo(a, ¤b)", "foo()", "di(", ["di( keeps the parentheses.", "di("]);
  t("Change the index to \"i\".", "x = arr[¤0]", "x = arr[i]", "ci[i<Esc>", ["ci[ for square brackets.", "ci[i<Esc>"]);
  t("Empty the object.", "{ a: ¤1 }", "{}", "di{", ["di{ for braces.", "di{"]);
  t("Delete the parentheses and what's in them.", "call(¤x) + 1", "call + 1", "da(", ["da( includes the brackets.", "da("]);
  t("Empty the function body.", "function f() {\n  a();\n  b¤();\n}", "function f() {\n}", "di{", ["di{ works across lines.", "di{"]);
  t("Empty the outer call with a count.", "f(g(¤x))", "f()", "2di(", ["A count selects the next level out.", "2di("]);
  t("Change the type parameters to \"K, V\".", "Map<String, ¤Int>", "Map<K, V>", "ci<K, V<Esc>", ["ci< for angle brackets.", "ci<K, V<Esc>"]);
  t("Delete the index and its brackets.", "list[¤1] = 2", "list = 2", "da[", ["da[ includes the brackets.", "da["]);
  t("Change the condition to \"ready\".", "if (user && user.act¤ive) {", "if (ready) {", "cibready<Esc>", ["ib is the same as i(.", "cibready<Esc>"]);
}

// t5-l4 tags
{
  const t = lesson(tasks, "t5-l4");
  t("Change the bold text to \"new\".", "<b>ol¤d</b>", "<b>new</b>", "citnew<Esc>", ["cit changes inside a tag.", "citnew<Esc>"]);
  t("Empty the paragraph.", "<p>Hel¤lo</p>", "<p></p>", "dit", ["dit deletes the content.", "dit"]);
  t("Delete the whole italic element.", "x <i>y¤</i> z", "x  z", "dat", ["dat deletes the element including its tags.", "dat"]);
  t("Rename the link text to \"Start\".", "<li><a href=\"/\">Ho¤me</a></li>", "<li><a href=\"/\">Start</a></li>", "citStart<Esc>", ["The innermost tag around the cursor.", "citStart<Esc>"]);
  t("Empty the div, not just the span.", "<div><span>x¤</span></div>", "<div></div>", "2dit", ["A count goes out one level.", "2dit"]);
  t("Delete the heading element completely.", "<h1>Ti¤tle</h1>", "", "dat", ["dat.", "dat"]);
  t("Change the button label to \"Save\".", "<button class=\"btn\">Sub¤mit</button>", "<button class=\"btn\">Save</button>", "citSave<Esc>", ["cit.", "citSave<Esc>"]);
}

// t5-l5 combining objects with dot
{
  const t = lesson(tasks, "t5-l5");
  t("Change both strings to \"x\".", "¤log(\"a\"); log(\"b\");", "log(\"x\"); log(\"x\");", "ci\"x<Esc>2f\".", ["Change one, put the cursor on the next opening quote, repeat with . (Between two strings, ci\" would take the text between them.)", "ci\"x<Esc>2f\"."]);
  t("Rename both \"tmp\" to \"val\".", "t¤mp = 1\nprint(tmp)", "val = 1\nprint(val)", "*ciwval<Esc>n.", ["* finds the next tmp; after the change, n goes to the other one.", "*ciwval<Esc>n."]);
  t("Empty all three strings.", "¤a = \"1\"; b = \"2\"; c = \"3\"", "a = \"\"; b = \"\"; c = \"\"", "di\"f\".f\".", ["di\" then f\" to the next opening quote and repeat.", "di\"f\".f\"."]);
  t("Empty every argument list.", "¤a(1) b(2) c(3)", "a() b() c()", "f(di(;.;.", ["f( to get inside, di(, then ; and .", "f(di(;.;."]);
  t("Delete \"two\" and \"three\".", "one t¤wo three four", "one four", ["daw.", "bd2w"], ["daw, then . deletes the next word.", "daw."]);
  t("Change each \"foo\" to \"bar\".", "¤foo x foo y foo", "bar x bar y bar", "ciwbar<Esc>2w.2w.", ["ciw, move two words, repeat.", "ciwbar<Esc>2w.2w."]);
  t("Empty both function bodies.", "function a() {\n  one();\n}\nfunction b() {\n  tw¤o();\n}", "function a() {\n}\nfunction b() {\n}", "di{ggj.", ["di{ in one, move inside the other, repeat.", "di{ggj."]);
}

// t5-l6 LazyVim (mini.ai) text objects
{
  const t = lesson(tasks, "t5-l6");
  t("Delete the second argument (with its comma).", "draw(x, ¤y, color)", "draw(x, color)", "daa", ["aa is an argument plus its separator.", "daa"]);
  t("Delete the last argument.", "send(msg, ¤retries)", "send(msg)", "daa", ["On the last argument, aa takes the comma before it.", "daa"]);
  t("Change \"guest\" to \"admin\".", "¤login(\"guest\", pw)", "login(\"admin\", pw)", ["ciqadmin<Esc>", "ci\"admin<Esc>"], ["ciq changes inside the next quotes, whatever kind.", "ciqadmin<Esc>"]);
  t("Change the middle list item to 5.", "xs = [1, ¤2, 3]", "xs = [1, 5, 3]", ["cia5<Esc>", "r5"], ["cia changes one item.", "cia5<Esc>"]);
  t("Empty the string, whatever its quotes.", "¤msg = `hello`", "msg = ``", "diq", ["q is any quote and looks ahead on the line.", "diq"]);
  t("Empty the innermost brackets around the cursor.", "grid[(¤row + 1)]", "grid[()]", "dib", ["b is any bracket; the innermost wins.", "dib"]);
  t("Remove the whole max(...) call.", "¤total = max(a, b) + 1", "total =  + 1", "dau", ["u is a function call; au includes the name.", "dau"]);
  t("Change the port number to 9000.", "¤port = 8080", "port = 9000", ["cid9000<Esc>", "wwcw9000<Esc>"], ["d is a number; it looks ahead too.", "cid9000<Esc>"]);
  t("Rename the User part of getUserName to Account.", "get¤UserName", "getAccountName", "cieAccount<Esc>", ["e is one part of a camelCase name.", "cieAccount<Esc>"]);
  t("Change the arguments of the call to x.", "¤print(a, b)", "print(x)", ["ciux<Esc>", "ci(x<Esc>"], ["iu is inside the function call's parentheses.", "ciux<Esc>"]);
}

// t5-l7 surround (mini.surround)
{
  const t = lesson(tasks, "t5-l7");
  t("Put double quotes around the word.", "name = ¤admin", "name = \"admin\"", "gsaiw\"", ["gsa, a text object, then the character.", "gsaiw\""]);
  t("Wrap everything after the = in parentheses (no spaces).", "x = ¤a + b", "x = (a + b)", ["gsa$)", "C(a + b)<Esc>"], ["A closing ) adds no spaces.", "gsa$)"], { autopairs: false });
  t("Remove the quotes around \"hi\".", "say(\"¤hi\")", "say(hi)", "gsd\"", ["gsd plus the character to delete.", "gsd\""]);
  t("Remove the brackets but keep the list items.", "[¤1, 2, 3]", "1, 2, 3", "gsd]", ["gsd] deletes the pair.", "gsd]"]);
  t("Swap the single quotes for double quotes.", "title = '¤Vim'", "title = \"Vim\"", "gsr'\"", ["gsr, the old character, the new one.", "gsr'\""]);
  t("Change the parentheses to square brackets.", "items(¤0)", "items[0]", "gsr)]", ["Closing characters, no spaces.", "gsr)]"]);
  t("Add spaced braces around the word.", "¤value", "{ value }", "gsaiw{", ["An opening { adds spaces inside.", "gsaiw{"]);
  t("Make both words bold with *, using dot for the second.", "¤red blue", "*red* *blue*", "gsaiw*W.", ["After gsa the cursor is on the new *, so W gets to the next word.", "gsaiw*W."]);
  t("Remove the quotes from the start of the line (they're found ahead).", "¤msg = 'hello'", "msg = hello", ["gsd'", "gsdq"], ["The pair doesn't have to be around the cursor.", "gsd'"]);
}

export default tasks;

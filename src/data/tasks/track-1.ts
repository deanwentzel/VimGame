import type { Task } from "../../types";
import { lesson } from "./dsl";

const tasks: Task[] = [];

// t1-l1 Normal vs Insert mode
{
  const t = lesson(tasks, "t1-l1");
  t("Add a semicolon to the end of the line.", "¤let x = 10", "let x = 10;", "A;<Esc>", ["A appends at the end of the line.", "A;<Esc>"]);
  t("Insert the word \"very \" before \"fast\".", "a ¤fast car", "a very fast car", "ivery <Esc>", ["i inserts before the cursor.", "ivery <Esc>"]);
  t("Make \"cat\" plural.", "two ca¤t sleep", "two cats sleep", "as<Esc>", ["a appends after the cursor.", "as<Esc>"]);
  t("Comment out the line with \"// \" at its start.", "  console.log(x¤)", "  // console.log(x)", "I// <Esc>", ["I inserts before the first non-blank character, wherever the cursor is.", "I// <Esc>"]);
  t("Add a new line below: const b = 2;", "const a = 1;¤", "const a = 1;\nconst b = 2;", "oconst b = 2;<Esc>", ["o opens a line below.", "oconst b = 2;<Esc>"]);
  t("Add a line above: total = 0", "print(tot¤al)", "total = 0\nprint(total)", "Ototal = 0<Esc>", ["O opens a line above.", "Ototal = 0<Esc>"], { autopairs: false });
  t("Add \"sys\" to the import.", "¤import os", "import os, sys", "A, sys<Esc>", ["Append at the end of the line.", "A, sys<Esc>"]);
  t("Turn the line into \"# hello world!\" (keep the indent).", "  hello wo¤rld", "  # hello world!", "I# <Esc>A!<Esc>", ["Use I for the start and A for the end.", "I# <Esc>A!<Esc>"]);
  t("Add a return statement inside the function.", "function one() {¤\n}", "function one() {\n  return 1;\n}", "oreturn 1;<Esc>", ["o after a { line indents automatically.", "oreturn 1;<Esc>"]);
}

// t1-l2 Save and quit
{
  const t = lesson(tasks, "t1-l2");
  t("Save the file.", "hello wor¤ld", "hello world", ":w<CR>", ["Type :w and press Enter.", ":w<CR>"], { startModified: true, savedText: "hello", goalEvents: ["write"], goalModified: false });
  t("Add \"!\" to the end of the line, then save.", "¤Ship it", "Ship it!", "A!<Esc>:w<CR>", ["Append, Escape, then :w.", "A!<Esc>:w<CR>"], { goalEvents: ["write"], goalModified: false });
  t("Save and quit in one command.", "done¤", "done", ":wq<CR>", ["One command does both: write and quit.", ":wq<CR>"], { startModified: true, savedText: "", goalEvents: ["write", "quit"] });
  t("Save and quit with the two-key Normal-mode shortcut.", "fin¤al", "final", ["ZZ", ":x<CR>"], ["Two capital letters.", "ZZ"], { startModified: true, savedText: "draft", goalEvents: ["write", "quit"] });
  t("Quit. There are no unsaved changes.", "read¤ only", "read only", ":q<CR>", ["Quit is :q.", ":q<CR>"], { goalEvents: ["quit"] });
  t("Append \" done\" and save without leaving Insert mode first (LazyVim).", "¤task", "task done", "A done<C-s>", ["LazyVim maps Ctrl-s to save, even in Insert mode.", "A done<C-s>"], { goalEvents: ["write"], goalModified: false });
  t("Add \" (v2)\" at the end, then save and quit with :x.", "¤notes", "notes (v2)", "A (v2)<Esc>:x<CR>", ["Append the text, Escape, then :x.", "A (v2)<Esc>:x<CR>"], { autopairs: true, goalEvents: ["write", "quit"] });
  t("Add a line \"end\" below and save with Ctrl-s.", "be¤gin", "begin\nend", "oend<C-s>", ["o, type, then Ctrl-s saves and leaves Insert mode.", "oend<C-s>"], { goalEvents: ["write"], goalModified: false });
}

// t1-l3 Quit without saving
{
  const t = lesson(tasks, "t1-l3");
  t("Quit without saving the changes.", "oops, typ¤o", "oops, typo", ":q!<CR>", ["Add ! to force the quit.", ":q!<CR>"], { startModified: true, savedText: "fine", goalEvents: ["quit"] });
  t("Quit without saving using the two-key Normal-mode shortcut.", "bro¤ken", "broken", ["ZQ", ":q!<CR>"], ["Z then Q.", "ZQ"], { startModified: true, savedText: "ok", goalEvents: ["quit"] });
  t("Throw away your changes and reload the saved file.", "hello wrold!!¤", "hello world", ":e!<CR>", ["Edit the file again, forcing it: :e!", ":e!<CR>"], { startModified: true, savedText: "hello world", goalModified: false });
  t("Revert to the saved file, add \";\" at the end, and save.", "let x = 10000¤00", "let x = 1;", ":e!<CR>A;<Esc>:w<CR>", ["First :e!, then append, then :w.", ":e!<CR>A;<Esc>:w<CR>"], { startModified: true, savedText: "let x = 1", goalEvents: ["write"], goalModified: false });
  t("Quit everything without saving.", "garbage ¤text", "garbage text", [":qa!<CR>", ":q!<CR>"], ["qa = quit all, ! = discard.", ":qa!<CR>"], { startModified: true, savedText: "", goalEvents: ["quit"] });
  t("These edits were a mistake. Restore the file as it was saved.", "const a = 1;\nconst b = 2;¤\nDELETE ME", "const a = 1;\nconst b = 2;", ":e!<CR>", ["Reload the file from disk.", ":e!<CR>"], { startModified: true, savedText: "const a = 1;\nconst b = 2;", goalModified: false });
  t("Revert the file, then quit.", "brok¤en", "fine", ":e!<CR>:q<CR>", ["After :e! nothing is modified, so :q works.", ":e!<CR>:q<CR>"], { startModified: true, savedText: "fine", goalEvents: ["quit"], goalModified: false });
}

export default tasks;

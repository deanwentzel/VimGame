// Track 7: LazyVim workspace tasks (spec §9.5). Goals are workspace assertions.

import type { WsGoal, WsSetup, WsTask } from "../../types";
import { tokenize } from "../../vim/keys";
import { countKeystrokes } from "../../vim/keycount";

const tasks: WsTask[] = [];

function lesson(lessonId: string) {
  let n = 0;
  return (prompt: string, workspace: string, setup: WsSetup, goal: WsGoal, solutions: string | string[], hints: string[]): void => {
    n++;
    const sols = Array.isArray(solutions) ? solutions : [solutions];
    tasks.push({ id: `${lessonId}-${String(n).padStart(2, "0")}`, lessonId, prompt, workspace, setup, goal, par: countKeystrokes(tokenize(sols[0]!)), solutions: sols, hints });
  };
}

const three = { open: ["README.md", "package.json", "src/app.js"] };

// t7-l1 the file explorer
{
  const t = lesson("t7-l1");
  t("Open the file explorer.", "web", {}, { explorerOpen: true, focus: "explorer" }, "<Space>e", ["Leader (Space), then e.", "<Space>e"]);
  t("Close the explorer.", "web", { explorer: true, focus: "explorer" }, { explorerOpen: false }, ["q", "<Space>e"], ["q closes the explorer when it has focus.", "q"]);
  t("Open package.json using the explorer.", "web", {}, { current: "package.json" }, "<Space>ek<CR>", ["The explorer opens on the current file. Move with k, open with Enter.", "<Space>ek<CR>"]);
  t("Open src/app.js from the explorer.", "web", {}, { current: "src/app.js" }, "<Space>eggl4jl", ["gg to the top, l opens the folder, 4j moves down, l opens the file.", "<Space>eggl4jl"]);
  t("Show hidden files, then open .gitignore.", "web", {}, { current: ".gitignore" }, "<Space>eH3k<CR>", ["H toggles hidden (dot) files.", "<Space>eH3k<CR>"]);
  t("Close the src folder from inside it.", "web", { explorer: true, focus: "explorer", expanded: ["src"], explorerCursor: "src/app.js" }, { explorerCursor: "src" }, "h", ["h on a file closes its folder and moves to it.", "h"]);
  t("Open tests/store.test.js from the explorer.", "web", {}, { current: "tests/store.test.js" }, "<Space>e3kljl", ["Move up to tests, open it with l, go down, open the file.", "<Space>e3kljl"]);
}

// t7-l2 explorer actions
{
  const t = lesson("t7-l2");
  t("Create a file called notes.md in the project root.", "web", {}, { exists: ["notes.md"] }, "<Space>eanotes.md<CR>", ["a adds a file next to the item under the cursor.", "<Space>eanotes.md<CR>"]);
  t("Create a directory called docs.", "web", {}, { exists: ["docs/"] }, "<Space>eadocs/<CR>", ["End the name with / to make a directory.", "<Space>eadocs/<CR>"]);
  t("Create the file src/api.js (you can type a path).", "web", {}, { exists: ["src/api.js"] }, "<Space>easrc/api.js<CR>", ["Names can include folders.", "<Space>easrc/api.js<CR>"]);
  t("Delete index.html.", "web", {}, { missing: ["index.html"] }, "<Space>e2kdy", ["d deletes after you confirm with y.", "<Space>e2kdy"]);
  t("Rename README.md to readme.md.", "web", {}, { exists: ["readme.md"], missing: ["README.md"] }, "<Space>er<C-u>readme.md<CR>", ["r renames. Ctrl-u clears the name first.", "<Space>er<C-u>readme.md<CR>"]);
  t("Copy package.json to package.backup.json.", "web", {}, { exists: ["package.json", "package.backup.json"] }, "<Space>ekc<BS><BS><BS><BS>backup.json<CR>", ["c copies; edit the suggested name.", "<Space>ekc<BS><BS><BS><BS>backup.json<CR>"]);
  t("Move slugify.js up from src/utils into src (select it with Tab, then move into the folder under the cursor).", "web", { explorer: true, focus: "explorer", expanded: ["src", "src/utils"], explorerCursor: "src/utils/slugify.js" }, { exists: ["src/slugify.js"], missing: ["src/utils/slugify.js"] }, "<Tab>m", ["Tab selects and moves the cursor down to src/app.js; m moves the selection into that item's folder.", "<Tab>m"]);
  t("Copy src/utils/format.js into tests/ with yank and paste.", "web", { explorer: true, focus: "explorer", expanded: ["src", "src/utils"], explorerCursor: "src/utils/format.js" }, { exists: ["tests/format.js", "src/utils/format.js"] }, "y5jp", ["y yanks, move to tests, p pastes into it.", "y5jp"]);
}

// t7-l3 explorer and file
{
  const t = lesson("t7-l3");
  t("Move focus to the explorer.", "web", { explorer: true }, { focus: "explorer" }, "<C-h>", ["Ctrl-h goes to the window on the left.", "<C-h>"]);
  t("Go back to the file.", "web", { explorer: true, focus: "explorer" }, { focus: "window" }, "<C-l>", ["Ctrl-l goes right.", "<C-l>"]);
  t("Open index.html from the explorer, then go back to the explorer.", "web", { explorer: true, focus: "explorer" }, { current: "index.html", focus: "explorer" }, "2k<CR><C-h>", ["Opening a file moves focus to it; Ctrl-h goes back.", "2k<CR><C-h>"]);
  t("Jump to the explorer and open package.json.", "web", { explorer: true }, { current: "package.json", focus: "window" }, "<C-h>k<CR>", ["Ctrl-h, k, Enter.", "<C-h>k<CR>"]);
  t("Open package.json, then go back to the explorer and open index.html too.", "web", { explorer: true, focus: "explorer" }, { current: "index.html", buffersInclude: ["package.json", "index.html"] }, "k<CR><C-h>k<CR>", ["The explorer remembers its cursor.", "k<CR><C-h>k<CR>"]);
  t("Go to the explorer and close it.", "web", { explorer: true }, { explorerOpen: false, focus: "window" }, ["<C-h>q", "<Space>e<Space>e"], ["Ctrl-h then q.", "<C-h>q"]);
}

// t7-l4 buffers
{
  const t = lesson("t7-l4");
  t("Go to the previous buffer.", "web", three, { current: "package.json" }, ["H", "[b"], ["Shift-h.", "H"]);
  t("Go to the next buffer. It wraps around to the first one.", "web", three, { current: "README.md" }, ["L", "]b"], ["Shift-l.", "L"]);
  t("Jump back to the buffer you were in just before this one.", "web", { open: ["README.md", "package.json", "src/app.js", "index.html"], current: "package.json" }, { current: "index.html" }, ["<Space>bb", "<Space>`"], ["The alternate buffer: <Space>bb.", "<Space>bb"]);
  t("Close the current buffer.", "web", three, { buffersExclude: ["src/app.js"], buffersInclude: ["README.md", "package.json"] }, "<Space>bd", ["<Space>bd deletes the buffer.", "<Space>bd"]);
  t("Close all the other buffers.", "web", three, { buffers: ["src/app.js"] }, "<Space>bo", ["<Space>bo.", "<Space>bo"]);
  t("Switch to README.md with the buffer picker.", "web", three, { current: "README.md" }, "<Space>,read<CR>", ["<Space>, opens the picker. Type part of the name.", "<Space>,read<CR>"]);
  t("Close package.json from the buffer picker.", "web", three, { buffersExclude: ["package.json"], current: "src/app.js" }, "<Space>,pack<C-x><Esc>", ["Ctrl-x closes the selected buffer in the picker.", "<Space>,pack<C-x><Esc>"]);
  t("This buffer has unsaved changes. Save it, then close it.", "web", { ...three, modified: ["src/app.js"] }, { buffersExclude: ["src/app.js"] }, "<C-s><Space>bd", ["<Space>bd refuses to close a modified buffer. Save first.", "<C-s><Space>bd"]);
}

// t7-l5 windows and splits
{
  const t = lesson("t7-l5");
  t("Split the window side by side.", "web", {}, { layout: "vsplit" }, "<Space>|", ["<Space>| splits to the right.", "<Space>|"]);
  t("Split the window top and bottom.", "web", {}, { layout: "hsplit" }, "<Space>-", ["<Space>- splits below.", "<Space>-"]);
  t("Split right and open package.json in the new window.", "web", {}, { layout: "vsplit", windowsShow: ["README.md", "package.json"], current: "package.json" }, "<Space>|<Space><Space>pack<CR>", ["Split, then find the file.", "<Space>|<Space><Space>pack<CR>"]);
  t("Close this window.", "web", { layout: "vsplit" }, { layout: "single" }, "<Space>wd", ["<Space>wd deletes the window.", "<Space>wd"]);
  t("Move to the left window.", "web", { open: ["README.md"], layout: "vsplit", current: "package.json" }, { current: "README.md", windowsShow: ["README.md", "package.json"] }, ["<C-h>", "<Space>wh"], ["Ctrl-h.", "<C-h>"]);
  t("Move to the upper window.", "web", { open: ["README.md"], layout: "hsplit", current: "package.json" }, { current: "README.md", windowsShow: ["README.md", "package.json"] }, ["<C-k>", "<Space>wk"], ["Ctrl-k.", "<C-k>"]);
  t("Close all the other windows.", "web", { layout: "vsplit" }, { layout: "single" }, ["<Space>wo", "<Space>wd"], ["<Space>wo keeps only this window.", "<Space>wo"]);
}

// t7-l6 finding things
{
  const t = lesson("t7-l6");
  t("Open src/store.js with the file finder.", "web", {}, { current: "src/store.js" }, "<Space><Space>store<CR>", ["<Space><Space>, type part of the name, Enter.", "<Space><Space>store<CR>"]);
  t("Open tests/store.test.js with the file finder.", "web", {}, { current: "tests/store.test.js" }, "<Space><Space>test<CR>", ["Type part of the path.", "<Space><Space>test<CR>"]);
  t("Use grep to open the file that defines formatDate.", "web", {}, { current: "src/utils/format.js" }, "<Space>/formatDate(d<CR>", ["<Space>/ searches inside files.", "<Space>/formatDate(d<CR>"]);
  t("Grep for localStorage and open the first result.", "web", {}, { current: "src/store.js" }, "<Space>/localStorage<CR>", ["<Space>/ then the text.", "<Space>/localStorage<CR>"]);
  t("Open the most recent other file.", "web", three, { current: "package.json" }, ["<Space>fr<CR>", "<Space>bb"], ["<Space>fr lists recent files.", "<Space>fr<CR>"]);
  t("Open index.html in a vertical split from the file finder.", "web", {}, { layout: "vsplit", windowsShow: ["README.md", "index.html"], current: "index.html" }, "<Space><Space>index<C-v>", ["Ctrl-v in a picker opens in a vertical split.", "<Space><Space>index<C-v>"]);
  t("In this Neovim config, open stylua.toml.", "nvim", {}, { current: "stylua.toml" }, "<Space><Space>sty<CR>", ["The finder works in any project.", "<Space><Space>sty<CR>"]);
  t("Open your keymaps file.", "nvim", {}, { current: "lua/config/keymaps.lua" }, "<Space><Space>keym<CR>", ["Type part of the name.", "<Space><Space>keym<CR>"]);
}

// t7-l7 putting it together
{
  const t = lesson("t7-l7");
  t("Open lua/config/options.lua, add the line \"opt.number = true\" at the end, and save.", "nvim", {},
    { content: { "lua/config/options.lua": "-- Options are automatically loaded before lazy.nvim startup\nlocal opt = vim.opt\n\nopt.relativenumber = true\nopt.wrap = false\nopt.scrolloff = 8\nopt.number = true" }, saved: ["lua/config/options.lua"] },
    "<Space><Space>opti<CR>Goopt.number = true<C-s>", ["Find the file, G, o, type, Ctrl-s.", "<Space><Space>opti<CR>Goopt.number = true<C-s>"]);
  t("Create lua/plugins/flash.lua with the explorer (the cursor starts on the lua folder).", "nvim", {}, { exists: ["lua/plugins/flash.lua"] }, "<Space>eaplugins/flash.lua<CR>", ["a adds inside the folder under the cursor.", "<Space>eaplugins/flash.lua<CR>"]);
  t("Open src/store.js, change the key \"todos\" to \"todos-v2\", save, and jump back to README.md.", "web", {},
    { current: "README.md", content: { "src/store.js": "const KEY = \"todos-v2\";\n\nexport function loadTodos() {\n  return JSON.parse(localStorage.getItem(KEY) ?? \"[]\");\n}\n\nexport function saveTodos(todos) {\n  localStorage.setItem(KEY, JSON.stringify(todos));\n}" }, saved: ["src/store.js"] },
    "<Space><Space>store<CR>ci\"todos-v2<Esc><C-s><Space>bb", ["Find, ci\", save, alternate buffer.", "<Space><Space>store<CR>ci\"todos-v2<Esc><C-s><Space>bb"]);
  t("Rename src/notes/utils.py to helpers.py.", "py", { explorer: true, focus: "explorer", expanded: ["src", "src/notes"], explorerCursor: "src/notes/utils.py" }, { exists: ["src/notes/helpers.py"], missing: ["src/notes/utils.py"] }, "r<C-u>helpers.py<CR>", ["r, clear with Ctrl-u, type the new name.", "r<C-u>helpers.py<CR>"]);
  t("Close every other buffer, then open the explorer.", "web", three, { buffers: ["src/app.js"], explorerOpen: true }, "<Space>bo<Space>e", ["<Space>bo then <Space>e.", "<Space>bo<Space>e"]);
  t("Show src/notes/cli.py and tests/test_store.py side by side.", "py", {}, { layout: "vsplit", windowsShow: ["src/notes/cli.py", "tests/test_store.py"] }, "<Space><Space>cli<CR><Space>|<Space><Space>test_st<CR>", ["Open one, split right, open the other.", "<Space><Space>cli<CR><Space>|<Space><Space>test_st<CR>"]);
  t("Delete the empty docs folder.", "py", { explorer: true, focus: "explorer" }, { missing: ["docs/"] }, "ggdy", ["gg to the top of the tree, d, confirm with y.", "ggdy"]);
}

export default tasks;

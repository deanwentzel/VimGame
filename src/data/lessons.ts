// Lesson tracks (spec §7.3). Explanations are short; `code` spans are rendered as keycaps.

import type { Track } from "../types";

export const TRACKS: Track[] = [
  {
    id: "t1", number: 1, title: "Survival basics", description: "Modes, saving and quitting: never get stuck in Vim again.",
    lessons: [
      {
        id: "t1-l1", trackId: "t1", title: "Normal vs Insert mode",
        explain: [
          "Vim starts in Normal mode, where keys are commands, not text.",
          "Press `i` to insert before the cursor, `a` to append after it, `I` and `A` for the start and end of the line.",
          "`o` and `O` open a new line below or above.",
          "Press `<Esc>` to go back to Normal mode. Get used to pressing it after every bit of typing.",
        ],
        commandIds: ["i", "a", "I", "A", "o", "O", "<Esc>"],
        example: { before: "let x = 1", after: "let x = 1;", keys: "A;<Esc>" },
        demo: { text: "const name = \"vim\"\nconsole.log(name)", cursor: [0, 0], keys: "A;<Esc>jA;<Esc>Oconst greeting = \"hi\";<Esc>" },
      },
      {
        id: "t1-l2", trackId: "t1", title: "Save and quit",
        explain: [
          "Commands starting with `:` are typed at the bottom of the screen and run with `<CR>` (Enter).",
          "`:w` saves, `:q` quits, `:wq` does both. `:x` and `ZZ` save only if something changed, then quit.",
          "In LazyVim, `<C-s>` also saves, from any mode.",
        ],
        commandIds: [":w", ":q", ":wq", ":x", "ZZ", "<C-s>"],
        demo: { text: "notes\n", cursor: [0, 0], keys: "A: done<Esc>:w<CR>" },
      },
      {
        id: "t1-l3", trackId: "t1", title: "Quit without saving",
        explain: [
          "If the file has unsaved changes, `:q` refuses with E37: No write since last change.",
          "Either save first with `:w`, or throw the changes away with `:q!` (or `ZQ`).",
          "`:e!` reloads the saved file without quitting: a quick way to undo everything since the last save.",
        ],
        commandIds: [":q!", "ZQ", ":e!", "E37"],
        demo: { text: "draft", cursor: [0, 0], keys: "A oops<Esc>:q<CR>:q!<CR>" },
      },
    ],
  },
  {
    id: "t2", number: 2, title: "Moving around", description: "Get anywhere in a few keys instead of holding arrow keys.",
    lessons: [
      {
        id: "t2-l1", trackId: "t2", title: "h j k l and counts",
        explain: [
          "`h` `j` `k` `l` move left, down, up, right without leaving the home row.",
          "Put a number in front of a motion to repeat it: `5j` moves five lines down.",
          "Arrow keys are switched off in tasks so your fingers learn the Vim way (you can allow them in Settings).",
        ],
        commandIds: ["h", "j", "k", "l", "count-motion"],
        demo: { text: "one\ntwo\nthree\nfour\nfive", cursor: [0, 0], keys: "jjll3jkh" },
      },
      {
        id: "t2-l2", trackId: "t2", title: "Word motions",
        explain: [
          "`w` jumps to the start of the next word, `b` back to the start of a word, `e` to the end of a word.",
          "A word is letters/digits/underscores, or a run of punctuation, so `w` stops at `.` and `(`.",
          "The capital versions `W` `B` `E` use WORDs: anything between spaces.",
          "`ge` goes back to the end of the previous word.",
        ],
        commandIds: ["w", "b", "e", "W", "B", "E", "ge"],
        demo: { text: "user.profile.name = getName(id);", cursor: [0, 0], keys: "wwwwbbWWBe" },
      },
      {
        id: "t2-l3", trackId: "t2", title: "Line and file motions",
        explain: [
          "`0` goes to column one, `^` to the first non-blank character, `$` to the end of the line.",
          "`gg` jumps to the first line, `G` to the last, and `42G` (or `:42`) to line 42.",
          "Neovim keeps your column when jumping with `gg` and `G`.",
        ],
        commandIds: ["0", "^", "$", "gg", "G", "nG", ":n"],
        demo: { text: "  if (ready) {\n    start();\n  }\n\nend();", cursor: [0, 6], keys: "^$0G3Ggg" },
      },
      {
        id: "t2-l4", trackId: "t2", title: "Find on the line",
        explain: [
          "`f` plus a character jumps to the next occurrence of it on the line; `F` searches backwards.",
          "`t` and `T` stop just before the character (\"till\"), which is perfect with operators later (`dt)`).",
          "`;` repeats the last find, `,` repeats it in the other direction.",
        ],
        commandIds: ["f", "F", "t", "T", ";", ","],
        demo: { text: "print(add(1, 2), mul(3, 4))", cursor: [0, 0], keys: "f(;;,t)F," },
      },
      {
        id: "t2-l5", trackId: "t2", title: "Paragraphs, brackets and the screen",
        explain: [
          "`}` and `{` jump between blank lines, which in code usually means between functions or blocks.",
          "`%` jumps to the matching bracket; if you're not on one, it uses the next bracket on the line.",
          "`<C-d>` and `<C-u>` scroll half a page; `zz` centres the cursor line; `M` goes to the middle of the screen.",
          "In LazyVim, `H` and `L` switch buffers instead of jumping to the top/bottom of the screen (see Track 7).",
        ],
        commandIds: ["}", "{", "%", "<C-d>", "<C-u>", "zz", "M"],
        demo: { text: "function a() {\n  return 1;\n}\n\nfunction b() {\n  return 2;\n}", cursor: [0, 0], keys: "}}{%%" },
      },
    ],
  },
  {
    id: "t3", number: 3, title: "Editing", description: "Delete, change, replace, undo and repeat: the core of Vim editing.",
    lessons: [
      {
        id: "t3-l1", trackId: "t3", title: "Delete",
        explain: [
          "`x` deletes a character, `X` the one before. `dd` deletes the whole line.",
          "`d` is an operator: follow it with any motion. `dw` deletes a word, `d$` (or `D`) to the end of the line, `d0` to the start.",
          "Deleted text isn't gone: it's in a register, so `p` puts it back somewhere else.",
        ],
        commandIds: ["x", "X", "dd", "D", "dw", "db", "de", "d$", "d0", "d-motion"],
        example: { before: "one two three", after: "two three", keys: "dw" },
        demo: { text: "let unused = 1;\nconst value = 42; // remove me", cursor: [0, 0], keys: "ddf/D" },
      },
      {
        id: "t3-l2", trackId: "t3", title: "Change",
        explain: [
          "`c` works like `d` but drops you into Insert mode so you can type the replacement.",
          "`cw` changes to the end of the word, `cc` the whole line (keeping its indent), `C` to the end of the line.",
          "In LazyVim `s` and `S` are Flash jumps, so use `cl` to change one character and `cc` for a line.",
        ],
        commandIds: ["cw", "cc", "C", "ce", "cl", "c-motion"],
        example: { before: "let count = 1", after: "let total = 1", keys: "wcwtotal<Esc>" },
        demo: { text: "const colour = \"red\";", cursor: [0, 6], keys: "cwcolor<Esc>f\"lcwblue<Esc>" },
      },
      {
        id: "t3-l3", trackId: "t3", title: "Replace, join and case",
        explain: [
          "`r` plus a character replaces the character under the cursor and stays in Normal mode.",
          "`R` enters Replace mode, where typing overwrites text; `<BS>` restores it.",
          "`J` joins the next line onto this one with a space. `~` toggles the case of a character.",
        ],
        commandIds: ["r", "R", "J", "~"],
        demo: { text: "x = 1O\nconst\n  value", cursor: [0, 5], keys: "r0j~J" },
      },
      {
        id: "t3-l4", trackId: "t3", title: "Undo, redo and repeat",
        explain: [
          "`u` undoes the last change and `<C-r>` redoes it. A whole insert (from `i` to `<Esc>`) is one change.",
          "`.` repeats the last change at the cursor. It is one of Vim's best features: make an edit once, then repeat it with one key.",
          "Giving `.` a count replaces the original count: `3.`",
        ],
        commandIds: ["u", "<C-r>", "."],
        demo: { text: "a = 1\nb = 2\nc = 3", cursor: [0, 0], keys: "A;<Esc>j.j.uu<C-r>" },
      },
      {
        id: "t3-l5", trackId: "t3", title: "Counts with operators",
        explain: [
          "Counts work with operators too: `3dd` deletes three lines, `d3w` three words.",
          "Both places can have a count: `2d3w` deletes six words.",
          "`2cw` changes two words at once.",
        ],
        commandIds: ["3dd", "d3w", "2cw"],
        demo: { text: "one two three four\na\nb\nc\nd", cursor: [0, 0], keys: "d2wj3dd" },
      },
      {
        id: "t3-l6", trackId: "t3", title: "Indenting",
        explain: [
          "`>>` indents a line and `<<` unindents it, by one shiftwidth (2 spaces in LazyVim).",
          "Select lines with `V` and press `>` to indent them all. LazyVim keeps the selection, so you can press `>` again.",
          "Counts work: `3>>` indents three lines.",
        ],
        commandIds: [">>", "<<", "v:>", "v:<"],
        demo: { text: "if (x) {\ny();\nz();\n}", cursor: [1, 0], keys: "Vj><Esc>" },
      },
      {
        id: "t3-l7", trackId: "t3", title: "Typing code with auto-pairs",
        explain: [
          "LazyVim auto-closes brackets and quotes: typing `(` gives `(|)`.",
          "Just keep typing and type the closer yourself: it moves over the auto-inserted one, so `foo(bar)` comes out exactly right.",
          "`<BS>` inside an empty pair deletes both halves. `<CR>` between `{}` opens an indented block.",
          "Quotes don't pair after a letter, so `don't` works. `<C-o>` runs one Normal command without leaving Insert mode, and `<C-s>` saves.",
        ],
        commandIds: ["i:autopair", "i:overtype", "i:<BS>", "i:brace-enter", "i:<C-o>", "<C-s>"],
        demo: { text: "", cursor: [0, 0], keys: "ifunction add(a, b) {<CR>return a + b;<Esc>" },
      },
    ],
  },
  {
    id: "t4", number: 4, title: "Copy, paste, visual", description: "Yank, put and select text.",
    lessons: [
      {
        id: "t4-l1", trackId: "t4", title: "Yank and put",
        explain: [
          "`y` yanks (copies) with a motion: `yw`, `y$`, and `yy` for a whole line. `Y` is `y$` in Neovim.",
          "`p` puts after the cursor, `P` before it. Lines are put below/above the current line.",
          "Two classic tricks: `ddp` swaps two lines and `xp` swaps two characters.",
        ],
        commandIds: ["yy", "yw", "y$", "Y", "p", "P", "ddp", "xp"],
        demo: { text: "first\nsecond", cursor: [0, 0], keys: "yyjpddkP" },
      },
      {
        id: "t4-l2", trackId: "t4", title: "Visual mode",
        explain: [
          "`v` starts selecting characters and `V` whole lines; any motion extends the selection.",
          "Then press an operator: `d` deletes, `y` yanks, `c` changes the selection.",
          "Visual mode is a good way to check what an operator will affect before you commit to it.",
        ],
        commandIds: ["v", "V", "v:d", "v:y", "v:c"],
        demo: { text: "keep this\nremove this\nand this\nkeep", cursor: [1, 0], keys: "Vjd" },
      },
      {
        id: "t4-l3", trackId: "t4", title: "Visual block",
        explain: [
          "`<C-v>` selects a rectangle: great for columns of code.",
          "Use `d` to delete a column, `r` to replace every selected character, `~` `u` `U` to change case.",
          "`$` extends the block to the end of every line. (Typing on many lines at once with `I`/`A` comes in a later version.)",
        ],
        commandIds: ["<C-v>", "v:r", "v:~", "v:U", "v:u", "v:$"],
        demo: { text: "- a\n- b\n- c", cursor: [0, 0], keys: "<C-v>jjld" },
      },
      {
        id: "t4-l4", trackId: "t4", title: "Swap and tweak",
        explain: [
          "In Visual mode `o` jumps to the other end of the selection so you can adjust either side.",
          "`gv` reselects the last selection.",
          "`p` over a selection replaces it with what you yanked, but the replaced text then becomes your unnamed register.",
          "The gotcha fix: `\"0p` always pastes your last yank, and `P` in Visual mode replaces without overwriting the register.",
        ],
        commandIds: ["v:o", "gv", "v:p", "v:P", "\"0p"],
        demo: { text: "color = red\nshade = blue", cursor: [0, 8], keys: "yiwjwviwp" },
      },
    ],
  },
  {
    id: "t5", number: 5, title: "Text objects", description: "Edit words, strings, arguments and blocks from anywhere inside them.",
    lessons: [
      {
        id: "t5-l1", trackId: "t5", title: "Words and paragraphs",
        explain: [
          "Text objects are typed after an operator: `i` means inner, `a` means \"a\" (with surroundings).",
          "`ciw` changes the word under the cursor, wherever in the word you are. `daw` deletes a word and its space.",
          "`ip` is a paragraph (a block of lines); `dap` deletes it with the blank line after, `yap` copies a whole function.",
        ],
        commandIds: ["iw", "aw", "ip", "ap", "ciw", "diw", "daw", "dap", "yap"],
        example: { before: "let count = 1", after: "let total = 1", keys: "wciwtotal<Esc>" },
        demo: { text: "let oldName = compute(oldValue);", cursor: [0, 7], keys: "ciwnewName<Esc>fVdaw" },
      },
      {
        id: "t5-l2", trackId: "t5", title: "Quotes",
        explain: [
          "`i\"` is the text inside double quotes, `a\"` includes the quotes. Same for `'` and `` ` ``.",
          "If the cursor is before the string on the line, Vim finds the next string: `ci\"` works from the start of the line.",
          "`a\"` also takes the space after the string.",
        ],
        commandIds: ["i\"", "a\"", "i'", "a'", "ci\"", "di\""],
        example: { before: "x = \"hello\"", after: "x = \"world\"", keys: "ci\"world<Esc>" },
        demo: { text: "const msg = \"Hello, world\";", cursor: [0, 0], keys: "ci\"Hi there<Esc>" },
      },
      {
        id: "t5-l3", trackId: "t5", title: "Brackets",
        explain: [
          "`i(` (or `ib`) is inside parentheses, `i{` inside braces, `i[` inside square brackets, `i<` inside angle brackets.",
          "`ci(` replaces a function's arguments; `di{` empties a block. Add `a` instead of `i` to include the brackets.",
          "They work across lines and with nesting: a count (`2di(`) goes one level further out.",
        ],
        commandIds: ["i(", "a(", "i{", "a{", "i[", "a[", "i<", "ci(", "di(", "ci{"],
        demo: { text: "draw(circle, { x: 1, y: 2 }, [red, blue]);", cursor: [0, 0], keys: "f{di{f[ci[green<Esc>" },
      },
      {
        id: "t5-l4", trackId: "t5", title: "Tags",
        explain: [
          "`it` is the content between an HTML/XML opening and closing tag; `at` is the whole element.",
          "`cit` replaces an element's text from anywhere inside it.",
          "A count reaches outer elements: `2dit`.",
        ],
        commandIds: ["it", "at", "cit"],
        demo: { text: "<li><a href=\"/\">Home</a></li>", cursor: [0, 18], keys: "citStart<Esc>" },
      },
      {
        id: "t5-l5", trackId: "t5", title: "Combining objects with dot",
        explain: [
          "Text objects make changes repeatable from anywhere: `ciw` works no matter where in the word you are.",
          "So make the change once, move with `w`, `*`, `n` or `f`, and press `.` to repeat it.",
          "This is how you edit several similar places quickly without a search-and-replace.",
        ],
        commandIds: ["ciw", ".", "ci\""],
        demo: { text: "log(\"a\"); log(\"b\"); log(\"c\");", cursor: [0, 0], keys: "ci\"x<Esc>f(.;." },
      },
    ],
  },
  {
    id: "t6", number: 6, title: "Search and replace", description: "Find things fast and change them everywhere.",
    lessons: [
      {
        id: "t6-l1", trackId: "t6", title: "Search",
        explain: [
          "`/` searches forward and `?` backward; type a pattern and press `<CR>`.",
          "`n` goes to the next match and `N` to the previous. In LazyVim `n` always goes down and `N` always up.",
          "`*` searches for the word under the cursor, `#` backwards. LazyVim ignores case unless you type a capital letter.",
          "`:noh` (or `<Esc>` in LazyVim) clears the highlighting.",
        ],
        commandIds: ["/", "?", "n", "N", "*", "#", ":noh"],
        demo: { text: "let total = 0;\nfor (const n of nums) total += n;\nreturn total;", cursor: [0, 0], keys: "/total<CR>nn*" },
      },
      {
        id: "t6-l2", trackId: "t6", title: "Substitute",
        explain: [
          "`:s/old/new/` replaces the first match on the current line.",
          "Add `g` to replace every match on the line, and `%` before the `s` to work on the whole file: `:%s/old/new/g`.",
          "The `i` flag ignores case.",
        ],
        commandIds: [":s", ":s-g", ":%s", ":s-i"],
        demo: { text: "var a = 1;\nvar b = 2;", cursor: [0, 0], keys: ":%s/var/let/g<CR>" },
      },
      {
        id: "t6-l3", trackId: "t6", title: "Ranges",
        explain: [
          "Put line numbers before the command to limit it: `:2,4s/a/b/g` only touches lines 2 to 4.",
          "`.` means the current line and `$` the last, so `:.,$s/a/b/` goes from here to the end.",
          "Select lines with `V` and press `:` to get `:'<,'>`, then type `s/a/b/`.",
        ],
        commandIds: [":range-s", ":visual-s", "v::"],
        demo: { text: "a\na\na\na", cursor: [1, 0], keys: "Vj:s/a/b/<CR>" },
      },
      {
        id: "t6-l4", trackId: "t6", title: "Regex basics",
        explain: [
          "`.` matches any character, `*` repeats, `\\+` means one or more, `\\d` is a digit, `\\s` a space.",
          "`\\<` and `\\>` match word boundaries: `/\\<id\\>` won't match `width`.",
          "In the replacement, `&` is the whole match, `\\1` is the first `\\(group\\)`, and `\\r` is a line break.",
        ],
        commandIds: ["re:dotstar", "re:classes", "re:word", "re:group", "re:amp", "re:newline"],
        demo: { text: "width = 10\nid = 3", cursor: [0, 0], keys: ":%s/\\<id\\>/userId/<CR>" },
      },
    ],
  },
  {
    id: "t7", number: 7, title: "LazyVim navigation", description: "The explorer, buffers, windows and pickers.", workspace: true,
    lessons: [
      {
        id: "t7-l1", trackId: "t7", title: "The file explorer",
        explain: [
          "`<Space>e` toggles the file explorer on the left. Space is LazyVim's leader key: press it and pause to see a menu.",
          "In the explorer, `j`/`k` move, `<CR>` or `l` opens a file or expands a folder, `h` closes a folder, `<BS>` goes up a level.",
          "`H` shows hidden files and `q` closes the explorer.",
        ],
        commandIds: ["<Space>", "<Space>e", "<Space>E", "x:j", "x:k", "x:<CR>", "x:l", "x:h", "x:<BS>", "x:H", "x:q"],
      },
      {
        id: "t7-l2", trackId: "t7", title: "Explorer actions",
        explain: [
          "With the cursor in the explorer: `a` adds a file (end the name with `/` for a folder), `d` deletes, `r` renames.",
          "`c` copies a file under a new name, `m` moves it. `y` yanks a file and `p` pastes a copy into the folder under the cursor.",
        ],
        commandIds: ["x:a", "x:d", "x:r", "x:c", "x:m", "x:y", "x:p"],
      },
      {
        id: "t7-l3", trackId: "t7", title: "Explorer ↔ file",
        explain: [
          "`<C-h>` moves to the window on the left (the explorer) and `<C-l>` back to the file on the right.",
          "Opening a file from the explorer also moves you to it. The explorer stays open until you close it.",
        ],
        commandIds: ["<C-h>", "<C-l>"],
      },
      {
        id: "t7-l4", trackId: "t7", title: "Buffers",
        explain: [
          "Every opened file is a buffer, shown as a tab in the bufferline at the top.",
          "`<S-h>` and `<S-l>` (Shift-h / Shift-l) go to the previous/next buffer; `[b` and `]b` do the same.",
          "`<Space>bb` jumps back to the last buffer you were in, `<Space>,` opens a buffer picker.",
          "`<Space>bd` closes the current buffer and `<Space>bo` closes all the others.",
        ],
        commandIds: ["<S-h>", "<S-l>", "[b", "]b", "<Space>bb", "<Space>`", "<Space>,", "<Space>fb", "<Space>bd", "<Space>bo"],
      },
      {
        id: "t7-l5", trackId: "t7", title: "Windows and splits",
        explain: [
          "`<Space>|` splits the window side by side and `<Space>-` splits it top/bottom.",
          "Move between windows with `<C-h>` `<C-j>` `<C-k>` `<C-l>`. `<Space>wd` closes a window.",
          "`<Space>w` is LazyVim's version of Vim's `<C-w>` prefix, which the browser reserves for closing tabs.",
        ],
        commandIds: ["<Space>|", "<Space>-", "<C-j>", "<C-k>", "<Space>wd", "<Space>w"],
      },
      {
        id: "t7-l6", trackId: "t7", title: "Finding things",
        explain: [
          "`<Space><Space>` (or `<Space>ff`) opens a fuzzy file finder: type part of a name and press `<CR>`.",
          "`<Space>/` searches text across the project (live grep) and `<Space>fr` lists recent files.",
          "In a picker, `<C-j>`/`<C-k>` move through results, `<CR>` opens, `<Esc>` closes.",
        ],
        commandIds: ["<Space><Space>", "<Space>ff", "<Space>/", "<Space>sg", "<Space>fr", "p:<C-j>", "p:<C-k>", "p:<CR>", "p:<Esc>"],
      },
      {
        id: "t7-l7", trackId: "t7", title: "Putting it together",
        explain: [
          "Real tasks mix everything: find a file, edit it, save it with `<C-s>`, jump back to where you were with `<Space>bb`.",
          "Try to use the shortest route. The par shows what's possible.",
        ],
        commandIds: ["<Space>qq", "<Space>fn", "<C-s>", "<Space>bb", "<Space><Space>"],
      },
    ],
  },
];

export const ALL_LESSONS = TRACKS.flatMap((t) => t.lessons);
export const LESSON_IDS = new Set(ALL_LESSONS.map((l) => l.id));

export function lessonById(id: string) {
  return ALL_LESSONS.find((l) => l.id === id);
}

export function trackById(id: string) {
  return TRACKS.find((t) => t.id === id);
}

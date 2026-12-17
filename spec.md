# VimType — Spec

A browser-based training game that teaches **Neovim / LazyVim** and improves **typing speed and accuracy** at the same time. Static site (HTML/CSS and TypeScript, bundled and minified with esbuild; no framework, no backend), progress saved in the browser.

This document is the complete specification. It is written so that an implementer with no prior context can build the whole project from it. Where a decision was left open, a recommended default is given and marked **(default)**.

---

## 1. Purpose and users

### 1.1 Problem
- The user is learning Neovim (with the **LazyVim** distribution) and struggles with: remembering keys, moving between the **file tree**, the **file**, and **buffers**, and doing editing operations (delete word, change inside quotes, copy/paste, replace, search/replace, saving/quitting).
- The user types around **50 WPM** and wants to be faster *and* more accurate. When typing fast, their hands sometimes fire out of order (one hand jumps ahead of the other), causing letter-order mistakes ("ht" instead of "th").
- Existing typing trainers do not teach vim; existing vim trainers do not build typing rhythm.
- The user forgets shortcuts when out of practice and finds searching the web for them tedious.

### 1.2 Goal
One app with:
1. **Vim lessons** (structured curriculum) practised in a faithful **fake Vim editor** running in the browser.
2. **Typing tests and drills** that measure and train speed and accuracy, including targeted drills for the user's weak letter pairs. **The main purpose is typing *programming text*, not just prose**: brackets and braces, semicolons, quotes, operators, capital letters, underscores, camelCase/snake_case identifiers and other symbol-heavy input (see §8.1a). Prose and plain-word tests exist, but code typing is the priority and the default text source.
3. **Arcade games** built on the same typing and vim engines, to make practice enjoyable.
4. A fast, searchable **cheat sheet** usable while doing real coding in another window.
5. **Progress tracking** (local, in the browser) so the user can see improvement over time.

### 1.3 Target user
- Intermediate typist, already familiar with all keys and touch typing basics. **There are no per-key typing lessons.**
- Beginner/intermediate in vim. Knows the concept of modes but is not fluent.
- Single user, single device/browser at a time (export/import used to move data between devices).

### 1.4 Non-goals
- No accounts, login, server, database, multiplayer, or leaderboards beyond local personal bests.
- No service worker / PWA / offline install. (Explicitly rejected.)
- No placement test / onboarding quiz. (Explicitly rejected as unnecessary complexity.)
- No attempt to emulate LSP, plugins, or the full Vim feature set. Only the defined subset.
- No frameworks (React, Vue, etc.) and no runtime dependencies. A small build step (TypeScript + esbuild) is used for development and deployment (§21a).

---

## 2. Technical constraints

| Item | Requirement |
|---|---|
| Stack | HTML, CSS, and **TypeScript** (strict mode) compiled to ES2022 modules. No UI framework. **esbuild** for bundling, minifying and dev serving; `tsc --noEmit` for type checking. Dev dependencies: `typescript`, `esbuild` and `@types/node` (types only). See §21a. |
| Dependencies | **None at runtime** (dev-only: `typescript`, `esbuild`, `@types/node`). Do not load third-party scripts, fonts, or analytics from CDNs (the app must work offline once loaded and must not leak data). Use system font stacks, with a monospace stack for editor text. |
| Hosting | Pure static files. **For now: local testing only** (`python3 -m http.server 8000 -d dist-dev`). Later target (deferred, §22): **GitHub Pages** (free, public repo, deployed by a GitHub Actions workflow). Must also work on Cloudflare Pages / Netlify and locally via a static server on a fixed port (e.g. `python3 -m http.server 8000`). |
| Paths | All asset/module paths must be **relative** (no leading `/`), so the app works from a subfolder URL (GitHub Pages project sites). |
| `file://` | ES modules (including the built, code-split bundle) do not work over `file://`. The README must say to use `npm run dev` or a local static server. (Optional nicety: show a friendly message if loaded via `file://`.) |
| Storage | `localStorage` only (namespaced keys, versioned schema). Wrap every access in try/catch (storage may be unavailable or full). If unavailable, run in memory and show a visible notice. |
| Browsers | Latest Chrome, Firefox, Edge, Safari desktop, on Windows, Linux **and macOS**. Mobile is not a target (it needs a physical keyboard), but the cheat sheet page should be readable on small screens. |
| Keyboard layout | QWERTY assumed by default; a setting must allow selecting the layout used for the on-screen keyboard/finger map (at least QWERTY, Dvorak, Colemak). Game logic uses `event.key` (characters), not `event.code`, except where noted. |
| App hotkeys | All app-level hotkeys (not vim or typing input) are `Alt+<letter>` and are matched on **`event.code`** (e.g. `KeyR`), never `event.key`: on macOS, Option+letter produces a different character (`Option+r` gives `®`). Call `preventDefault()` on them (this also stops Firefox on Windows from opening its menu bar). Do not use function keys: on Mac laptops they control brightness/volume by default. The fixed set: `Alt+m` menu/pause/back, `Alt+r` reset task, `Alt+c` cheat sheet overlay. Each one also has a visible button. |
| Node | Node **22 LTS or newer** for development (Node 20 reached end-of-life in April 2026). CI uses Node 24 LTS. |
| Performance | Input handling must feel instant: key handling on `keydown`, no framework re-render lag. Typing tests must not drop or reorder keystrokes. Use `performance.now()` for timing. |
| Code quality | Small modules with clear responsibilities, **strict TypeScript** (`strict`, `noUncheckedIndexedAccess`, no `any` without a comment explaining why), no global state except one app store. Unit-testable pure functions for the vim engine and scoring. All data schemas in this spec (command entries, lessons, tasks, themes, key mappings, stored state) are defined once as TypeScript types in `src/types.ts`. |

---

## 2a. Target editor profile: Neovim + default LazyVim

The user runs **stock LazyVim (v14+) with no extras enabled** on Neovim 0.10+. Everything the app teaches must work in that setup. "Faithful" in this spec therefore means **Neovim defaults plus LazyVim's default overrides**, not plain Vim.

The engine has an option `profile: "lazyvim" | "neovim"`. The **default is `"lazyvim"`**. `"neovim"` (plain `nvim -u NONE` behaviour) exists for golden testing (§6.5) and for users who want it, selectable in Settings.

Behaviour differences the `lazyvim` profile must apply (the implementer must re-check this list against the current LazyVim keymaps page, `lazyvim.org/keymaps`, and record the result in `DEVIATIONS.md`):

| Key | Plain Vim | Neovim default | LazyVim default (what we teach) |
|---|---|---|---|
| `Y` | `yy` | `y$` | `y$` |
| `H` / `L` | screen top / bottom | same | **previous / next buffer** (`<S-h>` / `<S-l>`) |
| `s` / `S` | substitute char / line | same | **Flash jump / Flash Treesitter** (flash.nvim) |
| `n` / `N` | repeat search in its original direction | same | **`n` always forward, `N` always backward**, whatever the direction of the last search, plus `zv` (open folds) |
| `<Esc>` in normal mode | nothing | nothing | also clears search highlight (`:noh`) |
| `<` / `>` in visual | indent, leave visual mode | same | indent and **keep the selection** (`<gv` / `>gv`) |
| `<C-s>` | (terminal flow control) | nothing | save file (normal, insert, visual) |
| `gc` / `gcc` | nothing | comment operator (built in since 0.10) | comment operator |
| `j` / `k` | line down/up | same | `gj`/`gk` when no count is given (no visible difference here: the fake editor does not wrap lines) |
| Auto-pairs | none | none | mini.pairs (§6.4) |
| Surround `gsa`/`gsd`/`gsr` | none | none | **not in default LazyVim** (it is the `coding.mini-surround` extra): reference-only, flagged "extra" |

How the engine handles keys that LazyVim takes over for features it does not emulate:
- `H` / `L` in a standalone editor (one buffer, outside the LazyVim workspace §9): the cursor does not move, and the status line shows `In LazyVim, H/L switch buffers (see Track 7)`. Inside the workspace they switch buffers.
- `s` / `S`: Flash is not emulated in v1. Show `In LazyVim, s is Flash jump (not simulated yet)` and treat the key as a no-op. A simplified Flash is listed under "Later" (§6.4).
- `M` works as normal (LazyVim does not remap it).

Cheat sheet entries for keys whose meaning changes between profiles show both meanings, with the LazyVim one first (§5 field `lazyvimNote`).

---

## 3. High-level architecture

```
/
  index.html              # app shell template (build injects script/CSS names)
  README.md               # how to run locally, how to add content, known limitations
  DEVIATIONS.md           # intentional differences from real Neovim/LazyVim (§6.5)
  package.json            # scripts (§21a); dev deps: typescript, esbuild, @types/node
  tsconfig.json
  .gitignore              # node_modules/, dist/, dist-dev/, .test-dist/
  scripts/
    build.mjs             # dev build/watch now; production build later (§21a)
    nvim-golden.mjs       # optional: generates expected results with headless nvim (§6.5)
  src/
    main.ts               # bootstrap, router, global key handling
    types.ts              # ALL data schemas (commands, lessons, tasks, themes, keymaps, stored state)
    store.ts              # app state + localStorage persistence + migrations + export/import + multi-tab sync
    router.ts             # hash-based router (#/lessons, #/cheatsheet, ...)
    hotkeys.ts            # app-level Alt+<letter> hotkeys matched on event.code (§2)
    css/
      base.css            # reset, layout, typography
      themes.css          # CSS variables per theme
      components.css
    ui/                   # small DOM helper components (modal, toast, tabs, keyboard map, graph)
    vim/
      engine.ts           # the fake-vim core (pure, no DOM)
      profile.ts          # lazyvim vs neovim profile differences (§2a)
      buffer.ts           # text buffer model (lines, cursor, selection)
      motions.ts
      operators.ts
      textobjects.ts
      autopairs.ts        # mini.pairs-style pairing, shared with the typing engine (§6.4)
      registers.ts
      undo.ts
      excommands.ts       # :w :q :s etc. (simulated)
      search.ts           # Vim regex -> JS RegExp translation
      parser.ts           # key sequence parser (counts, operators, motions)
      keycount.ts         # keystroke counting rule (§7.4), pure
      render.ts           # draws buffer + cursor + mode + status line to the DOM
    lazyvim/
      workspace.ts        # fake explorer/buffers/windows/pickers state machine
      keymap.ts           # editable key mappings (data-driven)
      render.ts
    typing/
      engine.ts           # typing test engine: text, caret, errors, timing
      stats.ts            # WPM, accuracy, per-key and per-bigram stats, error classes
      textgen.ts          # text sources + weak-pair and symbol-drill generators
    games/
      space-shooter.ts
      survival.ts
      ghost-race.ts
      daily.ts
      shared.ts           # game loop, scoring helpers
    data/
      commands.ts         # MASTER command registry (single source of truth)
      lessons.ts          # lesson definitions
      tasks/              # vim task definitions, one file per track (code-split)
      texts/              # typing texts and word lists, one file per category (code-split)
      workspaces.ts       # sample fake projects for §9
      themes.ts
    validate.ts           # content validator (§19), also run by `npm run validate`
    scoring.ts
    srs.ts                # spaced repetition scheduler
  tests/
    engine.test.ts        # table-driven engine cases (§6.5)
    autopairs.test.ts
    typing.test.ts        # stats, error classification, transpositions
    scoring.test.ts
    srs.test.ts
    store.test.ts         # migrations, merge-import, multi-tab merge
```

Build output goes to `dist-dev/` during development and to `dist/` for the later production build (§21a). Neither is committed.

Principles:
- **Data-driven content.** Commands, lessons, tasks, texts, and key mappings are plain data modules. Adding a lesson or task must not require touching engine code.
- **The vim engine is pure.** `src/vim/engine.ts` takes a state + key and returns a new state (or mutates a state object and returns events). It has no DOM access, so it can be unit tested and reused by lessons, puzzles, games, sandbox, and the cheat sheet "try it" feature.
- **One master command registry** feeds lessons, drills, cheat sheet, spaced repetition, and weak-spot tracking.
- **One target profile** (§2a): the engine and all content follow Neovim + default LazyVim.

---

## 4. Navigation and pages

Hash router; pages:

| Route | Page |
|---|---|
| `#/` | Home / dashboard (continue lesson, daily challenge, quick start buttons, recent stats) |
| `#/lessons` | Lesson tracks overview with progress |
| `#/lessons/:trackId/:lessonId` | A lesson |
| `#/practice` | Mode picker: typing test, vim tests, drills, mixed, sandbox, weak spots |
| `#/games` | Game picker |
| `#/games/:gameId` | A game |
| `#/cheatsheet` | Full-page cheat sheet |
| `#/stats` | Progress dashboard |
| `#/settings` | Settings, themes, key mappings, export/import, reset |

Global behaviours:
- `?` opens the **cheat sheet overlay** only when **no text-input context has focus**. Text-input contexts are the fake editor, typing tests, drills, games, and any `<input>`/`<textarea>`. (`?` is a vim command, and it is a common character in code being typed.) In those contexts use `Alt+c` (§2) or the visible "Cheat sheet" button. Document this in the UI.
- `Esc` inside the fake editor always belongs to the editor. **(default)** App-level actions (menu, pause, back) use a visible "Menu" button plus `Alt+m`. Never take over `Esc` or vim keys while the editor has focus.
- Prevent the browser's default for keys the fake editor needs when it has focus (e.g. `Ctrl-w`, `Ctrl-r`, `Ctrl-d`, `Ctrl-u`, `Tab`, `/`). Note: some combos (`Ctrl-w`, `Ctrl-t`, `Ctrl-n`) are reserved by browsers and cannot be intercepted; see §9.4 for how to handle this (alternate bindings).

---

## 5. The master command registry

`src/data/commands.ts` exports an array of `Command` entries (type in `src/types.ts`). **Every other feature reads from this.**

```ts
const ciw: Command = {
  id: "ciw",                      // unique stable id
  keys: "ciw",                    // display string of the keys, vim notation: <Space>, <C-w>, <S-h>, <Esc>
  seq: ["c","i","w"],             // tokenised key sequence, used for drills/matching
  name: "Change inner word",
  description: "Delete the word under the cursor and enter insert mode.",
  keywords: ["change","replace","word","rename"],  // extra search terms for the cheat sheet
  category: "text-objects",       // movement | editing | visual | text-objects | search | buffers-windows | lazyvim | explorer | files | misc
  context: "vim",                 // "vim" (core Vim/Neovim) | "lazyvim" (default LazyVim) | "lazyvim-extra" (needs a LazyVim extra; always reference-only)
  mode: "normal",                 // normal | insert | visual | command | explorer | picker
  lessonId: "t5-text-objects-1",  // null => reference-only (cheat sheet only)
  tier: 2,                        // difficulty 1-4, used for drill/boss pool selection
  example: { before: "x = \"hello\"", after: "x = \"\"", keys: "ci\"" },  // optional
  tip: "Works anywhere on the word, not just at the start.",              // optional
  lazyvimNote: null               // optional: set when LazyVim changes the meaning, e.g. on "H": "In LazyVim: previous buffer"
};
```

Rules:
- Entries with `lessonId: null` are **reference-only**: they appear in the cheat sheet, flagged "reference only", but never in lessons/drills/games.
- The user must be able to extend the cheat sheet by adding entries to this file (and optionally via a **user notes** feature at runtime, §13).
- A validation function runs at startup in dev mode: unique ids, valid categories, lessonId exists, etc. Log errors to console.

---

## 6. The fake Vim engine

### 6.1 Overview
A faithful subset of Neovim normal/insert/visual/command-line behaviour, operating on a text buffer. It must match real Neovim semantics for the supported commands, **with the LazyVim overrides from §2a applied when `profile` is `"lazyvim"` (the default)**. That includes the edge cases that matter for puzzles (cursor position after operations, end-of-line clamping, register contents, linewise vs charwise behaviour).

### 6.2 State model
```ts
interface VimState {
  lines: string[];
  cursor: { line: number; col: number };   // col is a character index; clamp in normal mode to len-1
  desiredCol: number;                      // for vertical movement (curswant)
  mode: "normal" | "insert" | "visual" | "visual-line" | "visual-block" | "command" | "operator-pending" | "replace";
  insertOneShot: boolean;                  // true while running one normal command from insert mode (i_CTRL-O)
  visualStart: Pos | null;
  pending: string;                         // partially typed command, shown in the status line (e.g. "2d")
  registers: Record<string, { text: string; type: "char" | "line" | "block" }>;  // '"', '0'-'9', 'a'-'z', '-', '/'
  undo: UndoStack;                         // linear undo/redo stack is sufficient; grouping rules below
  lastChange: Change | null;               // for '.'
  lastFind: { char: string; forward: boolean; till: boolean } | null;  // for ; and ,
  lastSearch: { pattern: string; forward: boolean } | null;
  searchHighlight: boolean;
  commandLine: string;
  message: string;                         // status messages (e.g. "3 fewer lines", "E37: No write since last change")
  modified: boolean;
  options: { profile: "lazyvim" | "neovim"; ignorecase: boolean; smartcase: boolean; hlsearch: boolean;
             tabstop: number; shiftwidth: number; expandtab: boolean; autopairs: boolean; smartEnter: boolean };
}
```
The engine exposes: `createState(text)`, `handleKey(state, key) -> { state, events }` where events are things like `{type:"write"}`, `{type:"quit", force:bool}`, `{type:"bell"}`, `{type:"message", text}`.

### 6.3 Supported modes
Normal, Insert, Replace (`R`), Visual (`v`), Visual-Line (`V`), Visual-Block (`Ctrl-v`), Command-line (`:`), Search (`/`, `?`), Operator-pending.

### 6.4 Supported commands (v1)
(Full list also appears in §7 per track. This is the engine contract.)

**Mode switching:** `i a I A o O` `Esc` (and `Ctrl-[`), `R`, `v V Ctrl-v`, `gv`. **`Ctrl-o` in insert mode** runs one normal-mode command and then returns to insert mode (status shows `-- (insert) --` meanwhile). The insert session continues: it stays one undo step and one `.` change. Optional setting: map `jk`/`jj` to Esc in insert mode (disabled by default; toggle in settings).

**Insert-mode auto-pairing** (matches LazyVim's default `mini.pairs` behaviour). Option `autopairs`, **default ON**, toggle in Settings and overridable per task (§7.4). Rules:
- Typing an opener `(` `[` `{` inserts the matching closer and leaves the cursor between them: `(|)`. The quote characters `"` `'` `` ` `` pair the same way, subject to the quote rules below.
- **Overtype:** typing a closer (`)` `]` `}` or a quote) when the next character is that same closer moves the cursor past it instead of inserting a duplicate. This is what makes `foo(bar)` typed character by character produce exactly `foo(bar)`.
- **Backspace on an empty pair:** `<BS>` with the cursor inside `(|)` (or any empty pair) deletes both characters.
- **Quote rules:** do not auto-pair a quote when the previous character is a word character (so the apostrophe in `don't` works) or when the next character is a word character. Typing a quote when the next character is the same quote overtypes it.
- **Enter between a pair:** `<CR>` with the cursor inside `{|}` (also `(|)` and `[|]`) puts the closer on its own line and leaves the cursor on a new indented line between them (indentation from `shiftwidth`/`expandtab`):
  ```
  {
      |
  }
  ```
  Setting `smartEnter`, default ON.
- Pairing applies only to characters the user **types in Insert mode** (and Replace mode does not pair). Text from `p`, `r`, `.`, ex commands, or lesson setup is never auto-paired.
- **Dot repeat** replays the literally inserted text (as Vim's `".` register does), including closers that were auto-inserted, not the original keystrokes. Undo granularity is unchanged: one insert session is one undo step.
- **Keystroke counting:** each key the user presses counts once; an auto-inserted closer costs no keystroke.
- The pairing logic is a pure function in the engine (`src/vim/autopairs.ts`) with **at least 25 test cases** (overtype, nested pairs, quotes after word characters, `<BS>` on pairs, `<CR>` between braces, interaction with undo and `.`).

**Motions:** `h j k l`, `w W b B e E ge`, `0 ^ $ g_`, `gg G {n}G`, `f F t T ; ,`, `%`, `{ }`, `( )` (optional), `M`, `H L` (screen motions in the `neovim` profile only; buffer switching in `lazyvim`, §2a), `zz zt zb` (scroll the cursor line to the middle/top/bottom), `Ctrl-d Ctrl-u Ctrl-f Ctrl-b`, `+ -` (optional), counts for all motions (`3w`, `5j`, `2fx`).

**Operators:** `d`, `c`, `y`, `>`, `<`, `g~`, `gu`, `gU` (case operators optional/tier 3). Operator doubling (`dd`, `cc`, `yy`, `>>`, `<<`), operator + motion (`dw`, `d$`, `c2w`, `y}`), operator + text object, operator + count (`3dd`, `d3w`), uppercase shortcuts (`D`, `C`, `Y`, `x`, `X`). `Y` is `y$` (Neovim default). `s`/`S` are substitute only in the `neovim` profile; in `lazyvim` they are Flash (§2a), so lessons teach `cl` and `cc` instead.

**Other edits:** `r{char}`, `~`, `J` (and `gJ`), `p P` (charwise and linewise semantics, counts), `u`, `Ctrl-r`, `.` (repeat last change including its count/text objects/inserted text), `Ctrl-a` / `Ctrl-x` (increment/decrement number; tier 3), `ZZ`, `ZQ`.

**Text objects:** `iw aw iW aW`, `is as` (optional), `ip ap`, `i" a" i' a' i\` a\``, `i( a( ib ab i) a)`, `i{ a{ iB aB i} a}`, `i[ a[ i] a]`, `i< a< i> a>`, `it at` (HTML/XML tags; tier 3). Must handle: cursor before the first quote on the line (searches forward on the line as Vim does), nested brackets, multi-line brackets/blocks, and the whitespace rules of `aw`.

**Visual mode:** extend with all motions and text objects, `o`/`O` to swap ends, operators `d c y > < ~ u U J r`, `p` (replace selection), `:` (opens command line with `'<,'>`). In the `lazyvim` profile `>`/`<` keep the selection (§2a). Visual-block supports selecting a column and `d y r ~ u U > <`. (Visual-block `I`/`A`/`c` multi-line insert is deferred to "Later".)

**Search:** `/pattern`, `?pattern`, `n N` (direction rule per profile, §2a), `*`, `#`. Search offsets are not required. Regex: use JavaScript RegExp with a documented translation of the common Vim magic-mode syntax (at minimum literals, `.`, `*`, `^`, `$`, `\<` `\>` word boundaries, `\(` `\)` groups converted, `\d`, `\s`, `\w`, character classes). `ignorecase`/`smartcase` respected per options. `:noh` clears highlight (and so does `<Esc>` in normal mode in the `lazyvim` profile).

**Ex commands (command-line mode):**
- `:w`, `:q`, `:q!`, `:wq`, `:x`, `:wa`, `:qa`, `:qa!`, `:e!` (revert) — these are **simulated**: they emit events and update a "modified" flag, show vim-style messages (e.g. `E37: No write since last change (add ! to override)`).
- `:s/pat/rep/[flags]`, `:%s/pat/rep/[flags]`, ranges (`:1,5s`, `:'<,'>s`, `.`, `$`, `%`), flags `g`, `i`, `I`. The `c` (confirm) flag and `&&` are deferred to "Later": using `c` shows `Confirm flag not simulated yet` and makes no change.
- `:d`, `:y`, `:m`, `:t`/`:co` with ranges (tier 3 / optional).
- `:{number}` jump to line.
- `:set` for a small set of options (`ignorecase`, `smartcase`, `hlsearch`, `number`, `relativenumber`; display-only where not logically relevant).
- `:noh`.
- Unknown commands: show `E492: Not an editor command: ...`.

**Registers:** unnamed `""`, yank `"0`, small delete `"-`, numbered `"1`-`"9` shifting for linewise/large deletes (tier 3), named `"a`-`"z` (and uppercase append) (tier 3 / later), `"_` black hole, search `"/`. Standard Vim rules for which register an operation writes to.

**Counts:** `{count}` prefix on everything that supports it, including multiplication of counts (`2d3w` = 6 words).

**Undo/redo:** `u`, `Ctrl-r`, undo granularity matching Vim: one undo step per normal-mode command; an entire insert-mode session (from entering to `Esc`) is one step; `.` repeat is one step. Cursor position after undo must match Vim (move to the start of the changed text).

**Dot repeat:** records the last change command (operator+motion/object, count, insert text, `r` char, `p`, etc.). Repeating with a new count replaces the old count.

**Later (not in v1 engine; reserved in the data model):** macros (`q`, `@`, `@@`), marks (`m`, `'`, `` ` ``), jump list (normal-mode `Ctrl-o`, `Ctrl-i`), `:g`/`:v`, folds, `gc`/`gcc` commenting (built into Neovim 0.10+, so in default LazyVim), simplified **Flash jump** (`s` + chars + label; default LazyVim), visual-block `I`/`A`/`c`, `:s` `c` flag, `gd`/LSP. Surround (`gsa`/`gsd`/`gsr`) is a LazyVim **extra**, not a default, so it stays reference-only even later unless the user enables it.

### 6.5 Fidelity and verification
- The engine must be covered by a table-driven test file: `{ name, before, keys, after, cursor, registers? }` cases, **at least 150 cases** covering every v1 command and the known edge cases (end-of-line, empty lines, single-line buffers, counts exceeding bounds, undo/redo interplay, dot repeat with each operator type, text objects with cursor positioned before/inside/after the target).
- Ground truth: expected results should be verified against real Neovim behaviour. Where `nvim` is installed, `scripts/nvim-golden.mjs` runs each case's keys in `nvim --headless -u NONE` and compares the results. That only checks the `neovim` profile with **auto-pairs off**, because `-u NONE` loads neither mini.pairs nor LazyVim's keymaps. Cases are therefore tagged:
  - `neovim`: checked against headless nvim.
  - `lazyvim`: profile overrides (§2a) and auto-pairs. Expectations come from LazyVim's keymap definitions and mini.pairs' documented behaviour, written by hand.
  - Any intentional deviation is recorded in `DEVIATIONS.md`.
- Invalid or incomplete sequences must not crash: they cancel the pending command (as Vim does) and optionally ring a "bell" event.

### 6.6 Rendering the editor
- Monospace text area drawn with DOM (one element per line) or `<canvas>`; DOM recommended for crispness and accessibility.
- Cursor: block in normal/visual, bar in insert, underline in replace/operator-pending. Visible blink optional.
- Line numbers (absolute/relative per option).
- Visual selection highlighting for all three visual types.
- Search highlighting.
- Status line: mode indicator (`-- INSERT --`, `-- VISUAL --`, etc.), pending command (e.g. `2d`), cursor position `line:col`, modified flag `[+]`, and a message area; command line shown at the bottom when typing `:`/`/`.
- Optional **key display overlay** ("showcmd"-style): shows the last N keys pressed, toggleable (on by default in lessons, off in tests).
- Handle IME/dead keys gracefully; ignore pure modifier presses.

---

## 7. Lesson system

### 7.1 Structure
- **Tracks** group lessons. Each **lesson** has a short explanation, a guided demo, and practice tasks.
- Linear unlocking within a track; tracks unlock in order **(default)**, but the user can optionally unlock all (setting: "Unlock everything").
- A task attempt **passes** when the goal is reached within **par × 3 keystrokes** without using "Show solution". Hints are allowed; they only cost stars. An attempt that reaches the goal over par × 3 counts as **solved but not passed**: the user sees the shorter route and a "Try again" button, and can move on.
- A lesson is **completed** when at least **90% of its tasks have a passing attempt** (rounded up: 9 of 10, 6 of 6, 8 of 8). On the summary screen, tasks without a passing attempt can be retried individually. Stars (1-3) are awarded by efficiency (see §10).
- Lessons can be replayed. Best score per lesson is saved.

### 7.2 Lesson page layout
1. **Header:** title, track, progress (task n / total), skip/back.
2. **Explain panel:** 2-6 short sentences + the commands introduced (rendered from the registry with keys displayed as styled keycaps) + a tiny example (before/after).
3. **Demo:** an animated, auto-played walkthrough in the fake editor (keys typed one by one with the key overlay), replayable. Optional per lesson but recommended for first lesson of each concept.
4. **Practice tasks:** the editor with a **task prompt** ("Delete the second word"), the goal text visible (diff-style: "target" pane or inline highlight of the expected change), a keystroke counter and par.
5. **Hint button** (reveals keys progressively; using hints reduces stars, never blocks progress) and **Show solution** (plays the optimal solution; marks the task as "revealed").
6. **Feedback:** on success show keystrokes used vs par, and if more than par, show a shorter route ("You could do this with `ciw` — 3 keys"). **(default)** A visible "Reset task" button plus the hotkey `Alt+r` (matched on `event.code` `KeyR`, §2) restarts the current task instantly. It is not a vim command, so it does not conflict.

### 7.3 Tracks and lessons (content for v1)

Each lesson below lists the commands it covers (ids from the registry). Implementers must author **at least 6-10 tasks per lesson**, increasing in difficulty, using real-looking text/code (JS, Python, config snippets, prose) rather than lorem ipsum. Every lesson teaches what works in **default LazyVim** (§2a). Where LazyVim changes a key, the lesson says so in one sentence.

**Track 1 — Survival basics**
1. Modes: Normal vs Insert; `i`, `Esc`, `a`, `I`, `A`, `o`, `O`
2. Save and quit: `:w`, `:q`, `:wq`, `:x`, `ZZ`
3. Quit without saving and the "No write since last change" error: `:q!`, `ZQ`, why `:q` fails when modified

**Track 2 — Moving around**
1. Basic motions: `h j k l`, counts
2. Word motions: `w b e W B E ge`
3. Line motions: `0 ^ $`, `gg G`, `{n}G`
4. Find on line: `f F t T ; ,`
5. Paragraph/bracket/screen: `{ } % M zz Ctrl-d Ctrl-u` (the lesson explains that `H`/`L` switch buffers in LazyVim and are covered in Track 7)

**Track 3 — Editing**
1. Delete: `x X dd D dw db de d$ d0`
2. Change: `cw cc C ce cl` (the lesson explains that `s`/`S` are Flash jumps in LazyVim; `cl` and `cc` do what `s`/`S` do in plain Vim)
3. Replace and join: `r R J ~`
4. Undo/redo/repeat: `u Ctrl-r .`
5. Counts with operators: `3dd d3w 2cw`
6. Indent: `>> <<`, `>` in visual (in LazyVim the selection stays, so `>` can be pressed repeatedly)
7. Typing code in insert mode with auto-pairs: overtyping closers, `<BS>` on an empty pair, `<CR>` inside `{}`, quotes next to words, `Ctrl-o` for a single normal command from insert mode, `<C-s>` to save from insert mode

**Track 4 — Copy, paste, visual**
1. Yank and paste: `yy yw y$ p P`, linewise vs charwise paste
2. Visual mode: `v V` + motions + `d y c`
3. Visual-block: `Ctrl-v` to select a column, then `d`, `y`, `r`, `~`/`u`/`U`, `>` (multi-line `I`/`A` is deferred to "Later")
4. Swap and tweak: `o` in visual, `gv`, `p` over a selection, the register gotcha (`"0`)

**Track 5 — Text objects**
1. Words and paragraphs: `iw aw ip ap` with `d c y`
2. Quotes: `i" a" i' a'`
3. Brackets: `i( a( i{ a{ i[ a[ i< a<`
4. Tags (tier 3): `it at`
5. Combining objects with dot repeat

**Track 6 — Search and replace**
1. Search: `/ ? n N * #`, `:noh` and `<Esc>` to clear highlights (in LazyVim, `n` always goes down the file and `N` always goes up, even after `?`)
2. Substitute basics: `:s`, `:%s`, flags `g`, `i`
3. Ranges: `:1,5s`, `.`/`$`, visual `:'<,'>s`
4. Regex basics for substitutions

**Track 7 — LazyVim navigation** (uses the fake LazyVim workspace, §9)
1. The file explorer (snacks.nvim): toggle, focus, move, open a file, open/close directories, go up a directory
2. Explorer actions: add (trailing `/` makes a directory), delete, rename, copy, move, yank/paste a file
3. Moving between explorer and file and back (`<C-h>`/`<C-l>`)
4. Buffers: next/previous (`<S-h>`/`<S-l>`, `[b`/`]b`), alternate buffer, buffer picker, close buffer, close others, reopen
5. Windows/splits: split, move between windows, close
6. Finding things: find file, live grep, recent files
7. Putting it together: multi-step "real-world" scenarios

**Optional Track 8 — Later (not v1):** macros, registers, marks, surround, commenting, jump list.

### 7.4 Task format
`src/data/tasks/track-N.ts`, typed as `Task` in `src/types.ts`:
```ts
const task: Task = {
  id: "t5-l2-04",
  lessonId: "t5-text-objects-2",
  prompt: "Change the text inside the quotes to \"world\".",
  start: { text: "const greeting = \"hello\";", cursor: [0, 6], mode: "normal" },  // cursor before the quotes: ci" searches forward
  goal:  { text: "const greeting = \"world\";" },     // required final text
  goalCursor: null,                                    // optional required cursor position
  goalRegisters: null,                                 // optional register assertions
  par: 9,                                              // keystrokes of solutions[0]: c i " w o r l d <Esc>
  solutions: [ "ci\"world<Esc>" ],                     // 1+ accepted/optimal key strings (for demo/hints/replay)
  hints: ["Use change + inner + quote.", "ci\""],
  allowed: ["ci\"","ciw"],                             // commands this task is meant to teach (informational)
  restrict: null,                                      // optional: ban certain keys (e.g. no arrow keys, no mouse)
  checkMode: "flexible",                               // "flexible" | "strict"
  autopairs: false                                     // see below; this solution types no brackets/quotes in insert mode
};
```
- `par` is the length of the best solution the author knows of, not a proven minimum. The validator checks that `solutions[0]` reaches the goal in exactly `par` keystrokes. If a user beats par, record their route in stats; it can be used to improve the task later.
- **Auto-pairs per task:** tasks add an optional field `autopairs: true | false` (default: the global setting, which is ON by default). Any task whose solution types bracket or quote characters in Insert mode **must declare it explicitly**, and `solutions`/`par` are authored for that setting. The content validator runs each solution with the declared setting.
- **Flexible checking (default for puzzles):** success when the buffer text equals `goal.text` (and optional cursor/register conditions). Any key route is accepted. Score uses keystrokes vs par.
- **Strict checking (drills):** the user must enter exactly one of `solutions` (compared as a key sequence); used where the point is to practise a specific command.
- Disabled by default for all tasks: arrow keys, Home/End, PageUp/PageDown, mouse clicks in the editor, and (in vim tasks) holding keys down for repeat beyond a small threshold. Show a gentle message ("Try a vim motion instead") and do not count them as valid input (setting to allow them).
- Keystroke counting: count each key press that changes state or is part of a command (including `Esc`, each typed character in insert mode). Modifier-only presses are not counted. Document the rule; make it a pure function so it's testable.

---

## 8. Practice modes

All in `#/practice`. Each mode reads from the registry/tasks/texts and writes results into stats.

### 8.1 Typing test (speed and accuracy)
- Durations: 15 s, 30 s, 60 s, 120 s; or fixed word count (10/25/50/100); or custom.
- Text sources: **programming text (default, see §8.1a)**, common English words, English quotes/sentences, numbers+symbols, and **weak-pairs text** (§8.7). For prose sources, toggles: punctuation on/off, numbers on/off, capitalisation on/off.
- Behaviour: standard test UI — text displayed, caret, correct chars coloured, incorrect chars marked. A mistake does not block progress (default). Two optional modes:
  - **"Stop on error"**: the caret does not advance until the expected character is typed.
  - **"Sudden death"**: the first uncorrected error ends the test, and the result shows how far the user got.
- Backspace allowed (setting to forbid at word level).
- Metrics (computed on completion and live): **gross WPM** (all chars / 5 / min), **net WPM** (correct chars / 5 / min), **accuracy %** (correct keystrokes / total keystrokes), **consistency** (stddev of per-second WPM), raw errors, corrected errors.
- **Out-of-order detection:** log every error with expected vs typed character and the previous character. A **transposition** is detected when the user types char B then char A where A,B were expected in order (i.e., the two chars of a bigram swapped). These are stored for the weak-pair system and surfaced in stats as "Transposition errors".
- Result screen: WPM, accuracy, graph of WPM over time, list of mistyped keys/bigrams, personal-best marker, "Retry" and "Next" buttons.

### 8.1a Programming-text typing (the priority text source)

The purpose of the typing side is to make the user fast and accurate at typing **code**, where the hard parts are symbols, shifted characters, and naming styles, not common English words.

**Text categories (selectable presets, mixable):**
- **Brackets & braces:** `() [] {} <>` in realistic nesting (`foo(bar[0], { a: 1 })`).
- **Operators:** `=> -> :: === !== <= >= && || ?? ?. ++ -- += -= *= /= %=` and friends.
- **Punctuation & terminators:** semicolons, colons, commas, dots, trailing commas, `;` at line ends.
- **Quotes & strings:** `'single'`, `"double"`, `` `template ${literals}` ``, escapes (`\n \" \\`), regex literals.
- **Naming styles:** `camelCase`, `PascalCase`, `snake_case`, `SCREAMING_SNAKE_CASE`, `kebab-case`, with realistic identifiers built from a word list (`getUserById`, `MAX_RETRY_COUNT`, `is_valid_token`, `UserProfileCard`, `background-color`).
- **Shell & paths:** `git commit -m "msg"`, `ls -la ~/.config/nvim`, `$HOME`, `./src/utils/format.js`, pipes and redirects.
- **Markup/data:** JSON, HTML tags and attributes, CSS rules, SQL, Markdown.
- **Full snippets:** short functions, loops, conditionals, config files (including **Lua**, since Neovim is configured in Lua).
- **Languages (filterable):** JavaScript/TypeScript, Python, Lua, Bash, C#, JSON, HTML, CSS, SQL, Markdown.

**Passage shapes:**
- **Single-line mode (default):** one line of code at a time.
- **Multi-line mode:** snippets with newlines; the user presses Enter at line ends. After Enter the next line's indentation is **inserted automatically** (the user does not type leading whitespace). Setting "type indentation myself" is OFF by default.

**Auto-pairs in typing tests** (option "Auto-close brackets/quotes", default ON in code mode to match LazyVim; independent of the vim-task setting but initialised from it):
- The target is the *final text*. When the user types an opener, the closer appears automatically as dimmed "ghost" text ahead of the caret; ghost characters are **not** counted as typed or expected characters.
- The user then types the contents and **types the closer themselves**, which overtypes the ghost (see §6.4 overtype rules). So the keystroke sequence the user must produce is exactly the target text, character by character, and WPM/accuracy are computed on those keystrokes.
- Correctness per keystroke: a keystroke is correct if it equals the next expected target character, whether or not it overtypes a ghost closer. If the user skips typing the closer and moves on, that is an error (missing character), exactly as in a test without auto-pairs. The final text (ghosts removed or overtyped) must equal the target.
- `<BS>` on an empty auto-inserted pair removes both. If auto-pairs is OFF, the test behaves as a plain typing test.
- **Multi-line mode:** ghost closers only appear on the current line. Pressing Enter drops any ghost still ahead of the caret on that line. If the target expects a closer there and it was not typed, that is a missing-character error as usual. Smart Enter (§6.4) does **not** apply in typing tests. The layout always comes from the target: after Enter, the next line's indentation is inserted exactly as it appears in the target, so a `}` on its own line is already correctly dedented and the user just types `}`.
- The typing-test engine and the vim engine share the same `src/vim/autopairs.ts` logic.

**Shift and symbol accuracy (explicit error classes):**
- Every error is classified as: *wrong key*, *transposition* (two adjacent characters swapped), *missed shift* (expected `A` or `_` or `{`, got `a` or `-` or `[`), *extra shift* (the reverse), *missing character*, or *extra character*.
- Stats track accuracy and latency **per symbol and per shifted character** separately from letters, with a symbol heatmap (`; : ' " ( ) [ ] { } < > _ - = + | \ / ? ! @ # $ % ^ & *`), plus the most common confusions ("`_` typed as `-`: 12 times", "`{` typed as `[`").
- (Shift-key timing measurement was considered and dropped: `keydown` ordering does not reliably show shift timing across browsers and OSes, and missed/extra-shift errors already capture the useful signal.)

**Symbol drills:** a generator that builds short, rhythmic bursts from (a) real code tokens and (b) synthetic symbol clusters (`(){};`, `=> {}`, `[]`, `__init__`, `${}`), weighted toward the user's weakest symbols and confusions. Selectable as "Symbols warm-up" (60 s).

**Scoring for code:** WPM uses the standard 5 characters per word and also shows characters per minute. Personal bests are kept **separately per preset and per language**, because code WPM is naturally lower than prose WPM and the two should not be compared.

### 8.2 Vim tests
- A **fixed-length set of N edit tasks** (default 10) drawn from the user's unlocked commands (or a chosen track), scored on total time, total keystrokes vs par, and accuracy (tasks failed/reset).
- Variants: **Timed** (e.g. 3 minutes: solve as many as possible) and **Golf** (fewest keystrokes, no time limit).
- Result screen with per-task breakdown and best-route playback.

### 8.3 Drill mode (no timer)
- Pick a command (or a set, or a lesson's commands); the engine repeats generated micro-tasks for it, strict checking, 20 reps, instant feedback. Counts as practice for spaced repetition. Warm-up preset: "5-minute warm-up" combining the user's most due commands.

### 8.4 Mixed mode
- Each round: **type** a line/sentence (typing scoring applies), then a **deliberate typo/change request** appears in the text, which must be fixed with vim commands (flexible checking), then the next line. Alternates typing and editing to train insert↔normal switching. Rounds scored as a combination: typing accuracy/WPM + edit keystrokes vs par.

### 8.5 Sandbox
- Free editor with a configurable starting buffer (presets: empty, JS file, prose, a long file to practise movement), a live key display, mode indicator, register viewer panel, and an undo-history view. No scoring. A "Show command info" feature: while hovering a pending command, the status shows its name from the registry. A "Reset" button and a "Load my own text" textarea.

### 8.6 Weak spots mode
- Builds a session from the user's worst items: commands with low success rate/slow solve time/frequent cheat-sheet lookups (§13), chosen using the SRS data (§11), and the weakest letter pairs and symbols, taken from the weak-pair stats (§8.7). Mixes drills and short typing bursts.

### 8.7 Weak-pair (bigram) training
- Stats track, per **bigram** (ordered 2-char sequences) and per key: attempts, errors, average inter-key latency, and transposition count.
- The text generator (`src/typing/textgen.ts`) builds words/sequences emphasising the user's weak bigrams (e.g. pick real words containing them first; fall back to short synthetic sequences like "tht eth hte"). Mix ratio: ~50% weak material, ~50% normal.
- A **finger map / keyboard heatmap** in stats shows error rate and latency per key and flags left/right hand alternation problems.

---

## 9. Fake LazyVim workspace

A simulated editor environment for Track 7 and certain tasks. It wraps the vim engine and adds what **default LazyVim (v14+)** provides: the **snacks.nvim explorer**, buffers, windows, and **snacks.nvim pickers**. (Older LazyVim versions used neo-tree and telescope. Those are now optional extras and are not simulated.)

### 9.1 Model
```ts
interface Workspace {
  fs: FsDir;                                  // { type: "dir", children: { "src": {...}, "README.md": { type: "file", content: "..." } } }
  buffers: { id: number; path: string; state: VimState; modified: boolean }[];  // ordered buffer list
  currentBuffer: number;
  altBuffer: number | null;                   // for <Space>bb / <Space>`
  windows: WindowLayout;                      // layout tree (splits); each window shows a buffer and has its own cursor
  focus: "explorer" | `window:${number}` | "picker" | "cmdline";
  explorer: { open: boolean; cursorPath: string; expanded: Set<string>; showHidden: boolean; selected: Set<string>; yanked: string[] };
  picker: { kind: "files" | "grep" | "buffers" | "recent"; query: string; cursor: number } | null;
  recentFiles: string[];
  messages: string[];
}
```
- Preloaded with a small realistic project (e.g., 8-15 files across 3 folders, such as a tiny web app: `index.html`, `src/app.js`, `src/utils/format.js`, `package.json`, `README.md`, …). A few **different** projects selectable to avoid memorising a single layout.

### 9.2 Rendering
Layout mimicking LazyVim: a file explorer panel on the left (snacks explorer style, with a filter input line at the top), a **bufferline** (tabs) at the top showing open buffers with a modified marker, the main window(s), a status line with mode/filename/branch placeholder, and a command line. Which-key style popup after pressing `<Space>` and pausing (~300 ms) listing available next keys (this is both realistic and educational).

### 9.3 Default key mappings (v1; **must be data-driven and editable by the user in Settings**)
These were checked against `lazyvim.org/keymaps` (default install, no extras) in December 2026. **The implementer must re-check them against the current page and correct any that differ**, then keep them in `src/lazyvim/keymap.ts` as data.

| Action | Keys |
|---|---|
| Toggle file explorer | `<Space>e` (root dir), `<Space>E` (cwd); aliases `<Space>fe` / `<Space>fE` |
| Focus: move between windows (incl. explorer) | `<C-h>` `<C-j>` `<C-k>` `<C-l>` |
| Previous / next buffer | `<S-h>` / `<S-l>` (also `[b` / `]b`) |
| Alternate (other) buffer | `<Space>bb` or ``<Space>` `` (`<C-^>`/`<C-6>` is **not taught**: browsers use `Ctrl+6` to switch to tab 6 and it cannot be intercepted; reference-only) |
| Buffer picker | `<Space>,` or `<Space>fb` |
| Delete (close) buffer | `<Space>bd` |
| Delete other buffers | `<Space>bo` |
| Find files | `<Space><Space>` / `<Space>ff` (root dir), `<Space>fF` (cwd) |
| Live grep | `<Space>/` (root dir) / `<Space>sg` |
| Recent files | `<Space>fr` |
| Save file | `<C-s>` (also `:w`) |
| New file | `<Space>fn` |
| Quit all | `<Space>qq` |
| Windows prefix | `<Space>w` (e.g. `<Space>wd` delete window, `<Space>-` split below, `<Space>\|` split right) |
| Window resize | `<C-Up>` etc. (display only) |

**Explorer (snacks.nvim) keys while the explorer has focus** (verify against the snacks.nvim explorer docs):
- Moving and opening: `j`/`k` move; `<CR>` or `l` opens a file or toggles a directory; `h` closes a directory; `<BS>` goes up one directory; `Z` closes all directories.
- Selection: `<Tab>` selects/deselects for multi-file actions.
- File actions:
  - `a` adds a file (a name ending in `/` creates a directory).
  - `d` deletes the current/selected files (with a confirm prompt).
  - `r` renames.
  - `c` copies (selected files into the current directory, or with no selection asks for a new name).
  - `m` moves (selected files into the current directory, or with no selection renames).
  - `y` yanks file paths; `p` pastes (copies) the yanked files into the current directory.
- Other: `H` toggles hidden files, `I` toggles git-ignored files, `u` refreshes, `P` toggles preview (display only), `q`/`<Esc>` closes, `/` (or `i`) focuses the filter input.
- `o` (open with system app) is reference-only.

**Picker (snacks.nvim) keys:** the picker opens with the input focused. Typing filters with fuzzy matching. `<C-j>`/`<C-k>` or `<Down>`/`<Up>` move through results (`<C-n>`/`<C-p>` are reference-only because browsers reserve `Ctrl+n`). `<CR>` opens, `<C-s>` opens in a horizontal split, `<C-v>` in a vertical split, `<Esc>` closes. In the buffer picker, `<C-x>` (or `dd` in normal mode) closes a buffer.

### 9.4 Browser-reserved key handling
Browsers reserve some shortcuts (`Ctrl-w`, `Ctrl-t`, `Ctrl-n`, `Ctrl-Tab`, `Ctrl-Shift-*`...). The app cannot reliably intercept them. Strategy:
- Attempt `preventDefault()` for combos that *can* be intercepted (e.g. `Ctrl-s`, `Ctrl-r`, `Ctrl-d`, `Ctrl-u`, `Ctrl-f`, `Ctrl-b`, `Ctrl-h/j/k/l`, `Ctrl-o`, `Ctrl-v` in most browsers). On a first-run "keyboard check" screen, have the user press the Ctrl combos the app needs and report any their browser swallowed, so the app can suggest alternates.
- Never interceptable on Windows/Linux: `Ctrl-w`, `Ctrl-t`, `Ctrl-n`, `Ctrl-Tab`, `Ctrl+1`–`Ctrl+9` (including `Ctrl-6`/`Ctrl-^`). Lessons never require these. `Ctrl-w` window commands are taught as LazyVim's `<Space>w` equivalents (`<Space>wd`, `<Space>-`, `<Space>|`), and `Ctrl-w …` is **reference-only**. A Settings option **"Alternate key for Ctrl-w"** maps a chosen sequence (default `<Space>w`) to the `Ctrl-w` prefix in the fake editor.
- **macOS:** the browser uses Cmd for its own shortcuts, so most Ctrl combos (including `Ctrl-w`) reach the page there. The app still teaches the `<Space>w` route so that lessons work the same everywhere.
- Document all of this clearly in the UI where relevant and in the README's "Known limitations".

### 9.5 Tasks in the LazyVim workspace
Task goal conditions are workspace assertions: "buffer X is current", "buffers open = {…}", "file Y exists at path Z", "explorer is closed", "window layout is a vertical split showing A and B", "file contents equal…". Task prompts are in plain language ("Open `src/app.js`, then jump back to `README.md`"). Flexible checking only. Keystroke par applies.

---

## 10. Scoring, combos, stars

Shared module `src/scoring.ts`.

**Vim tasks:**
- `efficiency = par / max(par, keystrokes)` (1.0 = optimal).
- Stars: ★ completed; ★★ efficiency ≥ 0.6; ★★★ efficiency ≥ 0.85 **and** no hints/reveal.
- Task score = `1000 * efficiency * speedFactor - hintPenalty`, where `speedFactor` ranges 0.7-1.0 based on time relative to an expected time (`par * 0.6 s + 5 s`).

**Typing:**
- Primary: net WPM and accuracy. A **clean-streak combo** counts consecutive correct characters; multiplier tiers at 10/25/50/100 chars; any mistake resets the combo (visible, with sound/animation, toggleable).
- "Accuracy first" philosophy: result screens lead with accuracy; personal bests are recorded separately for speed and for "best WPM at ≥ 97% accuracy".

**Games:** each game has its own score formula but always includes accuracy/combo so mashing is punished.

---

## 11. Spaced repetition (SRS)

`src/srs.ts`: per-command schedule. (Letter pairs and symbols are **not** scheduled with SRS. The weak-pair stats in §8.7 already rank them, and Weak Spots mode reads those directly.)
- Fields: `ease`, `intervalDays`, `dueAt`, `lastResult`, `streak`, `lapses`, `avgSolveMs`.
- Update after every drill/task attempt involving the command: success + fast → interval grows (×ease); failure or very slow → lapse, interval resets to 1 day, ease decreases (min 1.3). Use an SM-2-like algorithm.
- A "**Review**" session on the home page lists commands due today, and feeds the Weak Spots mode and the daily challenge.
- Cheat-sheet lookups are logged as a soft signal (reduce ease slightly after N lookups of the same command in a week).

---

## 12. Games

All games: keyboard only, pausable (`Alt+m` or the visible Pause button; also auto-pause when the tab loses focus), show accuracy and combo, store high scores and run history, can be launched from `#/games`, use a shared `requestAnimationFrame` game loop with a fixed-timestep update, respect a "reduced motion" setting, and support difficulty (Easy/Normal/Hard) adjusting speed/spawn rates. Each game offers a **typing variant** and a **vim variant** where it makes sense.

### 12.1 Space shooter (typing + vim)
- **Typing variant:** words descend from the top; typing a word fires a laser at it. Type the first letter to lock a target; mistakes reset the lock and the combo. Waves of increasing speed and length; occasional "boss" long words/sentences. Words drawn from the chosen text source, weighted to weak pairs. A **code mode** (default) makes the enemies code tokens and identifiers (`getUserName`, `max_retries`, `=>`, `{}`, `.map(x => x)`), weighted toward the user's weak symbols; auto-close behaviour follows §8.1a.
- **Vim variant:** enemies are text artefacts (a typo word, a stray quoted string, a whole junk line) displayed as lines in a small buffer; the player clears them with vim commands (`dw`, `dd`, `ci"`, etc.). Each enemy specifies which commands defeat it, drawn from the user's unlocked commands; wrong edits damage the player's "buffer integrity".
- Lives/health, shield power-ups (e.g. a streak of clean kills), score by words/chars + combo.

### 12.2 Survival / boss ("Overflow")
- A buffer slowly fills with garbage lines/typos/unwanted text on a timer; the player must clean it with vim commands before it hits the bottom of the screen. Escalating difficulty; boss rounds require multi-step edits (e.g. restructure a function) with par. Tasks drawn from the task library using `checkMode: "flexible"`. Game over when overflow exceeds the limit.

### 12.3 Ghost race
- Typing or vim-task race against a **ghost** of the user's previous best run on the same text/task set (recorded as timestamped keystrokes in local storage). Shows the ghost cursor/progress. Beating the ghost updates it.

### 12.4 Daily challenge
- A fixed set (default 5) of tasks/typing passages generated deterministically from the **local date** (seeded PRNG, e.g. mulberry32 with a seed from `YYYY-MM-DD`), so the same set appears on a given day without a server. Mixture of typing + vim. Tracks a **streak** (consecutive days completed) and the best score per day. Draws on due SRS items where possible but must stay deterministic for the day **(default)**: use SRS only to choose among ≥ N candidates with the seeded RNG, or skip SRS influence to keep it simple.

### 12.5 Other (optional, later)
- Word-golf ("type this passage in as few keys as possible using vim copy/paste tricks"), memory-match of commands to descriptions, etc.

---

## 13. Cheat sheet

Purpose: a **fast, searchable reference** to look up while coding in real projects.

**Page and overlay:**
- Full page at `#/cheatsheet` and a compact overlay opened by `?` (when no text-input context has focus, §4), by `Alt+c`, and by a persistent "Cheat sheet" button. The page must also be usable as a **standalone pinned browser tab** (fast load, minimal chrome, remembers last search/filter) and print nicely (`@media print` compact two/three-column layout, no theme colours).
- **Instant search** across `keys`, `name`, `description`, `keywords`, with fuzzy matching and ranking (exact key matches first; matches in `keywords` count). Searching "delete word", "close buffer", "dw", `<Space>bd`, "quit without saving" must all return the expected commands first. Case-sensitive key matching where meaningful (`G` vs `g`).
- **Filters:** category, context (vim / LazyVim), mode, "only commands I've learned", "reference only", "starred".
- **Display:** keys rendered as keycaps; each entry shows name, description, example (before → after) when available, and tip. Entries with a `lazyvimNote` show it prominently (e.g. `H`: "In LazyVim: previous buffer"). Entries with context `lazyvim-extra` carry an "extra (not in default LazyVim)" badge.
- **Starring/favourites** and **personal notes** per command stored locally. A "My sheet" view shows starred commands only.
- **Add your own entries:** a simple form to add a custom command (keys, description, category) saved locally and merged into the registry at runtime (marked "custom").
- **"Practise this"** button on entries that have a lesson/drill: jumps to the drill for that command.
- **Lookup logging** (§11) when the user opens/expands an entry (debounced) — setting to disable.
- Keyboard-friendly: `/` focuses search (on the cheat sheet page), arrow keys/`j`/`k` move through results, `Esc` clears/closes.
- The cheat sheet must include **all** registry entries including reference-only ones (the "later" list: macros, registers, marks, surround, commenting, jump list, `gd`, LSP basics, folds, etc.) plus a broad set of LazyVim shortcuts beyond what lessons cover. Content authoring: at least **250 entries** at v1 (Neovim core + LazyVim defaults), each with correct keys and a one-line description.

---

## 14. Stats and progress dashboard (`#/stats`)

- Time-range filter (7 d / 30 d / all).
- **Typing:** line graph of net WPM and accuracy per session; personal bests (by test length); average vs best; consistency; sessions count; total time practised.
- **Keyboard heatmap:** per-key error rate and average latency; list of worst keys and worst bigrams; **transposition errors** list ("th→ht: 14 times").
- **Code typing:** symbol heatmap and the most common symbol/shift confusions, missed-shift and extra-shift counts, personal bests per language and preset, accuracy on brackets/operators/naming styles separately from letters.
- **Vim:** commands mastered (SRS state), lessons completed with stars, average efficiency over time, weakest commands, most looked-up commands, average solve time per track.
- **Activity:** practice-minutes per day (calendar heat strip) and the daily-challenge streak.
- Charts drawn with `<canvas>` or inline SVG by a small in-house module (no chart libraries).

---

## 15. Persistence

All state under namespaced keys, e.g. `vimtype:v1:settings`, `vimtype:v1:progress`, `vimtype:v1:stats`, `vimtype:v1:srs`, `vimtype:v1:ghosts`, `vimtype:v1:cheatsheet` (stars, notes, custom entries).

- **Schema versioning + migrations** in `src/store.ts` (`schemaVersion` field; migration functions).
- **Multiple tabs:** the app is expected to be open in more than one tab at once (e.g. the cheat sheet pinned next to a practice tab). Rules:
  - Never write a whole in-memory snapshot over a key. Each save is **read-modify-write**: read the current stored value, apply only this tab's change, write it back.
  - Listen for the `storage` event and refresh the in-memory store (and visible UI) when another tab changes a key.
  - Append-only data (sessions, lookups) is merged by ID, never replaced.
  - A unit test simulates two tabs writing interleaved changes and checks that neither change is lost.
- **IDs:** every stored session, task attempt, ghost recording and custom cheat-sheet entry has a unique `id` (`crypto.randomUUID()`) and a `createdAt` timestamp. These are what make merge-import and multi-tab merging possible.
- **Size discipline:** cap stored session history (e.g. keep the last 500 sessions in full detail, roll older ones into daily aggregates). Per-key/per-bigram stats stored as aggregates, not raw events. Ghost recordings limited to a few per mode.
- **Export:** a button producing a single JSON file download of everything (`vimtype-backup-YYYY-MM-DD.json`). **Import:** file picker; validate schema; offer "Replace" or "Merge" (merge = keep best scores, union of history de-duplicated by `id`). Never silently overwrite.
- **Reset:** per-area and full reset with confirmation.
- The app must show a gentle reminder to export occasionally (e.g. if it's been > 30 days or on first visit after clearing storage) since browser data can be wiped. Setting to disable.

---

## 16. Settings (`#/settings`)

- **Theme** (§17), font family (monospace stack choice), font size (editor and UI), line height.
- **Typing:** default text source (programming text by default), preferred languages, passage shape (single-line/multi-line), auto-close brackets/quotes in typing tests, "type indentation myself", default test length, punctuation/numbers toggles (prose only), stop-on-error, sudden death, allow backspace, show live WPM, caret style.
- **Vim:** editor profile (`LazyVim` default / `plain Neovim`, §2a), auto-pair brackets/quotes in insert mode (default on), smart Enter between pairs (default on), show key overlay, relative/absolute line numbers, allow arrow keys, `jk`→Esc mapping toggle, tabstop/shiftwidth, "alternate Ctrl-w key", hint behaviour.
- **LazyVim key mappings editor:** table of actions → keys, editable, reset-to-defaults.
- **Keyboard layout** for finger map/heatmap.
- **Sound:** master toggle, volume, key-click sound, error sound, combo sounds (WebAudio-generated tones, no audio files needed).
- **Effects:** reduced motion, combo flash, screen shake (off by default).
- **Data:** export, import, reset.
- **Unlock everything** toggle (for returning/advanced users).

---

## 17. Themes and visual design

- Implemented with CSS custom properties on `:root[data-theme="..."]`; the whole UI and editor must read from variables (no hard-coded colours).
- Variables (minimum): `--bg`, `--bg-alt`, `--surface`, `--text`, `--text-dim`, `--accent`, `--accent-contrast`, `--correct`, `--error`, `--warning`, `--cursor`, `--selection`, `--search-hl`, `--border`, `--keycap-bg`, `--keycap-text`, plus syntax colours for code snippets (`--syn-keyword`, `--syn-string`, `--syn-comment`, `--syn-number`).
- **Themes shipped (v1):** at least 6 — `light`, `dark` (default follows `prefers-color-scheme`), `gruvbox-dark`, `tokyo-night`, `catppuccin-mocha`, `solarized-dark`, and a `high-contrast` accessibility theme. Adding a theme = adding one object to `src/data/themes.ts`.
- **Look and feel (default direction):** clean, minimal, terminal-inspired (Monkeytype-like layout: centred content, generous spacing, monospace for all game text), with small arcade flourishes (combo counter, level-up toast, star animations) that are subtle and can be disabled. Keycap styling for keys throughout the app. Smooth but short transitions; no layout shift while typing.
- Responsive for desktop widths; cheat sheet and stats readable on narrow screens.

---

## 18. Accessibility

- Full keyboard operability of all non-game UI (tab order, visible focus rings, ARIA labels/roles on custom components, live regions for results and messages).
- Colour is never the only signal (errors also use underline/shape; `high-contrast` theme provided).
- Respect `prefers-reduced-motion`; provide a manual toggle; no flashing > 3 Hz.
- Font size scalable to at least 200% without breaking layout.
- The fake editor exposes its text to screen readers via an `aria-live` region of the current line/mode **(best effort, documented limitation)**.

---

## 19. Content authoring requirements

The implementer must author real content, not placeholders:
- **Commands:** ≥ 250 registry entries with accurate keys and descriptions (core Vim/Neovim + default LazyVim, with `lazyvimNote` on every key LazyVim changes), categorised, with keywords for searchability.
- **Lessons:** all v1 tracks (1-7) with lesson explanations written in friendly, concise language.
- **Tasks:** ≥ 6-10 per lesson (aim for ≥ 250 total), each verified: running `solutions[0]` through the engine from `start` must produce `goal` with keystroke count = `par`. Include a **content validation script/page** that checks every task this way and fails loudly on mismatch.
- **Texts:** ≥ 400 typing passages across categories. Code is the majority: ≥ 250 code lines/snippets across JS/TS, Python, Lua, Bash, C#, JSON, HTML, CSS, SQL (at least 15 per language, covering brackets, operators, quotes/strings, naming styles, and shell/paths), plus a generator for identifiers in all five naming styles from a word list of ≥ 300 programming-flavoured words. Also: a common-words list of ≥ 1000 words and ≥ 100 prose sentences for the prose source.
- **Workspaces:** 3 sample fake projects for LazyVim tasks (one of them a small Neovim Lua config, since the user works in one).
- Avoid copyrighted text: use original sentences, public-domain texts, or generated code examples.

---

## 20. Delivery phases

### 20.1 How the build is run
The whole product (Phases 0–3) is built **in one unattended run**: the user is not checking in between phases. The phases below are therefore **build milestones**, not separate releases. Rules for the run:
- Work through the milestones in order. At the end of each one, the app must build, `npm run check` must pass, and the milestone's features must work when served locally. Do not start the next milestone on a broken one.
- If git is available, commit at least once per milestone (one commit per feature is better), with messages naming the milestone.
- Do not stop to ask questions. When something is unclear, pick the option that best fits this spec and the user's goals (§1), log it in `DECISIONS.md`, and keep going.
- Anything that needs the user (accounts, a GitHub repo, settings in a web UI) goes in a "For you to do" list at the top of `PROGRESS.md`. It never blocks the run.
- **This spec is frozen** once the build starts. Do not edit `spec.md` during or after the build. All working notes live in separate files at the repo root:
  - `PROGRESS.md`: milestone checklist, what is done, what is left, known bugs, the "For you to do" list.
  - `DECISIONS.md`: each judgement call or interpretation of this spec, with date, the choice, and why. If something in the spec turns out to be wrong, it is recorded here, never by editing the spec.
  - `DEVIATIONS.md`: known differences between the fake editor and real Neovim/LazyVim (§6.5).
- Bundling for production, compression, and GitHub Pages deployment are **deferred** (§21a). The user tests the app locally with a plain static server. Hosting is discussed with the user once they are happy with the app.

### 20.2 Milestones

**Phase 0 (project setup):**
Repo scaffold: `package.json` with the dev scripts in §21a, `tsconfig.json`, `src/types.ts` with all schema types, `scripts/build.mjs` (dev build and watch), test runner, `.gitignore`, `PROGRESS.md`/`DECISIONS.md`/`DEVIATIONS.md`, and an empty app shell showing the router and theme switcher. Prove the local loop works end to end: `npm run check` passes, `npm run dev` builds into `dist-dev/`, and the app loads from `python3 -m http.server 8000`.

**Phase 1a (immediately useful core):**
Cheat sheet (search, filters, stars, notes, custom entries, full ≥ 250-entry registry) · vim engine core (motions, operators, text objects, insert/auto-pairs, undo/redo, dot repeat, registers `" 0 - _`) + tests · lesson system with Tracks 1–3 · code typing test (all metrics, error classes, weak-pair logging) · persistence (incl. multi-tab sync) + export/import · settings (themes, profile, basics) · home page · README.

**Phase 1b (rest of the core):**
Remaining v1 engine (visual modes, search and regex, ex commands and `:s`, numbered/named registers) · Tracks 4–6 · **Track 7 lessons 1–4 with a light LazyVim workspace** (explorer, buffers, `<C-h>`/`<C-l>`; no splits or pickers yet). This comes early because moving between explorer, file and buffers is one of the user's main problems (§1.1) · drill mode · stats dashboard · prose typing sources.

**Phase 2:**
Full LazyVim workspace (windows/splits, file/grep/buffer/recent pickers, which-key popup) and Track 7 lessons 5–7 · mixed mode · sandbox · weak spots mode · SRS · weak-pair and symbol-drill text generation · vim tests (timed/golf).

**Phase 3:**
Games (space shooter typing+vim variants, survival/overflow, ghost race, daily challenge) · sounds/effects polish · remaining themes · print stylesheet · additional content.

**Phase 4 (later, not part of the unattended run):**
Macros, marks, jump list, commenting, Flash jump, visual-block insert, `:s` confirm flag in engine and lessons (Track 8), more games. Production bundling/compression and GitHub Pages deployment (§21a) are also outside the run.

---

## 21. Testing and acceptance criteria

**Automated / scripted:**
- `npm test` runs ≥ 150 engine cases plus the auto-pairs, typing, scoring, SRS and store tests in Node. It uses Node's **built-in test runner** (`node:test` + `node:assert`; no dependency). esbuild bundles `tests/*.test.ts` into `.test-dist/` with `platform: "node"`, then `node --test .test-dist/` runs them. Engine cases are table-driven (`{ name, profile, before, keys, after, cursor, registers? }`). The engine is pure, so no DOM is required.
- `npm run validate` checks every task's solution against the engine and every registry/lesson reference (§19).

**Manual acceptance:**
1. In the sandbox, every command in §6.4 behaves as in real Neovim + default LazyVim for a set of spot checks (including `ci"` when the cursor is before the quotes, `dap`, `.` after `cw`, `u` after an insert session, `Ctrl-o` from insert mode, `Y` yanking to end of line, `n` going forward after a `?` search, `:%s/a/b/g`).
2. Complete Track 1 lesson 1 start-to-finish: explanation, demo, tasks, hint, reveal, completion, stars, progress saved after refresh.
3. A 30 s typing test reports WPM/accuracy consistent with a manual calculation; deliberately transposing letters ("teh") registers as a transposition and appears in stats.
3b. Code typing: in a code test with auto-close ON, typing `foo(bar)` character by character shows a ghost `)` after `(`, typing the final `)` overtypes it, and the result is exactly `foo(bar)` with 100% accuracy. Typing `a` instead of `A`, or `-` instead of `_`, is classified as a missed shift and appears in the symbol stats. In the vim editor, `{<CR>` produces the indented block layout, `<BS>` inside `()` removes both characters, and `don't` types without a stray quote.
4. Searching the cheat sheet for "close buffer", "delete word", "quit without saving", and `<Space>e` returns correct top results in < 50 ms perceived.
5. Switching themes updates every surface instantly; `high-contrast` meets WCAG AA contrast.
6. Export → clear storage → import restores progress exactly.
7. App works when `dist-dev/` is served with `python3 -m http.server 8000`, including from a subfolder URL (e.g. serving the parent folder and opening `/dist-dev/`). No console errors; no network requests to third-party hosts.
7b. With two tabs open, starring a command in one tab and finishing a typing test in the other keeps both changes after reload.
7c. On macOS, `Alt+r` (Option+r) resets a task and `Alt+m` opens the menu.
8. Phase 2+: the LazyVim workspace tasks complete using only mapped keys; editing a mapping in settings changes what the tasks accept.
9. Phase 3: each game is playable end to end, pausable, with high scores persisted, and runs at a steady 60 FPS on a mid-range laptop.

---

## 21a. Build tooling, bundling and compression

> **Status: partly deferred.** During the build run only the **development** tooling is built: TypeScript type-checking, the esbuild dev build/watch into `dist-dev/`, tests, and the validator. The user tests locally with `python3 -m http.server 8000`. The **production build, size report, compression and GitHub Pages deployment** (marked *(deferred)* below) are not built in the unattended run. They are discussed with the user once they are happy with the app. Code splitting with dynamic `import()` is still used from the start, because it shapes the code and is cheap to do early.

### Why a build step
The source is TypeScript, split into many modules plus large data files (commands, tasks, texts). Browsers cannot run `.ts`, and shipping hundreds of small files is slow. The build step turns the source into a few small files. The goal is also educational: the README must explain each step below so the user learns how it works.

Three separate size reducers:
1. **Bundling:** combine modules into few files (fewer requests) and **tree-shake** (drop unused code).
2. **Minification:** remove whitespace and comments and shorten local names; typically 30-50% of original size.
3. **Compression (gzip/Brotli):** done by the web server when sending a file; typically another 70-80% smaller for text. **Do not pre-compress files**; GitHub Pages and the other static hosts compress text responses themselves (verify with the browser's Network tab, "Content-Encoding" header). The build prints gzip and Brotli sizes only as a report.

### Toolchain
- **TypeScript** with `tsconfig.json`: `strict: true`, `noUncheckedIndexedAccess: true`, `isolatedModules: true`, `verbatimModuleSyntax: true`, `target: ES2022`, `module: ESNext`, `moduleResolution: Bundler`, `lib: ["ES2022","DOM","DOM.Iterable"]`, `types: ["node"]` only for the tests/scripts config, `noEmit: true` (the compiler only **type-checks**; it does not produce output). `isolatedModules`/`verbatimModuleSyntax` make `tsc` flag code that esbuild, which compiles one file at a time, would get wrong (e.g. type-only imports that are not written as `import type`).
- **esbuild** does the actual compiling (strips types), bundling, minifying and dev serving. Important: **esbuild does not type-check**, so `tsc --noEmit` must run separately (editor, `npm run typecheck`, and CI).
- No other build tools, plugins, or frameworks. Dev dependencies: `typescript`, `esbuild`, and `@types/node` (types only, for the tests and scripts). `package-lock.json` is committed. Requires Node 22+.

### npm scripts
| Script | What it does |
|---|---|
| `npm run dev` | esbuild in **watch** mode writing to `dist-dev/` (with `index.html`, CSS and code-split JS), with source maps and no minification, rebuilding on save. Serve it with `python3 -m http.server 8000 -d dist-dev` and refresh after a save. Always use the same port: `localStorage` is per-origin. |
| `npm run build:dev` | The same as `dev`, built once without watching. |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run build` | *(deferred)* Production build into `dist/` (below). |
| `npm test` | Bundle and run the engine/scoring/SRS tests in Node (§21). |
| `npm run validate` | Run the content validator (§19): every task's solution run through the engine, registry/lesson cross-references checked. Fails with a non-zero exit code on any error. |
| `npm run check` | `typecheck` + `test` + `validate` (run at the end of every milestone, and later by CI before building). |

### Production build *(deferred)* (`scripts/build.mjs`, using the esbuild JS API)
- Entry points: `src/main.ts` plus the CSS files. Options: `bundle: true`, `minify: true`, `format: "esm"`, `splitting: true`, `target: "es2022"`, `sourcemap: false` (or `"linked"` as an optional flag), `metafile: true`, hashed output names (`[name]-[hash]`).
- **Code splitting:** games, each lesson track's content, the big typing text banks, theme definitions beyond the default, and the stats charts are loaded with dynamic `import()` when first needed, so the first page load stays small.
- The script writes `dist/index.html` from the template with the hashed script/CSS file names injected (hashed names avoid stale caches after redeploys).
- It copies any static assets (favicon, etc.) and leaves **no source maps, `.ts` files or `node_modules` in `dist/`**.
- **Size report:** after the build, print a table of every output file with raw, gzip and Brotli sizes (use Node's built-in `zlib`), and the top largest input modules from the esbuild metafile. This is the "learn how it works" output.
- **Size budget (default; warn, do not fail):** initial JavaScript ≤ 150 KB gzipped, total `dist/` ≤ 2 MB raw. Print a clear warning if exceeded.
- All paths in the output stay **relative** so the app works under `https://user.github.io/repo/`.

### Continuous deployment to GitHub Pages *(deferred)*
- File `.github/workflows/deploy.yml`: triggered on pushes to `main` (and manually via `workflow_dispatch`). Steps: checkout, set up Node 24 with npm cache, `npm ci`, `npm run check`, `npm run build`, configure Pages, upload `dist/` as the Pages artifact, deploy.
- Permissions: `contents: read`, `pages: write`, `id-token: write`. Use the `github-pages` environment and a `concurrency` group so only one deployment runs at a time.
- Use the official actions `actions/checkout`, `actions/setup-node`, `actions/configure-pages`, `actions/upload-pages-artifact` and `actions/deploy-pages`. **The implementer must check each action's current major version in its repository before pinning**, rather than relying on the versions in older examples.
- In the repository's Settings → Pages, set **Source: GitHub Actions** (not "Deploy from a branch").
- Because the workflow deploys the built `dist/` folder, **build output is never committed** (`dist/` is in `.gitignore`).

### GitHub Pages facts (from GitHub's documentation; re-check before relying on them)
- Pages is free on the GitHub Free plan **for public repositories** (private-repo Pages needs a paid plan). No payment details are needed for a free account to use Pages.
- Limits: published site ≤ 1 GB; deployments time out after 10 minutes; soft bandwidth limit of 100 GB/month; soft limit of 10 builds per hour (this does not apply when deploying with a custom GitHub Actions workflow, as here). The app is far below all of these.
- Pages is not for running a commercial business or sensitive transactions. This app is a personal practice tool and collects no data.
- A project site is served at `https://<user>.github.io/<repo>/` (hence relative paths everywhere). A custom domain is optional and not required.

### README must explain
How to install (`npm ci`), run (`npm run dev` + `python3 -m http.server 8000 -d dist-dev`), check, test, and how to add content (command, lesson, task, theme, text). The sections on size reduction and deployment are added when the deferred parts are built.

---

## 22. Hosting and deployment *(deferred: discussed with the user after the app is done)*

- The build outputs a folder of static files (`dist/`) with `index.html` at its root. No server-side configuration or runtime backend is needed.
- **GitHub Pages (recommended):** push to a **public** repo and deploy `dist/` with the GitHub Actions workflow in §21a (Settings → Pages → Source: GitHub Actions). Because project sites live at `https://user.github.io/repo/`, all paths must be relative (§2).
- **Cloudflare Pages / Netlify:** connect the repo with build command `npm run build` and publish directory `dist` (or drag-drop a locally built `dist/` folder).
- **Local (development):** `npm run dev` builds into `dist-dev/`; serve it with `python3 -m http.server 8000 -d dist-dev` (always use the same port, because `localStorage` is per-origin — a different port means separate saved data).
- No server-side configuration needed. Hash routing avoids needing rewrite rules.
- The app collects no data and makes no network calls (state this in the README).
- README must include: run locally, deploy, add a command/lesson/task/theme/text, run tests, known limitations (browser-reserved keys, fidelity deviations).

---

## 23. Open decisions and defaults

| Topic | Default used in this spec |
|---|---|
| Visual style | Clean, minimal, terminal-inspired with subtle arcade effects |
| Puzzle checking | Flexible for puzzles, strict for drills |
| Editor profile | Neovim + default LazyVim v14+ (§2a); plain Neovim selectable |
| File explorer / pickers | snacks.nvim (LazyVim default); neo-tree/telescope not simulated |
| Lesson progression | Task passes within par × 3 without reveal; lesson completes at ≥ 90% of tasks passed; hints reduce stars but never block |
| Mistakes in typing tests | Don't block progress; optional "stop on error" and "sudden death" |
| App hotkeys | `Alt+<letter>` matched on `event.code` (`Alt+m` menu, `Alt+r` reset, `Alt+c` cheat sheet); no function keys |
| Arrow keys etc. in vim tasks | Disabled by default, toggle in settings |
| `jk` → Esc | Off by default, toggle in settings |
| `Ctrl-w` window commands | Teach `<Space>w` equivalents; `Ctrl-w` is reference-only (browser limitation) |
| LazyVim keymap fidelity | Data-driven and editable; implementer verifies against current LazyVim docs |
| Daily challenge | Deterministic by local date, no server |
| Language | TypeScript (strict), type-checked with `tsc --noEmit` |
| Build tool | esbuild (bundle, minify, code-split, dev server); no other bundler |
| Local testing | `npm run dev` + `python3 -m http.server 8000 -d dist-dev` |
| Compression | *(deferred)* Left to the host (gzip/Brotli at serve time); build only reports sizes |
| Deployment | *(deferred)* GitHub Actions workflow publishing `dist/` to GitHub Pages (public repo) |
| Build process | One unattended run through Phases 0–3; `spec.md` frozen; notes in `PROGRESS.md`, `DECISIONS.md`, `DEVIATIONS.md` (§20.1) |
| Multi-tab | Supported: read-modify-write saves + `storage` event sync (§15) |
| Node | 22+ (CI later: 24 LTS) |
| Default typing text source | Programming text (prose is secondary) |
| Auto-pairs (vim editor and code typing tests) | ON by default, matching LazyVim; toggle in Settings, overridable per task |
| Smart Enter between `{}` | ON by default |
| Service worker/PWA | Not included |
| Onboarding/placement test | Not included |
| Typing lessons per key | Not included (finger-placement reference chart only, in the cheat sheet/help) |

**Finger-placement reference:** include a single static, theme-aware keyboard diagram showing which finger owns which key (home-row positions highlighted), accessible from the typing page and the cheat sheet. It is a reference, not a lesson.

---

## 24. Glossary

- **Buffer:** an open file's in-memory text in Neovim.
- **Window:** a viewport onto a buffer; **tab page:** a layout of windows (unused in v1).
- **Operator + motion/text object:** vim's command grammar (`d` + `w`, `c` + `i"`).
- **Par:** the keystroke count of the optimal solution for a task.
- **Linewise / charwise:** how yanked/deleted text is stored and pasted.
- **Leader key:** `<Space>` in LazyVim.
- **SRS:** spaced repetition system.
- **Bigram:** an ordered pair of adjacent characters.
- **Transposition error:** typing two adjacent characters in swapped order.

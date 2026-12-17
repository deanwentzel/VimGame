# Deviations from real Neovim / LazyVim

Known, intentional differences in VimGame's fake editor (spec §6.5). The engine targets
Neovim + default LazyVim (spec §2a). Expected results in `tests/engine.test.ts` were written by
hand from Neovim/LazyVim behaviour (Neovim is not installed in the build container, so the
optional headless-nvim golden check was not run).

## Not simulated
- Flash (`s`/`S` in LazyVim), marks, jump list, folds, `:g`/`:v`,
  visual-block `I`/`A`/`c`, `:s///c` confirm: each shows a "not simulated yet" message.
- mini.ai (LazyVim profile): `a` argument, `q` quote, `b` bracket, `u`/`U` function call, `g`
  buffer, `d` digits, `e` word part, and look-ahead for brackets. The treesitter objects
  (`if`/`af`, `ic`/`ac`, `io`/`ao`) are not simulated; counts on the new objects are ignored;
  look-ahead only searches the current line.
- `gc` commenting picks the comment style from the file extension (no treesitter, so no mixed
  languages in one file). Blank lines are left alone, as in Neovim.
- mini.surround: `gsa`, `gsd`, `gsr` with brackets, quotes and any punctuation. Not simulated:
  tags (`t`), function calls (`f`), interactive input (`?`), `gsf`/`gsF`/`gsh`/`gsn`. Pairs are
  found on flat text (an escaped quote is skipped, but strings inside comments aren't special).
- Macros: `q{reg}`, `@{reg}`, `@@`, counts and recursion. A key that fails (rings the bell) stops the
  whole run, like Vim. `@:` and editing a macro by pasting and re-yanking its register as text
  aren't supported (the register stores the key notation, e.g. `<Esc>`, not raw bytes).
- Sentence motions `(` `)`; `is`/`as` are a simplified single-line version.
- `'` and `` ` `` marks other than `'<` `'>` in ex ranges.

## Behaviour differences
- `%` uses plain bracket counting; it does not skip brackets inside quotes (Vim does when the
  cursor is not inside a string).
- Regex: Vim magic mode is translated to JavaScript RegExp. `\v` `\V` `\m` `\M`, `\zs`/`\ze`,
  and multi-line patterns are not supported. `\n` in a pattern only matches end of line.
- In `:s` replacements, `\n` inserts a line break (Vim inserts a NUL byte; use `\r` in real Vim).
- Undo cursor: after `u` the cursor goes to the first changed line, to the exact pre-change
  position when it was on that line (Vim's rule). After `<C-r>` it goes to the first changed
  character, which can differ slightly from Vim in multi-change cases.
- Dot repeat of an insert replays the literal inserted text (spec §6.4), including auto-paired
  closers. Backspaces that deleted text before the insert start are replayed as backspaces.
- `it`/`at` use a simplified tag matcher (finds enclosing `<tag>…</tag>` pairs; no handling of
  tags inside comments or attribute values containing `>`).
- Visual-block treats a tab as one column.
- Replace mode `R` with a count does not repeat the text.
- Tree-sitter indentation is not simulated: the LazyVim profile uses `autoindent` +
  `smartindent` (extra indent after a line ending in `{`, `}` dedents).
- Insert-mode arrow keys move the cursor without breaking the undo/redo sequence.

## LazyVim workspace simplifications
- One explorer (snacks) only; no neo-tree. Git status, diagnostics and LSP aren't shown. File icons
  are a 36-glyph Nerd Font subset, not the full mini.icons set.
- Pickers search the fake project only; grep is plain substring/fuzzy, not ripgrep regex.
- Window commands use `<Space>w…` (LazyVim's own mapping) because browsers reserve Ctrl-w.
- Workspace state lives only until reset or leaving the page; files are never written to disk.
- Flash jump (`s`/`S`) is listed but not simulated.

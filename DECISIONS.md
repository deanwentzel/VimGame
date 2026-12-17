# Decisions

Judgement calls made during the build, and places where the spec was interpreted or corrected.
Newest last. (`spec.md` is never edited.)

| Date | Decision | Why |
|---|---|---|
| 2026-12-16 | `npm run dev` = esbuild watch **and** serve on port 8000 (spec says watch + serve with a static server). `python3 -m http.server 8000 -d dist-dev` still works. | You said npm is fine if easier; one command, same port. |
| 2026-12-16 | No git, no commits (spec §20.1 says commit "if git is available"). | You asked for everything to stay local without git. |
| 2026-12-16 | TypeScript 7 (native) is what `npm install typescript` gives today; esbuild 0.28. npm skipped esbuild's postinstall script, which is harmless (the platform binary ships as an optional dependency). | Current versions. |
| 2026-12-16 | Auto-pairs: openers do **not** pair when the next char is a word char or one of `% ' [ " . \` $` (LazyVim's mini.pairs `skip_next`). The spec only states this for quotes. | Spec §6.4 says "matches LazyVim's default mini.pairs behaviour"; this is that behaviour. |
| 2026-12-16 | Engine follows Neovim's default `nostartofline`: `gg`, `G`, `:N`, `dd`, `>>`, `<<`, Ctrl-d/u keep the cursor column instead of jumping to the first non-blank. | Real Neovim/LazyVim behaviour (Vim differs). |
| 2026-12-16 | LazyVim profile options: `shiftwidth=2`, `tabstop=2`, `expandtab`, `shiftround`, `smartindent`, `ignorecase`, `smartcase`, `scrolloff=4`, number + relativenumber. Neovim profile: `sw=8 ts=8 noexpandtab`. | LazyVim's `options.lua` defaults vs `nvim -u NONE`. |
| 2026-12-16 | `<C-s>` in insert mode saves **and** leaves insert mode in the LazyVim profile. | LazyVim maps `<C-s>` to `<cmd>w<cr><esc>` in insert/visual/normal. |
| 2026-12-16 | `npm test` uses Node's built-in runner with the `spec` reporter; tests are bundled with esbuild first. | Spec §21, zero dependencies. |
| 2026-12-16 | Tasks are written with a small helper (`src/data/tasks/dsl.ts`): `¤` marks the cursor; `par` is computed from `solutions[0]`. The validator still runs every solution and compares with the hand-written goal. | Less error-prone than counting keys by hand; the goal is the real check. |
| 2026-12-16 | Some lesson tasks (Visual mode, search) have a shorter non-lesson route. Par comes from the lesson's intended solution, so beating par with another route is possible and allowed. | The spec says par is the best route the author knows; the point of these tasks is the lesson's command. |
| 2026-12-16 | Movement-only tasks (Track 2, Track 6 L1) are flexible tasks with a required cursor (`goalCursor`). Screen-size-dependent motions (`Ctrl-d/u`, `zz`) are taught in demos, not tasks. | Their result depends on the window height, which differs per screen. |
| 2026-12-16 | Added `savedText` and `profile` fields to `Task` (`types.ts`): `savedText` is the on-disk text for `:e!` / `:q` tasks. | Needed for Track 1 L3 tasks. |
| 2026-12-16 | Added `happy-dom` as a dev dependency for a DOM smoke test (`tests/smoke.test.ts`). It is never shipped. | No browser in the container; this is the cheapest way to mount every page and catch runtime errors. |
| 2026-12-16 | UI is plain DOM via a tiny `h()` helper; charts are hand-written inline SVG. No framework, no chart library. | Spec §3, small bundle. |
| 2026-12-16 | Games render with positioned DOM elements, not canvas. | Text-heavy games; easier to make accessible and to test. |
| 2026-12-16 | Vim space shooter: one enemy buffer at a time with a falling timer bar (each enemy is a task from your unlocked lessons) instead of many enemies in one buffer. | Keeps every enemy's goal checkable with the existing task runner. |
| 2026-12-16 | Overflow: junk is marked text (`DELETE ME` lines, `JUNK` words) and undo is disabled during play (undo would also remove newly dropped junk). Boss every 5 waves uses a library task with par ≥ 6. | Makes "junk" unambiguous and the game fair. |
| 2026-12-16 | Daily challenge has no SRS influence (3 tasks from Tracks 2–5 + 2 typing passages, seeded by date). | The spec's allowed "keep it simple" option; same set all day. |
| 2026-12-16 | Ghost race: 5 fixed passages per text source; a new ghost is saved only if you finish faster **and** with ≥ 90% accuracy. | Stops a sloppy fast run replacing a good ghost. |
| 2026-12-16 | LazyVim key overrides are stored as space-separated key strings per action (Settings → LazyVim key mappings). Track 7 tasks are always checked with the default keys. | Simple to edit; tasks stay valid. |
| 2026-12-16 | Keyboard check stores which Ctrl combos didn't reach the page (`meta.blockedKeys`). | Lets later screens suggest alternatives. |
| 2026-12-16 | Typing test ghost closers: instead of inserting an extra dimmed character (which shifted the rest of the line one place every time you typed an opener), the matching closer already in the target is shown dimmed with a dotted outline until you type it. A ghost with no closer on the current line is still shown as extra text, at the end of the line. Next character now sits on a tinted cell with a thicker caret that only pulses when you pause. | You found it hard to see the next character, especially with brackets. Spec §8.1a's "dimmed ghost ahead of the caret" is kept in spirit; scoring is unchanged. |
| 2026-12-16 | Nerd Font icons: `src/fonts/icons.woff2` is a 3.9 KB subset (36 glyphs) of Symbols Nerd Font Mono (MIT, licence in `src/fonts/`), inlined into `app.css`. A `unicode-range` limits it to private-use icon codepoints, so text fonts never change. Icons follow mini.icons (LazyVim's default) and lualine's default powerline separators. Setting "Show icons in the LazyVim workspace" (on by default); Settings has a preview. `subset-font` is a dev dependency used only by `scripts/icons-font.mjs`. | You asked for Nerd Font; shipping the full font would be ~2.5 MB. |
| 2026-12-16 | Added Java to the typing languages (27 lines, 5 snippets); not in the default language selection, toggle it on in the typing test. | You asked for it. Defaults unchanged so existing personal bests stay comparable. |
| 2026-12-16 | Sound effects on by default (error, combo, success, level-up). Key clicks stay off by default. | You asked; a click on every key gets tiring, so that one is opt-in. |
| 2026-12-17 | Repo goes under git as the public GitHub repo **VimGame**, MIT-licensed ("VimGame contributors"). The app inside is still named VimType. `.claude/settings.local.json` is git-ignored. This replaces the earlier "no git" decision. | You're publishing it. |

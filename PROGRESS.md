# VimGame: build progress

Working notes for the unattended build (spec §20.1). `spec.md` is frozen; decisions are in
`DECISIONS.md`, editor differences in `DEVIATIONS.md`.

## For you to do
- Open the app in a browser (`npm run dev`, then http://localhost:8000) and tell me what looks or feels off. The site deploys to GitHub Pages on every push to `main`.

## How to run
```
npm install          # once
npm run dev          # builds into dist-dev/ and serves http://localhost:8000 (rebuilds on save)
npm run check        # typecheck + tests + content validator
```
Alternative server: `npm run build:dev` then `python3 -m http.server 8000 -d dist-dev`.

## Milestones
- [x] Phase 0: scaffold (package.json, tsconfig, build/test/validate scripts)
- [x] Phase 1a: cheat sheet, engine core + tests, Tracks 1–3, code typing test, persistence, settings, home
- [x] Phase 1b: rest of engine, Tracks 4–6, light LazyVim workspace + Track 7 L1–4, drills, stats, prose
- [x] Phase 2: full workspace, Track 7 L5–7, mixed, sandbox, weak spots, SRS, vim tests
- [x] Phase 3: games, sounds/effects, themes, print stylesheet
- [ ] Your hands-on test in a real browser (see "Status" below)
- [x] Put under git, MIT license, public repo prep (2026-12-17)
- [x] Production build (`npm run build` → `dist/`, minified, ≈544 KB, no source maps, no
  `#/validate`) and GitHub Pages deploy via Actions (2026-12-17)

## Status (end of the unattended build)
Everything in the spec's phases is built and `npm run check` is green: typecheck, 430 tests
(engine, logic, content, workspace, plus a DOM smoke test) and the content validator.

**Not yet seen in a real browser.** The container has no browser, so the UI was checked with a
DOM smoke test (happy-dom) that mounts every route, types into the typing test, edits in the
sandbox and lesson editors, drives the workspace, and starts every game. That catches crashes and
wiring errors but not layout, look, focus or timing. Expect visual and feel rough edges on the
first real run; those are the next thing to fix together.

Suggested first pass: home → keyboard check → Track 1 lesson 1 → typing test → workspace →
each game → stats → settings export/import.

## Log
- Engine: normal/visual/insert/replace/command-line modes, motions, operators, text objects,
  registers, undo/redo, dot repeat, search + regex translation, ex commands, auto-pairs.
  357 engine cases + 38 auto-pair cases pass.
- Logic modules: typing engine (errors, ghost closers, auto-indent, WPM/accuracy/consistency),
  typing stats, scoring/stars, SRS, keystroke counting, seeded RNG, persistent store
  (per-area read-modify-write, multi-tab safe, export/import merge). Tests for all of them.
- Content: 361-entry command registry, Tracks 1–7 lessons (explanations, demos), 239 vim tasks for
  Tracks 1–6 plus 51 LazyVim workspace tasks for Track 7 (290 total, 6–10 per lesson).
  `npm run validate` runs every solution through the engine/workspace.
- Typing texts: 1000+ common words, 300+ programming words, 104 sentences, 290+ code lines in 11
  languages, 45 multi-line snippets; text generator (5 naming styles, symbol drills, weak pairs).
- 7 themes; 3 sample workspaces (JS app, LazyVim Lua config, Python CLI).
- LazyVim workspace model: snacks explorer (all listed keys), buffers, split windows, pickers
  (files/grep/buffers/recent), leader mappings as editable data, which-key data.
- UI: all pages (home, lessons/lesson player, practice hub, typing test, vim test, drills +
  warm-up, mixed mode, weak spots, sandbox, workspace, cheat sheet + overlay, stats, settings,
  keyboard check, dev-only `#/validate`). Hash router with one lazily loaded chunk per page.
- Games: typing space shooter, vim space shooter, Overflow (survival with boss tasks), ghost race,
  daily challenge (date-seeded). Shared fixed-timestep loop, pause on Alt+M / button / tab blur,
  difficulty, high scores and run history.
- Inline SVG charts (WPM/accuracy over time, per-test WPM with error dots, bars, activity strip),
  keyboard and symbol heatmaps.
- Dev build: `dist-dev/` ≈1.9 MB including source maps; the entry `main.js` is ~4 KB and pages
  load on demand.
- After your first look (2026-12-16): clearer next character and in-place ghost closers in the
  typing test; newline marker stays on the line being finished; Java added to typing languages;
  Nerd Font icons in the workspace (3.9 KB subset) with a Settings preview; sound on by default;
  lesson demos no longer autoplay and have play/pause, step, restart, speed and a seekable
  progress bar. 434 tests passing.
- 2026-12-17: GitHub Pages deploy; two hjkl games, Snake and Bug Hunt (maze, 2 layouts that
  alternate per level). 439 tests passing.
- 2026-12-17: practice-time tracking with a daily goal (header pill, Today card on Home and Stats,
  7-day bars, goal streak), 27 achievements, renamed to VimGame with storage migration.
  448 tests passing.
- 2026-12-17: games Jump Hunt, Search & Rescue, Object Drop, Register Juggler, Dot Golf; counts
  and w/b in Bug Hunt; achievements for them. 12 games in total. 456 tests passing.
- 2026-12-17: lessons for registers, case and numbers, commenting (`gcc`/`gc`), mini.ai text
  objects, mini.surround (`gsa`/`gsd`/`gsr`) and macros (`q`/`@`/`@@`), each simulated in the
  engine; Track 8 "Real-world edits" (5 lessons); "Which command?" quiz. 538 tests passing.

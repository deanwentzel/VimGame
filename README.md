# VimType

*(Repository: VimGame.)*

A browser game for learning Neovim with default LazyVim, and for getting faster at typing code.
Static TypeScript + esbuild, no framework. Everything is stored in your browser (localStorage).

## Run it
```
npm install
npm run dev        # http://localhost:8000 (rebuilds on save)
```
Or `npm run build:dev` and serve `dist-dev/` with any static server, e.g.
`python3 -m http.server 8000 -d dist-dev`.

## Deploy
`npm run build` makes a minified build in `dist/`. Every push to `main` runs
`.github/workflows/pages.yml`, which runs `npm run check` and `npm run build`, then publishes
`dist/` to GitHub Pages. All paths are relative and routing uses `#/…`, so the site works under
`https://<user>.github.io/VimGame/`.

## Check it
```
npm run check      # typecheck + tests + content validator
npm test           # tests only (includes a DOM smoke test of every page)
npm run validate   # runs every task solution through the editor engine
```
In the dev build, `#/validate` shows the same validation in the browser.

## Adding content
- **Commands** (cheat sheet): `src/data/commands.ts`, one `c(keys, name, desc, category, {...})`
  line each.
- **Lessons**: `src/data/lessons.ts`.
- **Tasks**: `src/data/tasks/track-N.ts`. Use the `t(prompt, start, goal, solutions, hints)`
  helper. `¤` marks the cursor; par is counted from the first solution. Run `npm run validate`:
  it fails if a solution doesn't reach the goal, finishes early or doesn't match par.
- **Typing texts**: `src/data/texts/code.ts` (code lines and snippets per language) and
  `src/data/texts/words.ts`.
- **Icons** (Nerd Font): `src/lazyvim/icons.ts`. After adding a glyph, rebuild the subset font with
  `node scripts/icons-font.mjs <SymbolsNerdFontMono-Regular.ttf>` (from the Nerd Fonts releases).
- **Themes**: `src/data/themes.ts`. **Sample projects**: `src/data/workspaces.ts`.

## Hotkeys
Alt+M menu (pauses games) · Alt+R restart the task or test · Alt+C or `?` cheat sheet.

## Known limitations
- Browsers keep some keys for themselves: Ctrl-W, Ctrl-T, Ctrl-N, Ctrl-Tab and Ctrl-1…9 never
  reach the page. Lessons don't need them; window commands use `<Space>w`. Run the keyboard
  check (`#/keyboard-check`) to see which other Ctrl keys your browser lets through.
- The editor is a simulation of Neovim + LazyVim, not the real thing. See `DEVIATIONS.md`.
- Progress lives in this browser only. Use Settings → Export backup now and then.

Notes from the build: `PROGRESS.md`, `DECISIONS.md`, `DEVIATIONS.md`. `spec.md` is the frozen
spec.

## License
[MIT](LICENSE). The bundled icon font (`src/fonts/icons.woff2`) is a subset of Symbols Nerd Font
Mono, also MIT; see `src/fonts/LICENSE-nerd-fonts.txt`.

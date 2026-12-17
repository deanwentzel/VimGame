// Builds src/fonts/icons.woff2: only the Nerd Font glyphs used in src/lazyvim/icons.ts.
// Usage: node scripts/icons-font.mjs path/to/SymbolsNerdFontMono-Regular.ttf
// (from NerdFontsSymbolsOnly.zip on the ryanoasis/nerd-fonts releases page, MIT licence).
import { readFileSync, writeFileSync } from "node:fs";
import subsetFont from "subset-font";

const src = process.argv[2];
if (!src) { console.error("usage: node scripts/icons-font.mjs <SymbolsNerdFontMono-Regular.ttf>"); process.exit(1); }
const code = readFileSync("src/lazyvim/icons.ts", "utf8");
const cps = [...new Set([...code.matchAll(/\\u\{([0-9A-Fa-f]+)\}/g)].map((m) => parseInt(m[1], 16)))].filter((c) => c >= 0xe000);
const out = await subsetFont(readFileSync(src), String.fromCodePoint(...cps), { targetFormat: "woff2" });
writeFileSync("src/fonts/icons.woff2", out);
console.log(`src/fonts/icons.woff2: ${cps.length} glyphs, ${out.length} bytes`);

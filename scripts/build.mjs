// Build for VimType.
//   node scripts/build.mjs                 -> one dev build into dist-dev/
//   node scripts/build.mjs --watch         -> rebuild on save
//   node scripts/build.mjs --watch --serve -> rebuild on save + serve http://localhost:8000
//   node scripts/build.mjs --prod          -> minified build into dist/ (GitHub Pages)
import * as esbuild from "esbuild";
import { rmSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const args = new Set(process.argv.slice(2));
const prod = args.has("--prod");
const outdir = prod ? "dist" : "dist-dev";
const PORT = 8000;

rmSync(outdir, { recursive: true, force: true });
mkdirSync(outdir, { recursive: true });

// index.html: copy the template. Paths stay relative so the app works from a subfolder.
function writeHtml() {
  const html = readFileSync("index.html", "utf8");
  writeFileSync(`${outdir}/index.html`, html);
}

/** @type {import("esbuild").BuildOptions} */
const options = {
  entryPoints: { main: "src/main.ts", app: "src/css/app.css" },
  outdir,
  bundle: true,
  format: "esm",
  splitting: true,
  target: "es2022",
  sourcemap: !prod,
  minify: prod,
  chunkNames: "chunks/[name]-[hash]",
  logLevel: "info",
  define: { __DEV__: prod ? "false" : "true" },
  loader: { ".woff2": "dataurl" },
  plugins: [{
    name: "html",
    setup(build) { build.onEnd(() => writeHtml()); },
  }],
};

if (args.has("--watch")) {
  const ctx = await esbuild.context(options);
  await ctx.watch();
  if (args.has("--serve")) {
    const { port } = await ctx.serve({ servedir: outdir, port: PORT });
    console.log(`\n  VimType dev server: http://localhost:${port}/\n`);
  }
} else {
  await esbuild.build(options);
}

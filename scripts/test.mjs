// Bundles tests/*.test.ts for Node and runs them with Node's built-in test runner.
import * as esbuild from "esbuild";
import { readdirSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";

const outdir = ".test-dist";
rmSync(outdir, { recursive: true, force: true });
const entries = readdirSync("tests").filter((f) => f.endsWith(".test.ts")).map((f) => `tests/${f}`);
await esbuild.build({
  entryPoints: entries, outdir, bundle: true, platform: "node", format: "esm",
  target: "node22", outExtension: { ".js": ".mjs" }, logLevel: "warning",
  define: { __DEV__: "true" }, external: ["happy-dom"],
});
const files = readdirSync(outdir).filter((f) => f.endsWith(".mjs")).map((f) => `${outdir}/${f}`);
const r = spawnSync(process.execPath, ["--test", "--test-reporter=spec", ...files], { stdio: "inherit" });
process.exit(r.status ?? 1);

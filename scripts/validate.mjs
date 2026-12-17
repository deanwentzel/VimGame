// Runs the content validator (src/validate.ts) in Node. Non-zero exit on any error.
import * as esbuild from "esbuild";
import { mkdirSync } from "node:fs";
import { spawnSync } from "node:child_process";

mkdirSync(".test-dist", { recursive: true });
await esbuild.build({
  entryPoints: ["src/validate-cli.ts"], outfile: ".test-dist/validate.mjs", bundle: true,
  platform: "node", format: "esm", target: "node22", logLevel: "warning",
  define: { __DEV__: "true" },
});
const r = spawnSync(process.execPath, [".test-dist/validate.mjs"], { stdio: "inherit" });
process.exit(r.status ?? 1);

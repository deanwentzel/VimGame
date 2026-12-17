import { test } from "node:test";
import assert from "node:assert/strict";
import { createWorkspace, feedWs, currentBuffer, explorerRows, getNode, layoutKind, whichKey, fileContent } from "../src/lazyvim/workspace";
import { workspaceById } from "../src/data/workspaces";
import { fuzzyFilter } from "../src/lazyvim/fuzzy";

const web = () => { const d = workspaceById("web")!; return createWorkspace(d.name, d.root); };

test("explorer hides dot and ignored files by default, dirs first", () => {
  const ws = web();
  feedWs(ws, "<Space>e");
  assert.deepEqual(explorerRows(ws).map((r) => r.name), ["src", "tests", "index.html", "package.json", "README.md"]);
  feedWs(ws, "HI");
  assert.ok(explorerRows(ws).some((r) => r.name === ".env"));
});

test("editing and saving writes to the fake fs; H/L cycle buffers", () => {
  const ws = web();
  feedWs(ws, "<Space><Space>format<CR>");
  assert.equal(currentBuffer(ws).path, "src/utils/format.js");
  feedWs(ws, "ggOconst x = 1;<Esc><C-s>");
  const n = getNode(ws.fs, "src/utils/format.js");
  assert.ok(n?.type === "file" && n.content.startsWith("const x = 1;\n"));
  feedWs(ws, "H");
  assert.equal(currentBuffer(ws).path, "README.md");
  feedWs(ws, "L");
  assert.equal(currentBuffer(ws).path, "src/utils/format.js");
});

test("renaming an open file updates its buffer", () => {
  const ws = web();
  feedWs(ws, "<Space>er<C-u>readme.md<CR>");
  assert.equal(currentBuffer(ws).path, "readme.md");
  assert.equal(fileContent(ws, "readme.md")?.startsWith("# todo-web"), true);
});

test("splits and window movement", () => {
  const ws = web();
  feedWs(ws, "<Space>|<Space>-");
  assert.equal(layoutKind(ws), "vsplit");
  assert.equal(ws.windows.length, 3);
  feedWs(ws, "<C-h>");
  feedWs(ws, "<Space>wo");
  assert.equal(layoutKind(ws), "single");
});

test("which-key lists next keys after the leader", () => {
  const ws = web();
  feedWs(ws, " ");
  const keys = whichKey(ws).map((k) => k.key);
  assert.ok(keys.includes("e") && keys.includes("b") && keys.includes("<Space>"));
  assert.ok(whichKey(ws).find((k) => k.key === "b")?.desc.includes("buffer"));
});

test("a :q in a split closes the window; :e opens files", () => {
  const ws = web();
  feedWs(ws, "<Space>|:q<CR>");
  assert.equal(layoutKind(ws), "single");
  feedWs(ws, ":e package.json<CR>");
  assert.equal(currentBuffer(ws).path, "package.json");
});

test("fuzzy filter ranks file-name matches first", () => {
  const r = fuzzyFilter("store", ["tests/store.test.js", "src/store.js", "src/app.js"], (x) => x);
  assert.equal(r[0], "src/store.js");
  assert.equal(r.length, 2);
});

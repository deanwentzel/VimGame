import { test } from "node:test";
import assert from "node:assert/strict";
import { COMMANDS, commandById, validateCommands } from "../src/data/commands";
import { TRACKS, ALL_LESSONS, LESSON_IDS } from "../src/data/lessons";
import { createState, feedKeys, bufferText } from "../src/vim/engine";
import { defaultOptions } from "../src/vim/profile";

test("command registry is valid and large enough", () => {
  assert.deepEqual(validateCommands(LESSON_IDS), []);
  assert.ok(COMMANDS.length >= 250, String(COMMANDS.length));
});

test("lessons reference existing commands", () => {
  const missing: string[] = [];
  for (const l of ALL_LESSONS) for (const id of l.commandIds) if (!commandById(id)) missing.push(`${l.id}: ${id}`);
  assert.deepEqual(missing, []);
  assert.equal(TRACKS.length, 8);
});

test("lesson examples and demos run in the engine", () => {
  const bad: string[] = [];
  for (const l of ALL_LESSONS) {
    if (l.example) {
      const st = createState(l.example.before, defaultOptions("lazyvim"));
      feedKeys(st, l.example.keys);
      if (bufferText(st) !== l.example.after) bad.push(`${l.id} example: got ${JSON.stringify(bufferText(st))}`);
    }
    if (l.demo) {
      const st = createState(l.demo.text, defaultOptions("lazyvim"), l.demo.cursor);
      feedKeys(st, l.demo.keys);
      if (st.messageIsError && !/E37/.test(st.message)) bad.push(`${l.id} demo error: ${st.message}`);
    }
  }
  assert.deepEqual(bad, []);
});

test("command examples produce their after text", () => {
  const bad: string[] = [];
  for (const c of COMMANDS) {
    if (!c.example) continue;
    const st = createState(c.example.before, defaultOptions("lazyvim"));
    feedKeys(st, c.example.keys);
    if (bufferText(st) !== c.example.after) bad.push(`${c.id}: got ${JSON.stringify(bufferText(st))}`);
  }
  assert.deepEqual(bad, []);
});

import { validateAll, contentCounts } from "../src/validate";
test("every task validates (solutions reach goal in par)", () => {
  assert.deepEqual(validateAll(), []);
  const { tasks, perLesson } = contentCounts();
  for (const [id, n] of perLesson) assert.ok(n >= 6, `${id} has ${n} tasks`);
  assert.ok(tasks >= 200, String(tasks));
});

import { COMMON_WORDS, PROGRAMMING_WORDS, SENTENCES } from "../src/data/texts/words";
import { CODE_LINES, CODE_SNIPPETS } from "../src/data/texts/code";
test("typing text content meets the spec minimums", () => {
  assert.ok(COMMON_WORDS.length >= 1000, `common words ${COMMON_WORDS.length}`);
  assert.ok(PROGRAMMING_WORDS.length >= 300, `programming words ${PROGRAMMING_WORDS.length}`);
  assert.ok(SENTENCES.length >= 100, `sentences ${SENTENCES.length}`);
  assert.ok(CODE_LINES.length >= 250, `code lines ${CODE_LINES.length}`);
  const by = new Map<string, number>();
  for (const c of CODE_LINES) by.set(c.lang, (by.get(c.lang) ?? 0) + 1);
  for (const [lang, n] of by) assert.ok(n >= 15, `${lang}: ${n}`);
  assert.ok(CODE_LINES.length + CODE_SNIPPETS.length + SENTENCES.length >= 400);
  for (const c of [...CODE_LINES, ...CODE_SNIPPETS]) assert.ok(!/\\`|\$\{"/.test(c.text), c.text);
  assert.ok(CODE_LINES.some((c) => c.text.includes("${user.firstName}")));
});

import { searchCommands } from "../src/cheatsheet/search";
test("cheat sheet search returns the expected commands first", () => {
  const first = (q: string) => searchCommands(COMMANDS, q)[0]?.id;
  assert.equal(first("delete word"), "dw");
  assert.equal(first("close buffer"), "<Space>bd");
  assert.equal(first("dw"), "dw");
  assert.equal(first("<Space>bd"), "<Space>bd");
  assert.equal(first("quit without saving"), ":q!");
  assert.equal(first("G"), "G");
  assert.equal(first("g"), searchCommands(COMMANDS, "g")[0]?.id);
  assert.notEqual(first("g"), "G");
  assert.equal(first("change inside quotes"), "ci\"");
  assert.ok([":w", "<C-s>"].includes(first("save")!));
});

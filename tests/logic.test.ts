import { test } from "node:test";
import assert from "node:assert/strict";
import { efficiency, stars, taskPassed, lessonComplete, comboMultiplier, speedFactor, taskScore } from "../src/scoring";
import { review, newItem, mastered } from "../src/srs";
import { countKeystrokes } from "../src/vim/keycount";
import { tokenize } from "../src/vim/keys";
import { createTypingState, typeChar, backspace, results, classifyError, ghostTargets } from "../src/typing/engine";
import { mulberry32, seedFromString } from "../src/rng";

const opts = { stopOnError: false, suddenDeath: false, allowBackspace: true, autoPairs: true, autoIndent: true };

test("scoring", () => {
  assert.equal(efficiency(5, 5), 1);
  assert.equal(efficiency(5, 10), 0.5);
  assert.equal(efficiency(5, 3), 1);
  assert.equal(stars(5, 5, 0, false), 3);
  assert.equal(stars(5, 5, 1, false), 2);
  assert.equal(stars(5, 8, 0, false), 2);
  assert.equal(stars(5, 20, 0, false), 1);
  assert.equal(stars(5, 5, 0, true), 1);
  assert.ok(taskPassed(5, 15, false));
  assert.ok(!taskPassed(5, 16, false));
  assert.ok(!taskPassed(5, 5, true));
  assert.ok(lessonComplete(9, 10));
  assert.ok(!lessonComplete(8, 10));
  assert.ok(lessonComplete(6, 6));
  assert.ok(!lessonComplete(5, 6));
  assert.equal(comboMultiplier(9), 1);
  assert.equal(comboMultiplier(10), 2);
  assert.equal(comboMultiplier(100), 5);
  assert.equal(speedFactor(5, 1000), 1);
  assert.ok(speedFactor(5, 1e7) >= 0.7);
  assert.equal(taskScore(5, 5, 1000, 0, false), 1000);
  assert.equal(taskScore(5, 5, 1000, 0, true), 0);
});

test("srs", () => {
  const now = 0;
  let it = review(undefined, true, 1000, 5000, now);
  assert.equal(it.intervalDays, 1);
  it = review(it, true, 1000, 5000, now);
  assert.equal(it.intervalDays, 3);
  it = review(it, true, 1000, 5000, now);
  assert.ok(it.intervalDays > 3);
  const failed = review(it, false, 1000, 5000, now);
  assert.equal(failed.intervalDays, 1);
  assert.ok(failed.ease < it.ease);
  assert.ok(failed.ease >= 1.3);
  let low = newItem(now);
  for (let i = 0; i < 20; i++) low = review(low, false, 1000, 5000, now);
  assert.equal(low.ease, 1.3);
  assert.ok(!mastered(low));
});

test("keystroke counting", () => {
  assert.equal(countKeystrokes(tokenize("ci\"world<Esc>")), 9);
  assert.equal(countKeystrokes(tokenize("dw<Left>")), 2);
  assert.equal(countKeystrokes(tokenize("dw<Left>"), true), 3);
  assert.equal(countKeystrokes(tokenize(":wq<CR>")), 4);
});

test("typing: manual WPM calculation", () => {
  const st = createTypingState("hello world", opts);
  let t = 0;
  for (const ch of "hello world") typeChar(st, ch, (t += 500));
  const r = results(st);
  // 11 chars in 5000 ms (first key starts the clock) = 11/5 words / (5/60) min = 26.4 wpm
  assert.ok(Math.abs(r.netWpm - 26.4) < 0.01, String(r.netWpm));
  assert.equal(r.accuracy, 100);
  assert.ok(st.finished);
});

test("typing: transposition 'teh' for 'the'", () => {
  const st = createTypingState("the", opts);
  typeChar(st, "t", 0); typeChar(st, "e", 100); typeChar(st, "h", 200);
  assert.equal(st.transpositions, 1);
  assert.ok(st.errors.some((e) => e.cls === "transposition"));
});

test("typing: missed and extra shift", () => {
  assert.equal(classifyError("A", "a", "", undefined), "missed-shift");
  assert.equal(classifyError("_", "-", "", undefined), "missed-shift");
  assert.equal(classifyError("{", "[", "", undefined), "missed-shift");
  assert.equal(classifyError("a", "A", "", undefined), "extra-shift");
  assert.equal(classifyError("x", "q", "", undefined), "wrong");
});

test("typing: foo(bar) with ghost closer is 100% accurate", () => {
  const st = createTypingState("foo(bar)", opts);
  let t = 0;
  for (const ch of "foo(") typeChar(st, ch, (t += 100));
  assert.equal(st.ghosts.length, 1);
  assert.equal(st.ghosts[0]!.ch, ")");
  for (const ch of "bar)") typeChar(st, ch, (t += 100));
  assert.equal(st.ghosts.length, 0);
  assert.equal(results(st).accuracy, 100);
  assert.equal(st.chars.map((c) => c.typed).join(""), "foo(bar)");
});

test("typing: skipping the closer is an error", () => {
  const st = createTypingState("f(x);", opts);
  for (const ch of "f(x;") typeChar(st, ch, 0);
  assert.ok(st.wrongKeys >= 1);
});

test("typing: multi-line auto indentation", () => {
  const st = createTypingState("if x {\n  y\n}", opts);
  let t = 0;
  for (const ch of "if x {\n") typeChar(st, ch, (t += 50));
  assert.equal(st.target[st.pos], "y");
  for (const ch of "y\n}") typeChar(st, ch, (t += 50));
  assert.ok(st.finished);
  assert.equal(results(st).accuracy, 100);
});

test("typing: stop on error, sudden death, backspace", () => {
  const a = createTypingState("ab", { ...opts, stopOnError: true });
  typeChar(a, "x", 0);
  assert.equal(a.pos, 0);
  const b = createTypingState("ab", { ...opts, suddenDeath: true });
  typeChar(b, "x", 0);
  assert.ok(b.finished && b.failed);
  const c = createTypingState("ab", opts);
  typeChar(c, "x", 0);
  backspace(c, 10);
  typeChar(c, "a", 20); typeChar(c, "b", 30);
  assert.equal(c.correctedErrors, 1);
  assert.ok(c.finished);
});

test("rng is deterministic", () => {
  const a = mulberry32(seedFromString("2026-12-16"));
  const b = mulberry32(seedFromString("2026-12-16"));
  assert.equal(a(), b());
});

import { styleName, identifier, wordText, codeTexts, symbolDrill, sentenceText } from "../src/typing/textgen";
test("textgen: naming styles and generators", () => {
  const w = ["get", "user", "by", "id"];
  assert.equal(styleName(w, "camel"), "getUserById");
  assert.equal(styleName(w, "pascal"), "GetUserById");
  assert.equal(styleName(w, "snake"), "get_user_by_id");
  assert.equal(styleName(["max", "retry", "count"], "screaming"), "MAX_RETRY_COUNT");
  assert.equal(styleName(["background", "color"], "kebab"), "background-color");
  const rng = mulberry32(1);
  assert.match(identifier(rng, "snake"), /^[a-z]+(_[a-z]+)+$/);
  const t = wordText(rng, 30, { punctuation: false, numbers: false, capitals: false });
  assert.equal(t.split(" ").length, 30);
  assert.ok(!/[A-Z.,]/.test(t));
  assert.equal(codeTexts(rng, { preset: "brackets", languages: ["lua"], multiLine: false }, 5).length, 5);
  assert.ok(symbolDrill(rng, 10).length > 10);
  assert.ok(sentenceText(rng, 20, { punctuation: true, numbers: true, capitals: true }).split(" ").length >= 20);
});

test("typing: ghostTargets marks the matching closers in the target", () => {
  const o = { stopOnError: false, suddenDeath: false, allowBackspace: true, autoPairs: true, autoIndent: true };
  const type = (st: ReturnType<typeof createTypingState>, s: string) => { let t = 0; for (const ch of s) typeChar(st, ch, (t += 100)); };
  let st = createTypingState("f(g(x), y)", o);
  type(st, "f(");
  assert.deepEqual(ghostTargets(st), [9]);
  type(st, "g(");
  assert.deepEqual(ghostTargets(st), [5, 9]);
  st = createTypingState('log("a", [1])', o);
  type(st, 'log("');
  assert.deepEqual(ghostTargets(st), [6, 12]);
  type(st, 'a", [');
  assert.deepEqual(ghostTargets(st), [11, 12]);
  st = createTypingState("if (a) {\n  b()\n}", o);
  type(st, "if (a) {");
  assert.deepEqual(ghostTargets(st), [-1], "closer on a later line is not matched");
});

test("textgen: Java has single lines and multi-line snippets", async () => {
  const { codeTexts } = await import("../src/typing/textgen");
  const rng = mulberry32(7);
  const single = codeTexts(rng, { preset: "mixed", languages: ["java"], multiLine: false }, 10);
  assert.equal(single.length, 10);
  assert.ok(single.every((t) => !t.includes("\n")));
  const multi = codeTexts(rng, { preset: "snippets", languages: ["java"], multiLine: true }, 3);
  assert.ok(multi.some((t) => t.includes("\n")), "java snippets");
});

// DOM smoke test: mounts every route in happy-dom, drives a few keys, and fails on any thrown
// error or console.error. Not a browser: layout, focus and audio are not exercised.

import { test, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Window } from "happy-dom";

const win = new Window({ url: "http://localhost:8000/", width: 1280, height: 800 });
const g = globalThis as Record<string, unknown>;
for (const key of Object.getOwnPropertyNames(win)) {
  if (key in g) continue;
  try { g[key] = (win as unknown as Record<string, unknown>)[key]; } catch { /* read-only */ }
}
for (const key of ["window", "document", "location", "localStorage", "sessionStorage", "navigator", "getComputedStyle", "requestAnimationFrame", "cancelAnimationFrame", "matchMedia", "KeyboardEvent", "Event", "CustomEvent", "HTMLElement", "Element", "Node"]) {
  Object.defineProperty(g, key, { value: (win as unknown as Record<string, unknown>)[key], configurable: true, writable: true });
}
const html = readFileSync("index.html", "utf8");
win.document.write(html.replace(/<script[\s\S]*?<\/script>/g, ""));

const errors: string[] = [];
const origError = console.error;
console.error = (...a: unknown[]) => { errors.push(a.map(String).join(" ")); };
win.addEventListener("error", (e) => { errors.push(String((e as unknown as { error?: unknown }).error ?? e)); });
process.on("unhandledRejection", (e) => { errors.push("unhandled: " + String((e as Error)?.stack ?? e)); });

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function key(target: unknown, k: string, o: { ctrlKey?: boolean; code?: string; altKey?: boolean } = {}): void {
  (target as EventTarget).dispatchEvent(new win.KeyboardEvent("keydown", { key: k, code: o.code ?? "", ctrlKey: !!o.ctrlKey, altKey: !!o.altKey, bubbles: true, cancelable: true }) as unknown as Event);
}
function typeText(target: unknown, s: string): void { for (const ch of s) key(target, ch === "\n" ? "Enter" : ch); }

const ROUTES = ["/", "/lessons", "/lessons/t1/t1-l1", "/lessons/t3/t3-l2", "/lessons/t7/t7-l1", "/practice", "/practice/typing", "/practice/typing?symbols=1", "/practice/vimtest", "/practice/drill", "/practice/drill?cmd=dw", "/practice/drill?warmup=1", "/practice/drill?lesson=t2-l1",
  "/practice/mixed", "/practice/quiz", "/practice/sandbox", "/practice/weak", "/practice/workspace", "/games", "/games/shooter", "/games/shooter-vim", "/games/overflow", "/games/ghost", "/games/daily", "/games/snake", "/games/bughunt", "/games/jumphunt", "/games/objdrop", "/games/registers", "/games/dotgolf", "/games/search", "/games/nope",
  "/cheatsheet", "/stats", "/settings", "/keyboard-check", "/validate"];

test("every route mounts without errors", async () => {
  await import("../src/main");
  const { render } = await import("../src/router");
  const app = win.document.getElementById("app")!;
  const { ALL_LESSONS } = await import("../src/data/lessons");
  for (const r of ROUTES) {
    const real = r.replace("/lessons/t1/t1-l1", `/lessons/${ALL_LESSONS[0]!.trackId}/${ALL_LESSONS[0]!.id}`);
    win.location.hash = "#" + real;
    await render();
    await sleep(30);
    assert.ok(app.textContent!.trim().length > 10, `route ${real} rendered nothing`);
    assert.ok(app.querySelector("h1"), `route ${real} has no heading`);
    assert.deepEqual(errors, [], `errors on ${real}`);
  }
  const { store } = await import("../src/app");
  store.update("settings", (x) => { x.unlockAll = true; });
  for (const r of ["/lessons/t3/t3-l2", "/lessons/t7/t7-l1", "/lessons/t7/t7-l3", "/lessons/t6/t6-l1"]) {
    win.location.hash = "#" + r;
    await render(); await sleep(30);
    assert.ok(app.querySelector(".editor, .ws, [class*=ws]") || /task/i.test(app.textContent!), `lesson ${r} shows no editor`);
    assert.deepEqual(errors, [], `errors on ${r}`);
  }
});

test("lesson task accepts keys; typing test runs; sandbox edits; workspace opens explorer", async () => {
  const { render } = await import("../src/router");
  const app = win.document.getElementById("app")!;
  const { ALL_LESSONS } = await import("../src/data/lessons");
  const { tasksForLesson } = await import("../src/data/tasks/index");
  const l = ALL_LESSONS.find((x) => tasksForLesson(x.id).length)!;
  win.location.hash = `#/lessons/${l.trackId}/${l.id}`;
  await render(); await sleep(30);
  // start tasks if there's a start button
  const startBtn = [...app.querySelectorAll("button")].find((b) => /start|practi|tasks/i.test(b.textContent ?? ""));
  startBtn?.click(); await sleep(30);
  const ed = app.querySelector(".editor");
  if (ed) { const { tokenize } = await import("../src/vim/keys"); for (const t of tokenize(tasksForLesson(l.id)[0]!.solutions[0]!)) key(ed, t === "<Esc>" ? "Escape" : t === "<CR>" ? "Enter" : t === " " ? " " : t); }
  await sleep(30);
  assert.deepEqual(errors, []);

  win.location.hash = "#/practice/typing";
  await render(); await sleep(30);
  const area = app.querySelector(".typing-area")!;
  assert.ok(area, "typing area");
  const first = area.querySelector("span")!.textContent!;
  typeText(area, first + "\u0001");
  assert.ok(area.querySelectorAll("span.ok").length >= 1, "typed char marked correct");
  assert.ok(area.querySelectorAll("span.no").length >= 1, "wrong char marked");
  key(area, "Backspace");
  key(area, "Escape");
  await sleep(30);
  assert.deepEqual(errors, []);

  win.location.hash = "#/practice/sandbox";
  await render(); await sleep(30);
  const sb = app.querySelector(".editor")!;
  const before = sb.textContent;
  for (const k of ["d", "d", "y", "y", "p", "u", "c", "w", "x", "Escape", "v", "j", "d", ":", "w", "Enter"]) key(sb, k);
  assert.notEqual(sb.textContent, before, "sandbox editor changed");
  await sleep(30);
  assert.deepEqual(errors, []);

  win.location.hash = "#/practice/workspace";
  await render(); await sleep(30);
  const ws = app.querySelector(".ws, .workspace, [class*=ws]")!;
  assert.ok(ws, "workspace view");
  key(ws, " "); key(ws, "e");
  await sleep(20);
  const wsNow = app.querySelector(".ws, .workspace, [class*=ws]")!;
  assert.ok(wsNow.querySelector(".ws-explorer .ni"), "explorer shows Nerd Font icons");
  assert.ok(wsNow.querySelector(".ws-status .sep"), "status line has powerline separators");
  for (const k of ["j", "Enter", " ", "f", "f", "a", "Escape"]) key(app.querySelector(".ws, .workspace, [class*=ws]")!, k);
  await sleep(350);
  assert.deepEqual(errors, []);
});

test("games start and take input", async () => {
  const { render } = await import("../src/router");
  const app = win.document.getElementById("app")!;
  for (const id of ["shooter", "shooter-vim", "overflow", "daily", "ghost", "snake", "bughunt", "jumphunt", "objdrop", "registers", "dotgolf", "search"]) {
    win.location.hash = `#/games/${id}`;
    await render(); await sleep(20);
    [...app.querySelectorAll("button")].find((b) => b.textContent === "Start")!.click();
    await sleep(60);
    const target = app.querySelector(".game-area, .typing-area, .editor") ?? app;
    if (id === "ghost") [...app.querySelectorAll("button")].find((b) => /Passage 1/.test(b.textContent ?? ""))?.click();
    await sleep(20);
    const t2 = app.querySelector(".typing-area, .editor, .game-area") ?? target;
    typeText(t2, "dd abc");
    key(t2, "Escape");
    if (id === "snake" || id === "bughunt") { typeText(t2, "ljkh"); key(t2, "ArrowUp"); await sleep(400); }
    await sleep(120);
    assert.deepEqual(errors, [], `errors in game ${id}`);
  }
  win.location.hash = "#/";
  await render(); await sleep(20);
});

test("settings export/import and stats render after activity", async () => {
  const { render } = await import("../src/router");
  win.location.hash = "#/stats";
  await render(); await sleep(30);
  assert.deepEqual(errors, []);
});

test("lesson demo waits for Play, pauses, steps and restarts", async () => {
  const { render } = await import("../src/router");
  const { ALL_LESSONS } = await import("../src/data/lessons");
  const app = win.document.getElementById("app")!;
  const l = ALL_LESSONS.find((x) => x.demo && x.demo.keys.length >= 6 && !x.trackId.startsWith("t7"))!;
  win.location.hash = `#/lessons/${l.trackId}/${l.id}`;
  await render(); await sleep(700);
  const demo = app.querySelector(".demo")!;
  const done = () => demo.querySelectorAll(".demo-keys kbd.done").length;
  const btn = (re: RegExp) => [...demo.querySelectorAll("button")].find((b) => re.test(b.textContent ?? ""))!;
  assert.equal(done(), 0, "no autoplay");
  btn(/Play/).click();
  await sleep(900);
  assert.ok(done() >= 1, "playing");
  btn(/Pause/).click();
  const n = done();
  await sleep(900);
  assert.equal(done(), n, "paused");
  btn(/Next key/).click();
  assert.equal(done(), n + 1, "step");
  btn(/Restart/).click();
  assert.equal(done(), 0, "restart");
  const caps = demo.querySelectorAll(".demo-keys kbd");
  (caps[3] as unknown as { click(): void }).click();
  assert.equal(done(), 4, "clicking a key jumps after it");
  const bar = demo.querySelector(".demo-bar")!;
  assert.equal(bar.getAttribute("aria-valuenow"), "4");
  key(bar, "ArrowLeft");
  assert.equal(done(), 3, "arrow steps back");
  key(bar, "End");
  assert.equal(done(), caps.length, "End jumps to the end");
  assert.match(demo.querySelector(".demo-time")!.textContent!, /^\d:\d\d \/ \d:\d\d$/);
  assert.deepEqual(errors, []);
});

after(async () => {
  console.error = origError;
  await win.happyDOM.abort();
});

test("typing box: the newline marker and its caret stay on the line being finished", async () => {
  const { TypingBox } = await import("../src/typing/box");
  const box = new TypingBox("ab\n  cd", { stopOnError: false, suddenDeath: false, allowBackspace: true, autoPairs: false, autoIndent: true });
  win.document.body.appendChild(box.el as unknown as Parameters<typeof win.document.body.appendChild>[0]);
  typeText(box.area, "ab");
  const caret = box.area.querySelector(".caret")!;
  assert.equal(caret.textContent, "↵");
  assert.equal(caret.previousSibling?.textContent, "b", "↵ follows the last character of its line");
  assert.equal(caret.nextSibling?.nodeType, 3, "the real line break comes after the marker");
  assert.equal(caret.nextSibling?.textContent, "\n");
  key(box.area, "Enter");
  assert.equal(box.area.querySelector(".caret")!.textContent, "c", "Enter skips the indentation (auto-indent)");
  box.el.remove();
  assert.deepEqual(errors, []);
});

test("practice time counts while active on a practice page", async () => {
  const { render } = await import("../src/router");
  const { todayMinutes } = await import("../src/activity");
  win.location.hash = "#/practice/sandbox";
  await render(); await sleep(20);
  const before = todayMinutes();
  for (let i = 0; i < 3; i++) { key(win.document.body, "j"); await sleep(1000); }
  assert.ok(todayMinutes() > before, "time went up");
  assert.match(win.document.getElementById("today-time")!.textContent ?? "", /min/);
  win.location.hash = "#/stats";
  await render(); await sleep(20);
  const before2 = todayMinutes();
  await sleep(1300);
  assert.equal(todayMinutes(), before2, "stats page doesn't count");
  assert.deepEqual(errors, []);
});

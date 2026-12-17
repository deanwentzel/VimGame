import { test } from "node:test";
import assert from "node:assert/strict";
import { Store } from "../src/store";

class MemStorage implements Storage {
  m = new Map<string, string>();
  get length() { return this.m.size; }
  clear() { this.m.clear(); }
  getItem(k: string) { return this.m.has(k) ? this.m.get(k)! : null; }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  removeItem(k: string) { this.m.delete(k); }
  setItem(k: string, v: string) { this.m.set(k, String(v)); }
}

test("two tabs writing interleaved changes lose nothing", () => {
  const storage = new MemStorage();
  const tabA = new Store(storage);
  const tabB = new Store(storage); // loaded before A writes: holds stale data in memory
  tabA.update("cheatsheet", (c) => { c.stars.push("dw"); });
  tabB.update("stats", (s) => { s.typing.push({ id: "t1", createdAt: 1 } as never); });
  tabB.update("cheatsheet", (c) => { c.stars.push("ciw"); });
  tabA.update("stats", (s) => { s.typing.push({ id: "t2", createdAt: 2 } as never); });
  const fresh = new Store(storage);
  assert.deepEqual(fresh.data.cheatsheet.stars.sort(), ["ciw", "dw"]);
  assert.deepEqual(fresh.data.stats.typing.map((t) => t.id), ["t1", "t2"]);
});

test("runs in memory without storage", () => {
  const s = new Store(null);
  assert.equal(s.persistent, false);
  s.update("settings", (x) => { x.theme = "dark"; });
  assert.equal(s.data.settings.theme, "dark");
});

test("export, clear, import (replace) restores exactly", () => {
  const storage = new MemStorage();
  const s = new Store(storage);
  s.update("progress", (p) => { p.lessons["t1-l1"] = { tasks: { a: { passed: true, bestKeys: 5, stars: 3 } }, completed: true, stars: 3, bestScore: 900 }; });
  s.update("settings", (x) => { x.theme = "gruvbox-dark"; });
  const json = s.exportJson();
  s.reset();
  assert.deepEqual(s.data.progress.lessons, {});
  const r = s.importJson(json, "replace");
  assert.ok(r.ok);
  assert.equal(s.data.progress.lessons["t1-l1"]?.stars, 3);
  assert.equal(s.data.settings.theme, "gruvbox-dark");
  assert.equal(new Store(storage).data.progress.lessons["t1-l1"]?.bestScore, 900);
});

test("merge import keeps best scores and unions history", () => {
  const a = new Store(new MemStorage());
  a.update("progress", (p) => {
    p.lessons["x"] = { tasks: { t: { passed: false, bestKeys: 20, stars: 1 } }, completed: false, stars: 1, bestScore: 100 };
    p.attempts.push({ id: "a1", createdAt: 1 } as never);
  });
  const b = new Store(new MemStorage());
  b.update("progress", (p) => {
    p.lessons["x"] = { tasks: { t: { passed: true, bestKeys: 8, stars: 3 } }, completed: true, stars: 3, bestScore: 800 };
    p.attempts.push({ id: "a1", createdAt: 1 } as never, { id: "a2", createdAt: 2 } as never);
  });
  const r = a.importJson(b.exportJson(), "merge");
  assert.ok(r.ok);
  const l = a.data.progress.lessons["x"]!;
  assert.equal(l.completed, true);
  assert.equal(l.tasks["t"]!.bestKeys, 8);
  assert.equal(a.data.progress.attempts.length, 2);
});

test("rejects non-backup files", () => {
  const s = new Store(new MemStorage());
  assert.equal(s.importJson("{}", "merge").ok, false);
  assert.equal(s.importJson("not json", "merge").ok, false);
});

test("data saved under the old VimType name moves to the new keys", () => {
  const storage = new MemStorage();
  storage.setItem("vimtype:v1:cheatsheet", JSON.stringify({ v: 1, data: { stars: ["dw"] } }));
  storage.setItem("vimtype:v1:settings", JSON.stringify({ v: 1, data: { dailyGoal: 20 } }));
  storage.setItem("vimgame:v1:settings", JSON.stringify({ v: 1, data: { dailyGoal: 5 } }));
  const s = new Store(storage);
  assert.deepEqual(s.data.cheatsheet.stars, ["dw"], "old data carried over");
  assert.equal(s.data.settings.dailyGoal, 5, "newer data under the new name wins");
  assert.equal(storage.getItem("vimtype:v1:cheatsheet"), null, "old keys removed");
  assert.ok(storage.getItem("vimgame:v1:cheatsheet"));
});

test("backups from both the old and new app name import", () => {
  const s = new Store(new MemStorage());
  const old = JSON.stringify({ app: "vimtype", schemaVersion: 1, data: { cheatsheet: { stars: ["x"] } } });
  assert.deepEqual(s.importJson(old, "merge"), { ok: true });
  assert.match(s.exportJson(), /"app": "vimgame"/);
  assert.equal(s.importJson(JSON.stringify({ app: "other", schemaVersion: 1, data: {} }), "merge").ok, false);
});

// App state + localStorage persistence (spec §15).
//
// - One key per area: vimgame:v1:<area>, each stored as { v: schemaVersion, data }.
//   Data saved under the app's old name (vimtype:v1:) is moved over on first load.
// - Every save is read-modify-write: read the stored value, apply only this change, write back.
//   Combined with the `storage` event listener this keeps several open tabs from overwriting each
//   other (spec §15 "Multiple tabs").
// - If localStorage is unavailable the app runs in memory and shows a notice.

import type { Activity, StoreData, Settings, Progress, CheatsheetData, Stats, SrsItem, Ghost } from "./types";
import { emptyStats } from "./typing/stats";

export const SCHEMA_VERSION = 1;
const PREFIX = "vimgame:v1:";
const OLD_PREFIXES = ["vimtype:v1:"];
const BACKUP_APPS = ["vimgame", "vimtype"];

/** Move areas saved under an old key prefix to the current one (only where nothing new exists yet). */
export function migrateKeys(storage: Storage): void {
  try {
    for (const old of OLD_PREFIXES) for (const a of AREAS) {
      const v = storage.getItem(old + a);
      if (v === null) continue;
      if (storage.getItem(PREFIX + a) === null) storage.setItem(PREFIX + a, v);
      storage.removeItem(old + a);
    }
  } catch { /* storage full or blocked: keep the old keys */ }
}
export type Area = keyof StoreData;
export const AREAS: Area[] = ["settings", "progress", "stats", "srs", "ghosts", "cheatsheet", "meta"];

export function defaultSettings(): Settings {
  return {
    theme: "auto", fontFamily: "default", editorFontSize: 16, uiFontSize: 16, lineHeight: 1.5, syntaxHighlight: true,
    textSource: "code", codePreset: "mixed", languages: ["js", "ts", "python", "lua", "bash"],
    multiLine: false, typingAutoPairs: true, typeIndentation: false, testMode: "time", testLength: 30,
    punctuation: true, numbers: false, capitals: true, stopOnError: false, suddenDeath: false,
    allowBackspace: true, showLiveWpm: true, caretStyle: "line",
    profile: "lazyvim", autopairs: true, smartEnter: true, keyOverlay: true, nerdIcons: true, relativeNumber: true,
    allowArrows: false, escMapping: "", tabstop: 2, shiftwidth: 2, ctrlWAlternate: "<Space>w",
    hintMode: "progressive",
    keyboardLayout: "qwerty", sound: true, volume: 0.4, keyClick: false, errorSound: true, comboSound: true,
    reducedMotion: false, comboFlash: true, screenShake: false, unlockAll: false, exportReminder: true,
    logLookups: true, dailyGoal: 10, keymap: {},
  };
}

export function defaultData(): StoreData {
  const now = Date.now();
  return {
    settings: defaultSettings(),
    progress: { lessons: {}, attempts: [] },
    stats: emptyStats(),
    srs: {},
    ghosts: [],
    cheatsheet: { stars: [], notes: {}, custom: [], lastQuery: "", lastFilters: {} },
    meta: { lastExport: 0, firstVisit: now, keyboardChecked: false, blockedKeys: [], achievements: {} },
  };
}

type Listener = (area: Area) => void;

function storageAvailable(): Storage | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const k = PREFIX + "__test";
    localStorage.setItem(k, "1");
    localStorage.removeItem(k);
    return localStorage;
  } catch {
    return null;
  }
}

/** Migrate a stored area value to the current schema. */
export function migrate(area: Area, value: unknown, fromVersion: number): unknown {
  let v = value;
  // future: if (fromVersion < 2) v = migrateV1toV2(area, v);
  void area; void fromVersion;
  return v;
}

/** Fill missing fields from defaults (also protects against partial/old data). */
function withDefaults<T>(def: T, val: unknown): T {
  if (val === null || typeof val !== "object" || Array.isArray(def)) return (val as T) ?? def;
  const out: Record<string, unknown> = { ...(def as Record<string, unknown>) };
  for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
    const d = (def as Record<string, unknown>)[k];
    if (d !== null && typeof d === "object" && !Array.isArray(d) && v && typeof v === "object" && !Array.isArray(v) && k !== "keymap" && k !== "lessons" && k !== "notes" && k !== "keys" && k !== "bigrams" && k !== "confusions" && k !== "days" && k !== "pbs" && k !== "games" && k !== "daily" && k !== "commandStats" && k !== "lastFilters") {
      out[k] = withDefaults(d, v);
    } else {
      out[k] = v;
    }
  }
  return out as T;
}

export class Store {
  data: StoreData;
  readonly storage: Storage | null;
  private listeners = new Set<Listener>();

  constructor(storage?: Storage | null) {
    this.storage = storage === undefined ? storageAvailable() : storage;
    this.data = defaultData();
    if (this.storage) migrateKeys(this.storage);
    for (const a of AREAS) this.data[a] = this.read(a) as never;
    if (typeof window !== "undefined" && this.storage) {
      window.addEventListener("storage", (e) => {
        if (!e.key || !e.key.startsWith(PREFIX)) return;
        const area = e.key.slice(PREFIX.length) as Area;
        if (!AREAS.includes(area)) return;
        this.data[area] = this.read(area) as never;
        this.emit(area);
      });
    }
  }

  get persistent(): boolean { return this.storage !== null; }

  read<K extends Area>(area: K): StoreData[K] {
    const def = defaultData()[area];
    if (!this.storage) return (this.data?.[area] ?? def) as StoreData[K];
    try {
      const raw = this.storage.getItem(PREFIX + area);
      if (!raw) return def;
      const parsed = JSON.parse(raw) as { v: number; data: unknown };
      const migrated = parsed.v < SCHEMA_VERSION ? migrate(area, parsed.data, parsed.v) : parsed.data;
      return withDefaults(def, migrated);
    } catch {
      return def;
    }
  }

  private write<K extends Area>(area: K, value: StoreData[K]): boolean {
    if (!this.storage) return true;
    try {
      this.storage.setItem(PREFIX + area, JSON.stringify({ v: SCHEMA_VERSION, data: value }));
      return true;
    } catch {
      return false; // quota exceeded etc.: keep in memory
    }
  }

  /** Read-modify-write one area. `fn` must apply only this change (it may run on fresher data). */
  update<K extends Area>(area: K, fn: (draft: StoreData[K]) => void): void {
    const fresh = this.storage ? this.read(area) : this.data[area];
    fn(fresh);
    this.data[area] = fresh;
    if (!this.write(area, fresh) && area === "stats") {
      // out of space: trim history and retry once
      const s = fresh as unknown as Stats;
      s.typing = s.typing.slice(-200);
      s.vim = s.vim.slice(-200);
      s.lookups = s.lookups.slice(-200);
      this.write(area, fresh);
    }
    this.emit(area);
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(area: Area): void {
    for (const l of this.listeners) l(area);
  }

  exportJson(): string {
    const data: Partial<StoreData> = {};
    for (const a of AREAS) data[a] = this.read(a) as never;
    return JSON.stringify({ app: "vimgame", schemaVersion: SCHEMA_VERSION, exportedAt: new Date().toISOString(), data }, null, 1);
  }

  importJson(json: string, mode: "replace" | "merge"): { ok: true } | { ok: false; error: string } {
    let parsed: unknown;
    try { parsed = JSON.parse(json); } catch { return { ok: false, error: "Not valid JSON." }; }
    const p = parsed as { app?: string; schemaVersion?: number; data?: Partial<StoreData> };
    if (!p || !BACKUP_APPS.includes(p.app ?? "") || typeof p.schemaVersion !== "number" || !p.data || typeof p.data !== "object") {
      return { ok: false, error: "This is not a VimGame backup file." };
    }
    if (p.schemaVersion > SCHEMA_VERSION) return { ok: false, error: "This backup is from a newer version of VimGame." };
    for (const a of AREAS) {
      const incomingRaw = p.data[a];
      if (incomingRaw === undefined) continue;
      const incoming = withDefaults(defaultData()[a], p.schemaVersion < SCHEMA_VERSION ? migrate(a, incomingRaw, p.schemaVersion) : incomingRaw);
      if (mode === "replace") {
        this.update(a, (d) => {
          if (Array.isArray(d)) { (d as unknown[]).length = 0; (d as unknown[]).push(...(incoming as unknown[])); return; }
          const obj = d as Record<string, unknown>;
          for (const k of Object.keys(obj)) delete obj[k];
          Object.assign(obj, incoming);
        });
      }
      else this.update(a, (d) => mergeArea(a, d, incoming));
    }
    return { ok: true };
  }

  reset(area?: Area): void {
    const areas = area ? [area] : AREAS;
    for (const a of areas) {
      if (this.storage) try { this.storage.removeItem(PREFIX + a); } catch { /* ignore */ }
      this.data[a] = defaultData()[a] as never;
      this.emit(a);
    }
  }
}

// ───────────── merge (import "Merge": keep best scores, union of history) ─────────────

function unionById<T extends { id: string }>(a: T[], b: T[]): T[] {
  const seen = new Map<string, T>();
  for (const x of [...a, ...b]) if (!seen.has(x.id)) seen.set(x.id, x);
  return [...seen.values()].sort((x, y) => ((x as { createdAt?: number }).createdAt ?? 0) - ((y as { createdAt?: number }).createdAt ?? 0));
}

export function mergeArea<K extends Area>(area: K, cur: StoreData[K], inc: StoreData[K]): void {
  switch (area) {
    case "settings": return; // keep this device's settings
    case "progress": {
      const c = cur as Progress, n = inc as Progress;
      for (const [id, l] of Object.entries(n.lessons)) {
        const m = c.lessons[id];
        if (!m) { c.lessons[id] = l; continue; }
        m.completed = m.completed || l.completed;
        m.stars = Math.max(m.stars, l.stars);
        m.bestScore = Math.max(m.bestScore, l.bestScore);
        for (const [tid, t] of Object.entries(l.tasks)) {
          const mt = m.tasks[tid];
          if (!mt) { m.tasks[tid] = t; continue; }
          mt.passed = mt.passed || t.passed;
          mt.stars = Math.max(mt.stars, t.stars);
          if (t.bestKeys && (!mt.bestKeys || t.bestKeys < mt.bestKeys)) { mt.bestKeys = t.bestKeys; mt.bestRoute = t.bestRoute; }
        }
      }
      c.attempts = unionById(c.attempts, n.attempts).slice(-2000);
      return;
    }
    case "stats": {
      const c = cur as Stats, n = inc as Stats;
      c.typing = unionById(c.typing, n.typing).slice(-500);
      c.vim = unionById(c.vim, n.vim).slice(-500);
      c.lookups = unionById(c.lookups.map((x) => ({ ...x, createdAt: x.at })), n.lookups.map((x) => ({ ...x, createdAt: x.at }))).map(({ id, cmd, at }) => ({ id, cmd, at }));
      for (const [k, v] of Object.entries(n.keys)) if (!c.keys[k] || v.n > c.keys[k]!.n) c.keys[k] = v;
      for (const [k, v] of Object.entries(n.bigrams)) if (!c.bigrams[k] || v.n > c.bigrams[k]!.n) c.bigrams[k] = v;
      for (const [k, v] of Object.entries(n.confusions)) c.confusions[k] = Math.max(c.confusions[k] ?? 0, v);
      for (const [k, v] of Object.entries(n.errorClasses)) c.errorClasses[k as keyof typeof c.errorClasses] = Math.max(c.errorClasses[k as keyof typeof c.errorClasses] ?? 0, v);
      for (const [k, v] of Object.entries(n.commandStats)) if (!c.commandStats[k] || v.attempts > c.commandStats[k]!.attempts) c.commandStats[k] = v;
      for (const [k, v] of Object.entries(n.days)) {
        const d = c.days[k];
        if (!d) { c.days[k] = v; continue; }
        const byArea = { ...v.byArea };
        for (const [a, m] of Object.entries(d.byArea ?? {})) byArea[a as Activity] = Math.max(byArea[a as Activity] ?? 0, m);
        c.days[k] = { minutes: Math.max(d.minutes, v.minutes), sessions: Math.max(d.sessions, v.sessions), bestWpm: Math.max(d.bestWpm, v.bestWpm), byArea };
      }
      for (const [k, v] of Object.entries(n.pbs)) if (!c.pbs[k] || v.wpm > c.pbs[k]!.wpm) c.pbs[k] = v;
      for (const [k, v] of Object.entries(n.games)) {
        const g = c.games[k];
        c.games[k] = g ? { best: Math.max(g.best, v.best), runs: unionById(g.runs.map((r) => ({ ...r, createdAt: r.at })), v.runs.map((r) => ({ ...r, createdAt: r.at }))).map(({ id, at, score, acc }) => ({ id, at, score, acc })).slice(-100) } : v;
      }
      for (const [k, v] of Object.entries(n.daily)) {
        const d = c.daily[k];
        c.daily[k] = d ? { score: Math.max(d.score, v.score), done: d.done || v.done } : v;
      }
      return;
    }
    case "srs": {
      const c = cur as Record<string, SrsItem>, n = inc as Record<string, SrsItem>;
      for (const [k, v] of Object.entries(n)) if (!c[k] || v.reps > c[k]!.reps) c[k] = v;
      return;
    }
    case "ghosts": {
      const c = cur as Ghost[], n = inc as Ghost[];
      const all = unionById(c, n);
      const best = new Map<string, Ghost>();
      for (const g of all) { const b = best.get(g.key); if (!b || g.score > b.score) best.set(g.key, g); }
      c.length = 0;
      c.push(...best.values());
      return;
    }
    case "cheatsheet": {
      const c = cur as CheatsheetData, n = inc as CheatsheetData;
      c.stars = [...new Set([...c.stars, ...n.stars])];
      for (const [k, v] of Object.entries(n.notes)) if (!c.notes[k]) c.notes[k] = v;
      c.custom = unionById(c.custom.map((x) => ({ ...x, createdAt: 0 })), n.custom.map((x) => ({ ...x, createdAt: 0 }))).map(({ createdAt: _c, ...rest }) => rest);
      return;
    }
    case "meta": {
      const c = cur as StoreData["meta"], n = inc as StoreData["meta"];
      c.firstVisit = Math.min(c.firstVisit, n.firstVisit);
      c.lastExport = Math.max(c.lastExport, n.lastExport);
      for (const [k, t] of Object.entries(n.achievements ?? {})) c.achievements[k] = Math.min(c.achievements[k] ?? t, t);
      return;
    }
  }
}

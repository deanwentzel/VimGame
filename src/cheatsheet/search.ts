// Cheat sheet search ranking (spec §13): exact key matches first (case-sensitive where it matters),
// then name/keyword phrase matches, then word matches across name, keywords and description,
// then a fuzzy fallback.

import type { Command } from "../types";

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
const stripKeys = (k: string) => k.replace(/\{[^}]*\}/g, "").trim();

export function scoreCommand(c: Command, query: string): number {
  const q = query.trim();
  if (!q) return 1;
  const ql = norm(q);
  const keys = c.keys;
  const kStripped = stripKeys(keys);
  let s = 0;
  if (keys === q) s += 1000;
  else if (kStripped === q) s += 900;
  else if (keys.toLowerCase() === ql || kStripped.toLowerCase() === ql) s += /[A-Z]/.test(q) || /[A-Z]/.test(keys) ? 100 : 700;
  else if (keys.startsWith(q)) s += q.length >= 2 ? 250 : 150;
  const name = norm(c.name);
  const textual = ql.length >= 3;
  if (!textual) return s > 0 ? s + (c.tier === 1 ? 3 : 0) : 0;
  if (name === ql) s += 600;
  else if (name.startsWith(ql)) s += 350;
  else if (name.includes(ql)) s += 220;
  const kws = c.keywords.map(norm);
  if (kws.includes(ql)) s += 400;
  else if (kws.some((k) => k.includes(ql))) s += 180;
  const words = ql.split(" ").filter((w) => w.length > 1 || /[^a-z]/.test(w));
  if (words.length > 1 || s === 0) {
    const desc = norm(c.description);
    let all = true;
    let ws = 0;
    for (const w of words) {
      const inName = new RegExp(`\\b${escapeRe(w)}`).test(name);
      const inKw = kws.some((k) => k.includes(w));
      const inDesc = desc.includes(w);
      if (inName) ws += 40; else if (inKw) ws += 35; else if (inDesc) ws += 10; else all = false;
    }
    if (all && words.length) s += ws + 20 * words.length;
    else if (ws) s += ws / 4;
  }
  if (s === 0 && fuzzy(ql, name)) s = 5;
  if (s > 0 && c.tier === 1) s += 3;
  if (s > 0 && c.context === "lazyvim-extra") s -= 2;
  return s;
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function fuzzy(q: string, t: string): boolean {
  let i = 0;
  for (const ch of t) if (ch === q[i]) i++;
  return i === q.length && q.length >= 3;
}

export function searchCommands(list: Command[], query: string): Command[] {
  if (!query.trim()) return list;
  return list
    .map((c, i) => [c, scoreCommand(c, query), i] as const)
    .filter(([, s]) => s > 0)
    .sort((a, b) => b[1] - a[1] || a[2] - b[2])
    .map(([c]) => c);
}

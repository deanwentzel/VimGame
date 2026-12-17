// Small fuzzy matcher for the pickers: subsequence match with bonuses for consecutive characters,
// word starts and matches in the file name. Smartcase like snacks.nvim.

export function fuzzyScore(query: string, text: string): number | null {
  if (!query) return 0;
  const cs = /[A-Z]/.test(query);
  const q = cs ? query : query.toLowerCase();
  const t = cs ? text : text.toLowerCase();
  const base = t.lastIndexOf("/") + 1;
  let score = 0, ti = 0, prev = -2;
  for (const ch of q) {
    if (ch === " ") continue;
    const i = t.indexOf(ch, ti);
    if (i < 0) return null;
    score += 1;
    if (i === prev + 1) score += 5;
    if (i === 0 || "/_-. ".includes(t[i - 1]!)) score += 3;
    if (i >= base) score += 2;
    prev = i;
    ti = i + 1;
  }
  return score - text.length * 0.01;
}

export function fuzzyFilter<T>(query: string, items: T[], key: (x: T) => string): T[] {
  if (!query.trim()) return items;
  const scored: [T, number][] = [];
  for (const it of items) {
    const s = fuzzyScore(query, key(it));
    if (s !== null) scored.push([it, s]);
  }
  return scored.sort((a, b) => b[1] - a[1]).map((x) => x[0]);
}
